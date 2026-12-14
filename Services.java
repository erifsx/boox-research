package io.erifsx.folioink;

import java.io.*;
import java.net.*;
import org.json.*;

final class Services {
    private static final String[] SECRETS={"claudeKey","openKey","tavilyKey","sftpKey","smbKey","s3Key","s3Token"};
    static JSONObject masked(JSONObject config)throws Exception{
        JSONObject copy=new JSONObject(config.toString());
        for(String key:SECRETS){
            copy.put(key+"Set",!copy.optString(key).isEmpty());
            copy.remove(key);
        }
        return copy;
    }
    static JSONObject merge(JSONObject old,JSONObject update)throws Exception{
        for(String key:SECRETS){
            if(update.optBoolean(key+"Clear"))update.remove(key);
            else if(update.optString(key).isEmpty()&&!old.optString(key).isEmpty()){
                String prefix=key.replaceFirst("(Key|Token)$","");
                for(String prop:new String[]{"Host","User","Port","Pin","Domain"}){
                    String name=prefix+prop;
                    if(!old.optString(name).equals(update.optString(name)))
                        throw new IOException("Re-enter or clear the "+prefix+" credential for the new connection");
                }
                update.put(key,old.getString(key));
            }
            update.remove(key+"Clear");
            update.remove(key+"Set");
        }
        for(String field:new String[]{"openHost","searxHost","s3Host"})
            if(!update.optString(field).isEmpty())endpoint(update.getString(field));
        return update;
    }
    static String endpoint(String raw)throws Exception{
        URL u=new URL(raw);
        if(!"https".equals(u.getProtocol())||u.getHost().isEmpty()||u.getUserInfo()!=null||u.getQuery()!=null||u.getRef()!=null)
            throw new IOException("Enter an HTTPS base URL without credentials or query parameters");
        return raw.replaceAll("/+$","");
    }
    static void copy(InputStream in,OutputStream out,int limit)throws IOException{
        byte[] buf=new byte[32768];
        for(int n;(n=in.read(buf))!=-1;){
            if((limit-=n)<0)throw new IOException("File exceeds size limit");
            out.write(buf,0,n);
        }
    }
    static String https(String url,String key,boolean claude,JSONObject body)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
        try{
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(100000);
            if(!key.isEmpty())c.setRequestProperty(claude?"x-api-key":"Authorization",claude?key:"Bearer "+key);
            if(claude)c.setRequestProperty("anthropic-version","2023-06-01");
            if(body!=null){
                c.setRequestProperty("Content-Type","application/json");
                c.setDoOutput(true);
                try(OutputStream out=c.getOutputStream()){out.write(body.toString().getBytes("UTF-8"));}
            }
            if(c.getResponseCode()!=200)throw new IOException("Provider returned HTTP "+c.getResponseCode()+". Check the address, key and model.");
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            try(InputStream in=c.getInputStream()){copy(in,out,8000000);}
            return out.toString("UTF-8");
        }finally{c.disconnect();}
    }
    static JSONObject payload(JSONObject req,String model,boolean claude)throws Exception{
        JSONArray input=req.optJSONArray("input"),messages=new JSONArray();
        if(input==null)input=new JSONArray().put(new JSONObject().put("role","user").put("content",req.getString("prompt")));
        JSONObject body=new JSONObject().put("model",model).put("messages",messages);
        if(claude)body.put("max_tokens",4096);
        for(int i=0;i<input.length();i++){
            JSONObject m=input.getJSONObject(i);
            String role=m.getString("role");
            if(role.equals("developer"))role="system";
            Object content=m.get("content");
            if(role.equals("system")&&claude){body.put("system",content);continue;}
            if(content instanceof JSONArray){
                JSONArray parts=new JSONArray(),raw=(JSONArray)content;
                for(int j=0;j<raw.length();j++){
                    JSONObject part=raw.getJSONObject(j);
                    if(part.has("text"))parts.put(new JSONObject().put("type","text").put("text",part.getString("text")));
                    else{
                        String image=part.getString("image_url");
                        if(!image.startsWith("data:image/png;base64,"))throw new IOException("Expected PNG ink");
                        if(claude)parts.put(new JSONObject().put("type","image").put("source",new JSONObject()
                          .put("type","base64").put("media_type","image/png").put("data",image.substring(image.indexOf(',')+1))));
                        else parts.put(new JSONObject().put("type","image_url").put("image_url",new JSONObject().put("url",image)));
                    }
                }
                content=parts;
            }
            messages.put(new JSONObject().put("role",role).put("content",content));
        }
        return body;
    }
    static String generate(JSONObject cfg,JSONObject req)throws Exception{
        String provider=cfg.getString("provider");
        if(!provider.equals(req.getString("client")))throw new IOException("Provider changed. Reopen chat.");
        boolean claude=provider.equals("claude");
        String url=claude?"https://api.anthropic.com/v1/messages":endpoint(cfg.getString("openHost"))+"/chat/completions";
        String model=cfg.getString(provider+"Model");
        if(model.isEmpty())throw new IOException("Choose a model in Settings");
        JSONObject reply=new JSONObject(https(url,cfg.optString(provider+"Key"),claude,payload(req,model,claude)));
        if(!claude)return reply.getJSONArray("choices").getJSONObject(0).getJSONObject("message").getString("content");
        JSONArray blocks=reply.getJSONArray("content");
        StringBuilder answer=new StringBuilder();
        for(int i=0;i<blocks.length();i++)answer.append(blocks.getJSONObject(i).optString("text"));
        if(answer.length()==0)throw new IOException("No answer from Claude");
        return answer.toString();
    }
    // Public indexes never receive a configured web engine's credentials.
    static void checkSearch(JSONObject cfg,String op)throws IOException{
        JSONArray enabled=cfg.optJSONArray("enabledSources");
        if(enabled==null)return;
        String id;
        switch(op){
            case "search":case "related":id="arxiv";break;
            case "hnSearch":id="hn";break;
            case "patentSearch":id="patents";break;
            case "webSearch":id="web";break;
            default:return;
        }
        for(int i=0;i<enabled.length();i++)if(id.equals(enabled.optString(i)))return;
        throw new IOException("This source is off in Settings → Search.");
    }
    static String publicSearch(String op,String query)throws Exception{
        String q=URLEncoder.encode(query,"UTF-8");
        String url;
        if(op.equals("hnSearch"))url="https://hn.algolia.com/api/v1/search?query="+q+"&tags=story&hitsPerPage=8";
        else if(op.equals("patentSearch"))url="https://patents.google.com/xhr/query?url="+
            URLEncoder.encode("q="+q+"&num=10","UTF-8")+"&exp=";
        else throw new IOException("Unknown search source");
        return https(url,"",false,null);
    }
    static String search(JSONObject cfg,String query)throws Exception{
        boolean tavily="tavily".equals(cfg.optString("engine"));
        String result;
        if(tavily){
            if(cfg.optString("tavilyKey").isEmpty())throw new IOException("Add a Tavily key in Settings");
            result=https("https://api.tavily.com/search",cfg.getString("tavilyKey"),false,new JSONObject()
                .put("query",query).put("max_results",8));
        }else{
            if(cfg.optString("searxHost").isEmpty())throw new IOException("Set a SearXNG server or Tavily key in Settings");
            result=https(endpoint(cfg.getString("searxHost"))+"/search?format=json&q="+URLEncoder.encode(query,"UTF-8"),"",false,null);
        }
        JSONArray list=new JSONObject(result).getJSONArray("results"),out=new JSONArray();
        for(int i=0;i<list.length()&&out.length()<12;i++){
            JSONObject item=list.getJSONObject(i);
            if(!item.optString("url").startsWith("https://"))continue;
            String text=item.optString("content");
            out.put(new JSONObject().put("url",item.getString("url")).put("title",item.optString("title"))
                .put("snippet",text.substring(0,Math.min(400,text.length()))));
        }
        return out.toString();
    }
}
