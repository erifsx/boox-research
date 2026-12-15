package io.erifsx.folioink;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.SharedPreferences;
import android.net.Uri;
import android.security.keystore.*;
import java.io.*;
import java.math.BigInteger;
import java.net.*;
import java.security.*;
import java.security.spec.RSAPublicKeySpec;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import org.json.*;

final class Plan {
    private static final String AUTH="https://auth.openai.com", API="https://api.openai.com/v1";
    private static final String TOKEN=AUTH+"/api/accounts/oauth/token", KEY="folio-plan";
    private final Activity activity;
    private final SharedPreferences prefs;
    private final String host;
    private JSONObject db;
    private final SecureRandom random=new SecureRandom();

    Plan(Activity a){
        activity=a;
        prefs=a.getSharedPreferences("plan",0);
        host=hostId(prefs.getString("host",null));
        prefs.edit().putString("host",host).apply();
    }
    // Upgrade the original bare UUID in place, keeping the same host across sign-ins.
    static String hostId(String saved){
        if(saved==null)return "urn:uuid:"+UUID.randomUUID();
        return saved.startsWith("urn:")?saved:"urn:uuid:"+saved;
    }
    private static void check(boolean ok,String message)throws IOException{
        if(!ok)throw new IOException(message);
    }
    private static String enc(byte[] bytes){return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);}
    private static byte[] dec(String value){return Base64.getUrlDecoder().decode(value);}
    private String secret(){byte[] bytes=new byte[32];random.nextBytes(bytes);return enc(bytes);}
    private SecretKey key()throws Exception{
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if(ks.containsAlias(KEY))return (SecretKey)ks.getKey(KEY,null);
        KeyGenerator g=KeyGenerator.getInstance("AES","AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(KEY,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes("GCM").setEncryptionPaddings("NoPadding").build());
        return g.generateKey();
    }
    private void load()throws Exception{
        String saved=prefs.getString("vault","");
        if(saved.isEmpty()){db=new JSONObject().put("accounts",new JSONObject());return;}
        String[] fields=saved.split("\\.");
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,dec(fields[0])));
        db=new JSONObject(new String(cipher.doFinal(dec(fields[1])),"UTF-8"));
    }
    private void save()throws Exception{
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE,key());
        String text=enc(cipher.getIV())+"."+enc(cipher.doFinal(db.toString().getBytes("UTF-8")));
        check(prefs.edit().putString("vault",text).commit(),"Could not store session");
    }
    private static String form(String... parts)throws Exception{
        StringBuilder out=new StringBuilder();
        for(int i=0;i<parts.length;i+=2){
            if(i>0)out.append('&');
            out.append(parts[i]).append('=').append(URLEncoder.encode(parts[i+1],"UTF-8"));
        }
        return out.toString();
    }
    private static String http(String url,String token,String body)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
        try{
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(18000);c.setReadTimeout(120000);
            if(token!=null)c.setRequestProperty("Authorization","Bearer "+token);
            if(body!=null){
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type",token==null?"application/x-www-form-urlencoded":"application/json");
                if(token!=null)c.setRequestProperty("Accept","text/event-stream");
                try(OutputStream o=c.getOutputStream()){o.write(body.getBytes("UTF-8"));}
            }
            int status=c.getResponseCode();
            check(status!=429,"Usage limit reached. Check ChatGPT Settings → Usage.");
            check(status!=401&&status!=403,"Check plan permission and sign in again.");
            check(status==200,"OpenAI returned HTTP "+status+". Check your connection or sign in again.");
            try(BufferedReader reader=new BufferedReader(new InputStreamReader(c.getInputStream(),"UTF-8"))){
                if(url.equals(API+"/responses"))return stream(reader);
                StringBuilder result=new StringBuilder();
                String line;
                while((line=reader.readLine())!=null)result.append(line);
                return result.toString();
            }
        }finally{c.disconnect();}
    }
    static String stream(BufferedReader in)throws Exception{
        StringBuilder answer=new StringBuilder();
        String line;
        while((line=in.readLine())!=null){
            if(!line.startsWith("data:"))continue;
            String data=line.substring(5).trim();
            if(data.equals("[DONE]"))break;
            JSONObject event=new JSONObject(data);
            String type=event.optString("type");
            if(type.equals("response.output_text.delta")||type.equals("response.refusal.delta"))
                answer.append(event.getString("delta"));
            if(type.equals("response.completed")){
                check(answer.length()>0,"No text returned.");
                return answer.toString();
            }
            check(!type.equals("error")&&!type.equals("response.failed")&&!type.equals("response.incomplete"),
                "Request incomplete. Check model access and ChatGPT usage.");
        }
        throw new IOException("Connection ended before the answer was complete.");
    }
    private static JSONObject json(String url)throws Exception{return new JSONObject(http(url,null,null));}
    private static JSONObject exchange(String body)throws Exception{
        return new JSONObject(http(TOKEN,null,body));
    }
    static JSONObject verify(String jwt,String client,String nonce,JSONArray keys)throws Exception{
        String[] parts=jwt.split("\\.",-1);
        check(parts.length==3,"Invalid identity");
        JSONObject header=new JSONObject(new String(dec(parts[0]),"UTF-8"));
        check("RS256".equals(header.getString("alg")),"Invalid signing algorithm");
        for(int i=0;i<keys.length();i++){
            JSONObject k=keys.getJSONObject(i);
            if(!header.getString("kid").equals(k.optString("kid"))||!"RSA".equals(k.optString("kty")))continue;
            Signature sig=Signature.getInstance("SHA256withRSA");
            sig.initVerify(KeyFactory.getInstance("RSA").generatePublic(new RSAPublicKeySpec(
                new BigInteger(1,dec(k.getString("n"))),new BigInteger(1,dec(k.getString("e"))))));
            sig.update((parts[0]+"."+parts[1]).getBytes("US-ASCII"));
            check(sig.verify(dec(parts[2])),"Invalid identity signature");
            JSONObject id=new JSONObject(new String(dec(parts[1]),"UTF-8"));
            long now=System.currentTimeMillis()/1000;
            JSONArray aud=id.optJSONArray("aud");
            boolean match=client.equals(id.opt("aud"));
            if(aud!=null)for(int j=0;j<aud.length();j++)match|=client.equals(aud.optString(j));
            check(match&&client.equals(id.optString("azp",client))&&AUTH.equals(id.getString("iss"))
                &&nonce.equals(id.getString("nonce"))&&id.getLong("exp")>now&&id.getLong("iat")<=now+5
                &&id.optLong("nbf",0)<=now+5&&!id.getString("sub").isEmpty(),"Identity check failed");
            return id;
        }
        throw new IOException("Unknown signing key");
    }
    // Only list general web browsers. Do not expose the authorization URL
    // or a returning account's ID token hint to the WebView or a link handler.
    JSONObject browsers()throws Exception{
        PackageManager pm=activity.getPackageManager();
        Intent probe=new Intent(Intent.ACTION_VIEW,Uri.parse("https://example.org/"))
            .addCategory(Intent.CATEGORY_BROWSABLE);
        JSONObject found=new JSONObject();
        for(ResolveInfo r:pm.queryIntentActivities(probe,PackageManager.MATCH_DEFAULT_ONLY|PackageManager.GET_RESOLVED_FILTER)){
            if(r.filter==null||r.filter.countDataAuthorities()>0||!r.activityInfo.exported)continue;
            String pkg=r.activityInfo.packageName;
            try{
                String version=pm.getPackageInfo(pkg,0).versionName;
                found.put(pkg,new JSONObject().put("name",r.loadLabel(pm).toString()).put("version",version));
            }catch(PackageManager.NameNotFoundException removed){}
        }
        return found;
    }
    private volatile ServerSocket pendingLogin;
    void cancelLogin(){
        ServerSocket server=pendingLogin;
        if(server!=null)try{server.close();}catch(IOException ignored){}
    }
    private void openLogin(String pkg,String url,ServerSocket server)throws Exception{
        check(browsers().has(pkg),"Browser unavailable. Choose another browser.");
        Intent intent=new Intent(Intent.ACTION_VIEW,Uri.parse(url))
            .addCategory(Intent.CATEGORY_BROWSABLE).setPackage(pkg);
        activity.runOnUiThread(()->{
            if(server.isClosed()||activity.isDestroyed())return;
            try{activity.startActivity(intent);}
            catch(android.content.ActivityNotFoundException|SecurityException e){
                try{server.close();}catch(IOException ignored){}
            }
        });
    }
    private void browse(String url){
        activity.runOnUiThread(()->{
            try{activity.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));}
            catch(android.content.ActivityNotFoundException e){
                android.widget.Toast.makeText(activity,"Install a web browser to continue.",1).show();
            }
        });
    }
    private Uri callback(ServerSocket server,String state)throws Exception{
        long end=android.os.SystemClock.elapsedRealtime()+240000;
        while(true){
            long left=end-android.os.SystemClock.elapsedRealtime();
            check(left>0,"Sign-in timed out");
            server.setSoTimeout((int)left);
            try(Socket socket=server.accept()){
                socket.setSoTimeout(4000);
                BufferedReader in=new BufferedReader(new InputStreamReader(socket.getInputStream(),"US-ASCII"));
                String line=in.readLine();
                if(line==null||!line.startsWith("GET /auth/callback?"))continue;
                Uri uri=Uri.parse("http://127.0.0.1"+line.split(" ")[1]);
                if(!state.equals(uri.getQueryParameter("state")))continue;
                while((line=in.readLine())!=null&&!line.isEmpty()){}
                String msg="HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nCache-Control: no-store\r\nConnection: close\r\n\r\nReturn to Folio Ink to finish signing in.";
                socket.getOutputStream().write(msg.getBytes("US-ASCII"));
                return uri;
            }catch(SocketTimeoutException ignored){}
        }
    }
    private static boolean allowed(JSONObject t){
        return Arrays.asList(t.optString("scope").split(" ")).contains("chatgpt.tokens.use.direct");
    }
    private void login(String client,String pkg)throws Exception{
        JSONObject accounts=db.getJSONObject("accounts"), old=accounts.optJSONObject(client);
        check(client.isEmpty()||old!=null,"Unknown account");
        String verifier=secret(),nonce=secret(),state=secret();
        String challenge=enc(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes("US-ASCII")));
        String redirect;
        Uri result;
        try(ServerSocket server=new ServerSocket(0,4,InetAddress.getByName("127.0.0.1"))){
            redirect="http://127.0.0.1:"+server.getLocalPort()+"/auth/callback";
            String query=form("client_id",old==null?"dynamic_agent_client":client,
                "ext_agent_host_id",host,"redirect_uri",redirect,"response_type","code",
                "scope","openid profile email offline_access resource.invoke chatgpt.tokens.use.direct",
                "resource",API,"state",state,"nonce",nonce,"code_challenge_method","S256","code_challenge",challenge);
            if(old==null)query+="&"+form("agent_name_hint","Folio Ink");
            else if(old.has("tokens"))query+="&"+form("id_token_hint",old.getJSONObject("tokens").getString("id_token"));
            pendingLogin=server;
            openLogin(pkg,AUTH+"/api/accounts/authorize?"+query,server);
            result=callback(server,state);
        }catch(SocketException closed){
            throw new IOException("Sign-in stopped. Choose a browser to try again.");
        }finally{pendingLogin=null;}
        check(result.getQueryParameter("error")==null,"Sign-in declined. You can try again in settings.");
        String issued=result.getQueryParameter("client_id");
        if(old==null)client=issued;
        check(client!=null&&!client.isEmpty()&&!client.equals("dynamic_agent_client")
            &&(issued==null||issued.equals(client))&&result.getQueryParameter("code")!=null,"Invalid callback");
        JSONObject t=exchange(form("grant_type","authorization_code","client_id",client,
            "code",result.getQueryParameter("code"),"code_verifier",verifier,"redirect_uri",redirect,"resource",API));
        JSONObject id=verify(t.getString("id_token"),client,nonce,json(AUTH+"/.well-known/jwks.json").getJSONArray("keys"));
        JSONObject record=accounts.optJSONObject(client);
        if(record==null)record=new JSONObject();
        check(id.getString("sub").equals(record.optString("sub",id.getString("sub"))),"Account mismatch");
        record.put("sub",id.getString("sub")).put("label",id.optString("email","ChatGPT")+" · "+client.substring(Math.max(0,client.length()-6)));
        accounts.put(client,record);
        if(!allowed(t)){
            record.remove("tokens");
            if(client.equals(db.optString("active")))db.remove("active");
            save();
            throw new IOException("Plan access was not granted. Review permissions in ChatGPT.");
        }
        record.put("tokens",t.put("expires",System.currentTimeMillis()+1000*t.getLong("expires_in")));
        db.put("active",client);
        save();
    }
    private String access(String client,JSONObject record)throws Exception{
        JSONObject t=record.getJSONObject("tokens");
        if(t.getLong("expires")<System.currentTimeMillis()+60000){
            JSONObject next=exchange(form("grant_type","refresh_token","client_id",client,
                "refresh_token",t.getString("refresh_token"),"resource",API));
            if(!next.has("scope"))next.put("scope",t.getString("scope"));
            next.put("id_token",t.getString("id_token"));
            next.put("expires",System.currentTimeMillis()+1000*next.getLong("expires_in"));
            record.put("tokens",next);save();t=next;
        }
        check(allowed(t),"Sign in to grant plan access.");
        return t.getString("access_token");
    }
    private boolean revoke(String client,JSONObject t){
        for(int i=0;i<2;i++){
            try{
                if(i>0)Thread.sleep(900);
                String endpoint=json(AUTH+"/.well-known/openid-configuration").getString("revocation_endpoint");
                check(endpoint.startsWith(AUTH+"/"),"Invalid endpoint");
                http(endpoint,null,form("token",t.getString("refresh_token"),"client_id",client,"token_type_hint","refresh_token"));
                return true;
            }catch(Exception ignored){}
        }
        return false;
    }
    synchronized JSONObject config()throws Exception{
        load();
        JSONObject cfg=db.optJSONObject("config");
        return cfg==null?new JSONObject():cfg;
    }
    synchronized String run(String op,String data)throws Exception{
        JSONObject cfg=config();
        if(op.equals("config"))return Services.masked(cfg).toString();
        if(op.equals("configure")){
            db.put("config",Services.merge(cfg,new JSONObject(data)));
            save();
            return "saved";
        }
        String provider=cfg.optString("provider","plan");
        if(!provider.equals("plan")&&!op.equals("planStatus")){
            String label=provider.equals("claude")?"Claude API":"OpenAI-compatible API";
            if(op.equals("status"))return new JSONObject().put("active",provider).put("api",true)
              .put("accounts",new JSONArray().put(new JSONObject().put("id",provider).put("label",label))).toString();
            if(op.equals("models")){
                String model=cfg.optString(provider+"Model");
                check(!model.isEmpty(),"Set the API model in Settings");
                return new JSONArray().put(new JSONObject().put("name",label+" · "+model).put("slug",model)).toString();
            }
            if(op.equals("generate"))return Services.generate(cfg,new JSONObject(data));
        }
        if(op.equals("planStatus"))op="status";
        JSONObject accounts=db.getJSONObject("accounts");
        String client=db.optString("active","");
        JSONObject record=accounts.optJSONObject(client);
        if(op.equals("usage")){browse("https://chatgpt.com/settings/usage");return "";}
        if(op.equals("login")){
            JSONObject args=new JSONObject(data);
            login(args.getString("client"),args.getString("browser"));
        }
        else if(op.equals("logout")){
            check(record!=null,"Already signed out");
            boolean ok=revoke(client,record.getJSONObject("tokens"));
            record.remove("tokens");db.remove("active");save();
            check(ok,"Signed out locally. Remote revocation was not confirmed. Disconnect in ChatGPT settings.");
        }else if(op.equals("models")||op.equals("generate")){
            check(record!=null,"Sign in first");
            String token=access(client,record);
            if(op.equals("models")){
                JSONArray models=new JSONObject(http(API+"/models",token,null)).getJSONArray("models");
                JSONArray list=new JSONArray();
                for(int i=0;i<models.length();i++){
                    JSONObject m=models.getJSONObject(i);
                    if("list".equals(m.optString("visibility")))
                        list.put(new JSONObject().put("name",m.getString("display_name")).put("slug",m.getString("slug")));
                }
                check(list.length()>0,"No eligible models for this account");
                return list.toString();
            }
            JSONObject req=new JSONObject(data);
            check(client.equals(req.getString("client")),"Account changed. Reopen the prompt.");
            JSONObject body=new JSONObject().put("model",req.getString("model")).put("store",false).put("stream",true)
                .put("input",req.has("input")?req.getJSONArray("input"):new JSONArray().put(new JSONObject().put("role","user").put("content",req.getString("prompt"))));
            return http(API+"/responses",token,body.toString());
        }else check(op.equals("status"),"Unknown action");
        JSONObject status=new JSONObject().put("active",db.optString("active",""));
        JSONArray list=new JSONArray();
        Iterator<String> it=accounts.keys();
        while(it.hasNext()){
            String id=it.next();
            list.put(new JSONObject().put("id",id).put("label",accounts.getJSONObject(id).getString("label")));
        }
        boolean welcome=op.equals("login")&&!db.optBoolean("welcomed");
        if(welcome){db.put("welcomed",true);save();}
        return status.put("accounts",list).put("welcome",welcome).toString();
    }
}
