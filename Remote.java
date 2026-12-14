package io.erifsx.folioink;

import java.io.*;
import java.net.*;
import java.util.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.concurrent.TimeUnit;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import javax.xml.parsers.DocumentBuilderFactory;
import org.w3c.dom.*;
import org.json.*;
import com.jcraft.jsch.*;
import com.hierynomus.smbj.*;
import com.hierynomus.smbj.connection.Connection;
import com.hierynomus.smbj.auth.AuthenticationContext;
import com.hierynomus.smbj.share.DiskShare;
import com.hierynomus.msfscc.fileinformation.FileIdBothDirectoryInformation;
import com.hierynomus.msdtyp.AccessMask;
import com.hierynomus.mssmb2.*;

// Inbound synchronization only. An empty name lists the configured folder.
final class Remote {
    final String protocol,name,path;
    final JSONObject cfg;
    final OutputStream out;
    final JSONArray files=new JSONArray();
    static final int LIMIT=100000000;
    Remote(JSONObject cfg,JSONObject req,OutputStream out)throws Exception{
        this.cfg=cfg;this.out=out;
        protocol=req.getString("protocol");
        name=req.optString("name");
        if(!name.isEmpty()&&!valid(name))throw new IOException("Invalid document name");
        String dir=field("Path").replace('\\','/').replaceAll("/+$","");
        if(Arrays.asList(dir.split("/")).contains(".."))throw new IOException("Use an absolute folder path");
        path=dir.isEmpty()?"":dir+"/";
    }
    String field(String key){return cfg.optString(protocol+key);}
    boolean valid(String n){return n.matches("(?i)[^/\\\\\\x00-\\x1f]+\\.(pdfn?|epub|mobi|docx?|rtf|html?)");}
    void add(String file,long size,String revision)throws Exception{
        if(valid(file)&&size>0&&size<=LIMIT)
            files.put(new JSONObject().put("name",file).put("size",size).put("revision",revision));
    }
    String run()throws Exception{
        switch(protocol){
        case "sftp":sftp();break;
        case "smb":smb();break;
        case "s3":s3();break;
        default:throw new IOException("Unknown storage type");
        }
        return files.toString();
    }
    int port(int fallback){return field("Port").isEmpty()?fallback:Integer.parseInt(field("Port"));}
    void sftp()throws Exception{
        JSch ssh=new JSch();
        int port=port(22);
        String host=field("Host");
        String pin=field("Pin");
        if(!pin.matches("[\\w@.-]+ [A-Za-z0-9+/=]+")||!host.matches("[A-Za-z0-9.:-]+"))
            throw new IOException("Supply the trusted host public key as type and base64");
        String known=(port==22?host:"["+host+"]:"+port)+" "+pin+"\n";
        ssh.setKnownHosts(new ByteArrayInputStream(known.getBytes("UTF-8")));
        Session session=ssh.getSession(field("User"),host,port);
        session.setConfig("StrictHostKeyChecking","yes");
        session.setConfig("PreferredAuthentications","password,keyboard-interactive");
        session.setPassword(field("Key"));
        session.setTimeout(30000);
        try{
            session.connect(18000);
            ChannelSftp ch=(ChannelSftp)session.openChannel("sftp");
            ch.connect(15000);
            if(!path.isEmpty())ch.cd(path);
            if(name.isEmpty()){
                for(ChannelSftp.LsEntry entry:ch.ls(".")){
                    SftpATTRS a=entry.getAttrs();
                    if(!a.isDir()&&!a.isLink())add(entry.getFilename(),a.getSize(),""+a.getMTime());
                }
            }else{
                String literal=name.replace("*","\\*").replace("?","\\?");
                if(ch.lstat(literal).isLink())throw new IOException("Links are not supported");
                try(InputStream in=ch.get(literal)){Services.copy(in,out,LIMIT);}
            }
        }finally{session.disconnect();}
    }
    void smb()throws Exception{
        SmbConfig config=SmbConfig.builder().withSigningRequired(true)
            .withTimeout(30,TimeUnit.SECONDS).withSoTimeout(30,TimeUnit.SECONDS).build();
        AuthenticationContext auth=new AuthenticationContext(field("User"),field("Key").toCharArray(),field("Domain"));
        try(SMBClient client=new SMBClient(config);Connection conn=client.connect(field("Host"),port(445));
            com.hierynomus.smbj.session.Session session=conn.authenticate(auth);
            DiskShare disk=(DiskShare)session.connectShare(field("Share"))){
            String dir=path.replaceFirst("^/+","").replace('/','\\');
            if(name.isEmpty()){
                for(FileIdBothDirectoryInformation entry:disk.list(dir)){
                    if((entry.getFileAttributes()&0x410)==0)add(entry.getFileName(),entry.getEndOfFile(),""+entry.getLastWriteTime().getWindowsTimeStamp());
                }
            }else{
                if(name.contains(":"))throw new IOException("Invalid SMB file");
                try(com.hierynomus.smbj.share.File f=disk.openFile(dir+name,EnumSet.of(AccessMask.GENERIC_READ),
                    null,SMB2ShareAccess.ALL,SMB2CreateDisposition.FILE_OPEN,EnumSet.of(SMB2CreateOptions.FILE_NON_DIRECTORY_FILE));
                    InputStream in=f.getInputStream()){Services.copy(in,out,LIMIT);}
            }
        }
    }
    static byte[] bytes(String s){return s.getBytes(StandardCharsets.UTF_8);}
    static String hex(byte[] b){
        StringBuilder text=new StringBuilder();
        for(byte v:b)text.append(Integer.toHexString(256+(v&255)).substring(1));
        return text.toString();
    }
    static String sha(String s)throws Exception{return hex(MessageDigest.getInstance("SHA-256").digest(bytes(s)));}
    static byte[] mac(byte[] key,String text)throws Exception{
        Mac mac=Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(key,"HmacSHA256"));
        return mac.doFinal(bytes(text));
    }
    static String encode(String s)throws Exception{
        return URLEncoder.encode(s,"UTF-8").replace("+","%20").replace("*","%2A").replace("%7E","~");
    }
    String bucketUrl(String region)throws Exception{
        String bucket=field("Bucket");
        if(!region.matches("[a-zA-Z0-9_-]+")||!bucket.matches("[a-zA-Z0-9][a-zA-Z0-9._-]+"))
            throw new IOException("Check bucket and region");
        String base=field("Host").isEmpty()?"https://s3."+region+".amazonaws.com":Services.endpoint(field("Host"));
        if(!"virtual".equals(field("Style")))return base+"/"+bucket;
        URL endpoint=new URL(base);
        if(!bucket.matches("[a-z0-9][a-z0-9-]*[a-z0-9]")||
                !endpoint.getHost().matches("[a-zA-Z0-9.-]+")||endpoint.getHost().matches("[0-9.]+"))
            throw new IOException("Bucket subdomains need a DNS endpoint and a lowercase bucket without dots. Try path style.");
        return "https://"+bucket+"."+endpoint.getAuthority()+endpoint.getPath();
    }
    void s3()throws Exception{
        String region=field("Region"),prefix=path.replaceFirst("^/+","");
        if(region.isEmpty())region="us-east-1";
        String base=bucketUrl(region);
        String page="";
        do{
            String query=name.isEmpty()?(page.isEmpty()?"":"continuation-token="+encode(page)+"&")+"delimiter=%2F&list-type=2&prefix="+encode(prefix):"";
            URL url=new URL(base+(name.isEmpty()?(new URL(base).getPath().isEmpty()?"/?":"?")+query:"/"+encode(prefix+name).replace("%2F","/")));
            HttpURLConnection conn=(HttpURLConnection)url.openConnection();
            conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(15000);conn.setReadTimeout(45000);
            String stamp=DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'",Locale.US).format(ZonedDateTime.now(ZoneOffset.UTC)),date=stamp.substring(0,8);
            String token=field("Token"),hash=sha("");
            String headers="host:"+url.getAuthority()+"\nx-amz-content-sha256:"+hash+"\nx-amz-date:"+stamp+"\n";
            String keys="host;x-amz-content-sha256;x-amz-date";
            if(!token.isEmpty()){
                headers+="x-amz-security-token:"+token+"\n";keys+=";x-amz-security-token";
                conn.setRequestProperty("x-amz-security-token",token);
            }
            String scope=date+"/"+region+"/s3/aws4_request";
            byte[] signing=mac(mac(mac(mac(bytes("AWS4"+field("Key")),date),region),"s3"),"aws4_request");
            String canonical="GET\n"+url.getPath()+"\n"+query+"\n"+headers+"\n"+keys+"\n"+hash;
            String signature=hex(mac(signing,"AWS4-HMAC-SHA256\n"+stamp+"\n"+scope+"\n"+sha(canonical)));
            conn.setRequestProperty("x-amz-date",stamp);
            conn.setRequestProperty("x-amz-content-sha256",hash);
            conn.setRequestProperty("Authorization","AWS4-HMAC-SHA256 Credential="+field("User")+"/"+scope+", SignedHeaders="+keys+", Signature="+signature);
            try{
                if(conn.getResponseCode()!=200)throw new IOException("S3 returned HTTP "+conn.getResponseCode()+". Check endpoint, bucket style, region and permissions.");
                try(InputStream in=conn.getInputStream()){
                    if(!name.isEmpty()){Services.copy(in,out,LIMIT);return;}
                    ByteArrayOutputStream buf=new ByteArrayOutputStream();Services.copy(in,buf,5000000);
                    if(buf.toString("UTF-8").contains("<!DOCTYPE"))throw new IOException("Invalid S3 response");
                    DocumentBuilderFactory f=DocumentBuilderFactory.newInstance();
                    f.setExpandEntityReferences(false);
                    Document xml=f.newDocumentBuilder().parse(new org.xml.sax.InputSource(new StringReader(buf.toString("UTF-8"))));
                    NodeList nodes=xml.getElementsByTagName("Contents");
                    for(int i=0;i<nodes.getLength();i++){
                        Element el=(Element)nodes.item(i);
                        String key=tag(el,"Key");
                        if(key.startsWith(prefix))add(key.substring(prefix.length()),Long.parseLong(tag(el,"Size")),tag(el,"ETag"));
                    }
                    page=tag(xml.getDocumentElement(),"NextContinuationToken");
                }
            }finally{conn.disconnect();}
        }while(!page.isEmpty()&&files.length()<10000);
    }
    static String tag(Element el,String name){
        Node n=el.getElementsByTagName(name).item(0);
        return n==null?"":n.getTextContent();
    }
}
