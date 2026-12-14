package io.erifsx.folioink;

import java.io.*;
import org.json.*;

public class ServicesTest {
    static void verify(boolean ok){if(!ok)throw new AssertionError();}
    public static void main(String[] args)throws Exception{
        JSONObject req=new JSONObject().put("input",new JSONArray()
          .put(new JSONObject().put("role","developer").put("content","Use evidence"))
          .put(new JSONObject().put("role","user").put("content",new JSONArray()
            .put(new JSONObject().put("type","input_text").put("text","Read"))
            .put(new JSONObject().put("type","input_image").put("image_url","data:image/png;base64,abcd")))));
        JSONObject c=Services.payload(req,"test",true);
        verify("Use evidence".equals(c.getString("system")));
        verify(c.getJSONArray("messages").getJSONObject(0).getJSONArray("content").getJSONObject(1).getJSONObject("source").getString("data").equals("abcd"));
        JSONObject o=Services.payload(req,"test",false);
        verify(o.getJSONArray("messages").getJSONObject(0).getString("role").equals("system"));
        verify(o.getJSONArray("messages").getJSONObject(1).getJSONArray("content").getJSONObject(1).has("image_url"));
        JSONObject old=new JSONObject().put("openHost","https://localhost").put("openKey","private");
        verify(!Services.masked(old).toString().contains("private"));
        try{Services.merge(old,new JSONObject().put("openHost","https://example.org"));throw new AssertionError();}
        catch(IOException expected){}
        System.out.println("Provider payloads, secret masking and endpoint binding passed");
        JSONObject credentials=new JSONObject().put("tavilyKey","fixture").put("engine","tavily")
            .put("searxHost","https://example.org").put("searchDefaults",new JSONArray().put("web"));
        JSONObject off=Services.merge(credentials,Services.masked(credentials).put("enabledSources",new JSONArray()));
        for(String op:new String[]{"search","related","hnSearch","patentSearch","webSearch"}){
            try{Services.checkSearch(off,op);throw new AssertionError(op);}
            catch(IOException expected){}
        }
        JSONObject on=Services.merge(off,Services.masked(off).put("enabledSources",new JSONArray().put("web")));
        Services.checkSearch(on,"webSearch");
        verify(on.getString("tavilyKey").equals("fixture")&&on.getString("searxHost").equals("https://example.org"));
        verify(Services.masked(on).getBoolean("tavilyKeySet")&&!Services.masked(on).has("tavilyKey"));
        verify(on.getJSONArray("searchDefaults").getString(0).equals("web"));
        verify(!Services.merge(on,Services.masked(on).put("tavilyKeyClear",true)).has("tavilyKey"));
        System.out.println("Disabled searches blocked, credentials and defaults retained until explicit removal");
        JSONObject storage=new JSONObject().put("s3Bucket","research");
        Remote s3=new Remote(storage,new JSONObject().put("protocol","s3"),null);
        verify(s3.bucketUrl("us-west-2").equals("https://s3.us-west-2.amazonaws.com/research"));
        storage.put("s3Host","https://storage.example.org:9000/api/");
        verify(s3.bucketUrl("auto").equals("https://storage.example.org:9000/api/research"));
        storage.put("s3Style","virtual");
        verify(s3.bucketUrl("eu-central-1").equals("https://research.storage.example.org:9000/api"));
        storage.put("s3Bucket","invalid.name");
        try{s3.bucketUrl("auto");throw new AssertionError();}catch(IOException expected){}
        System.out.println("S3 endpoint tests passed");
        if(args.length==0)return;
        JSONObject config=new JSONObject(new String(java.nio.file.Files.readAllBytes(java.nio.file.Paths.get(args[0])),"UTF-8"));
        for(String key:new String[]{"open","searx","sftp","s3","smb"}){
            if(!config.has(key+"Host"))continue;
            if(key.equals("open")){
                verify(Services.generate(config,new JSONObject().put("prompt","hello").put("client","open")).equals("ok"));
            }else if(key.equals("searx")){
                verify(new JSONArray(Services.search(config,"test search")).length()==1);
            }else{
                JSONObject request=new JSONObject().put("protocol",key);
                JSONArray files=new JSONArray(new Remote(config,request,null).run());
                verify(files.length()==1);
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                new Remote(config,request.put("name",files.getJSONObject(0).getString("name")),out).run();
                verify(out.toString("UTF-8").equals("hello"));
            }
            System.out.println(key+" integration passed");
        }
    }
}
