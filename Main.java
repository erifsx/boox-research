package io.erifsx.folioink;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.net.Uri;
import java.io.*;
import java.net.*;
import java.util.concurrent.*;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import org.json.JSONObject;

public class Main extends Activity {
    private static final String BASE="https://appassets.androidplatform.net/";
    private static final String ID="(?:[a-zA-Z.-]+/\\d{7}|\\d{4}\\.\\d{4,5})(?:v\\d+)?";
    private final ExecutorService queue=Executors.newFixedThreadPool(3);
    private WebView view;
    private Plan plan;

    private File paper(String id) {
        if(!id.matches(ID)) throw new IllegalArgumentException("Invalid paper identifier");
        return new File(getFilesDir(),id.replace('/','_')+".pdf");
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        plan=new Plan(this);
        view=new WebView(this);
        setContentView(view);
        WebSettings s=view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        view.addJavascriptInterface(new Bridge(),"Ink");
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                Uri u=r.getUrl();
                String path=u.getPath().substring(1);
                try {
                    if(u.toString().startsWith(BASE)){
                        if(path.startsWith("papers/"))
                            return new WebResourceResponse("application/pdf",null,new FileInputStream(paper(path.substring(7))));
                        if(path.matches("[a-zA-Z0-9.-]+")){
                            String mime=path.endsWith("html")?"text/html":path.endsWith("css")?"text/css":"text/javascript";
                            return new WebResourceResponse(mime,"UTF-8",getAssets().open(path));
                        }
                    }
                }catch(Exception ignored){}
                return new WebResourceResponse("text/plain","UTF-8",404,"Missing",null,null);
            }
        });
        view.loadUrl(BASE+"index.html");
    }
    @Override public void onBackPressed(){
        view.evaluateJavascript("window.goBack && goBack()",v->{if(!"true".equals(v))finish();});
    }
    @Override public void onDestroy(){queue.shutdownNow();view.destroy();super.onDestroy();}

    private void fetch(String address,OutputStream out,int limit) throws Exception {
        URL url=new URL(address);
        if(!url.getProtocol().equals("https") || url.getUserInfo()!=null)throw new IOException("Use an HTTPS address");
        HttpURLConnection c=(HttpURLConnection)url.openConnection();
        try {
            c.setRequestProperty("User-Agent","FolioInk/0.7 (personal arXiv reader)");
            c.setConnectTimeout(20000);
            c.setReadTimeout(60000);
            int status=c.getResponseCode();
            if(status!=200)throw new IOException("Server returned "+status);
            try(InputStream in=c.getInputStream()){
                byte[] data=new byte[32768];
                int n;
                while((n=in.read(data))!=-1){
                    if((limit-=n)<0)throw new IOException("File too large");
                    out.write(data,0,n);
                }
            }
        }finally{c.disconnect();}
    }
    private long last;
    private synchronized String search(String query,boolean related) throws Exception {
        long now=android.os.SystemClock.elapsedRealtime();
        if(last!=0 && now-last<3100)Thread.sleep(3100-now+last);
        last=android.os.SystemClock.elapsedRealtime();
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        boolean byId=related&&query.startsWith("id:")&&query.substring(3).matches(ID);
        String params=byId?"id_list="+URLEncoder.encode(query.substring(3),"UTF-8"):
            "search_query="+URLEncoder.encode(query,"UTF-8");
        fetch("https://export.arxiv.org/api/query?"+params+"&sortBy="+(related?"relevance":"submittedDate")+"&sortOrder=descending&max_results=40",bytes,4000000);
        return bytes.toString("UTF-8");
    }
    private synchronized String download(String id)throws Exception{
        File file=paper(id);
        if(!file.exists()){
            File temp=File.createTempFile("paper",".tmp",getFilesDir());
            try {
                try(OutputStream out=new FileOutputStream(temp)){
                    fetch("https://arxiv.org/pdf/"+id,out,100000000);
                }
                try(DataInputStream in=new DataInputStream(new FileInputStream(temp))){
                    if(in.readInt()!=0x25504446)throw new IOException("Invalid PDF");
                }
                if(!temp.renameTo(file))throw new IOException("Couldn't save PDF");
            }finally{temp.delete();}
        }
        return id;
    }
    class Bridge {
        @JavascriptInterface public void request(int key,String op,String data){
            if(op.equals("codex") || op.equals("chatgpt")){
                runOnUiThread(()->{
                    try{
                        ClipboardManager clipboard=getSystemService(ClipboardManager.class);
                        clipboard.setPrimaryClip(ClipData.newPlainText("Folio Ink prompt",data));
                        String url=op.equals("codex")?"https://chatgpt.com/codex":"https://chatgpt.com/";
                        startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));
                        reply(key,true,"copied");
                    }catch(Exception ex){reply(key,false,"Could not open the browser. Copy the prompt manually.");}
                });
                return;
            }
            queue.execute(()->{
                try{
                    String result;
                    if(op.equals("search")||op.equals("related"))result=search(data,op.equals("related"));
                    else if(op.equals("pdf"))result=download(data);
                    else result=plan.run(op,data);
                    reply(key,true,result);
                }catch(Exception ex){reply(key,false,ex.getMessage()==null?"Connection failed":ex.getMessage());}
            });
        }
        void reply(int key,boolean ok,String value){
            runOnUiThread(()->{if(!isDestroyed())view.evaluateJavascript("reply("+key+","+ok+","+JSONObject.quote(value)+")",null);});
        }
    }
}
