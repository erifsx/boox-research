package io.erifsx.folioink;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.net.Uri;
import android.database.Cursor;
import android.provider.OpenableColumns;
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

    private Frontlight frontlight;
    private void windowLight(int percent){
        android.view.WindowManager.LayoutParams params=getWindow().getAttributes();
        params.screenBrightness=percent<0?-1f:Math.max(.01f,percent/100f);
        getWindow().setAttributes(params);
    }
    private String light(String data)throws Exception{
        JSONObject req=new JSONObject(data);
        boolean device=frontlight!=null;
        if(req.has("value")){
            if(req.getBoolean("device")!=device)throw new IllegalStateException();
            int v=req.getInt("value");
            if(device)frontlight.set(req.getInt("channel"),v);
            else{
                if(v!=-1&&(v<1||v>100))throw new IllegalArgumentException();
                windowLight(v);
                getPreferences(MODE_PRIVATE).edit().putInt("brightness",v).apply();
            }
            return "ok";
        }
        JSONObject state=new JSONObject().put("device",device);
        if(device){
            state.put("combined",frontlight.combined);
            for(int i=0;i<2;i++)state.put("max"+i,frontlight.limit(i)).put("level"+i,frontlight.value(i));
        }else{
            int v=getPreferences(MODE_PRIVATE).getInt("brightness",-1);
            int system=android.provider.Settings.System.getInt(getContentResolver(),
                android.provider.Settings.System.SCREEN_BRIGHTNESS,128);
            state.put("system",v<0).put("max0",100).put("level0",v<0?Math.max(1,Math.min(100,Math.round(system*100f/255))):v);
        }
        return state.toString();
    }

    private File paper(String id) {
        if(!id.matches(ID)) throw new IllegalArgumentException("Invalid paper identifier");
        return new File(getFilesDir(),id.replace('/','_')+".pdf");
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        frontlight=Frontlight.detect();
        if(frontlight==null)windowLight(getPreferences(MODE_PRIVATE).getInt("brightness",-1));
        plan=new Plan(this);
        view=new WebView(this){
            @Override public boolean onTouchEvent(android.view.MotionEvent e){
                if(e.getActionMasked()==android.view.MotionEvent.ACTION_DOWN
                        &&e.getToolType(0)==android.view.MotionEvent.TOOL_TYPE_STYLUS)
                    requestUnbufferedDispatch(e);
                return super.onTouchEvent(e);
            }
        };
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
                        if(path.startsWith("transfer/")){
                            String id=path.substring(9);
                            if(!id.matches("[a-f0-9-]{36}"))throw new IOException("Invalid transfer");
                            File tmp=new File(getCacheDir(),"incoming-"+id);
                            InputStream in=new FileInputStream(tmp);
                            tmp.delete();
                            return new WebResourceResponse("application/octet-stream",null,in);
                        }
                        if(path.equals("selected.pdfn")&&incoming!=null){
                            Uri selected=incoming;incoming=null;
                            return new WebResourceResponse("application/octet-stream",null,getContentResolver().openInputStream(selected));
                        }
                        if(path.startsWith("papers/"))
                            return new WebResourceResponse("application/pdf",null,new FileInputStream(paper(path.substring(7))));
                        if(path.matches("[a-zA-Z0-9.-]+")){
                            String mime=path.endsWith("html")?"text/html":path.endsWith("css")?"text/css":path.endsWith(".ttf")?"font/ttf":"text/javascript";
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
    @Override public void onDestroy(){if(plan!=null)plan.cancelLogin();queue.shutdownNow();try{if(output!=null)output.close();}catch(IOException ignored){}view.destroy();super.onDestroy();}

    private void fetch(String address,OutputStream out,int limit) throws Exception {
        URL url=new URL(address);
        if(!url.getProtocol().equals("https") || url.getUserInfo()!=null)throw new IOException("Use an HTTPS address");
        HttpURLConnection c=(HttpURLConnection)url.openConnection();
        try {
            c.setRequestProperty("User-Agent","FolioInk/0.31 (personal arXiv reader)");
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
    // Android's Storage Access Framework grants access only to the user's chosen document.
    private volatile Uri incoming;
    private OutputStream output;
    private int pendingKey;
    private Bridge pendingBridge;
    private void choose(Bridge bridge,int key,boolean exporting,String filename){
        if(pendingBridge!=null||output!=null){bridge.reply(key,false,"Finish the previous file operation first.");return;}
        Intent intent=new Intent(exporting?Intent.ACTION_CREATE_DOCUMENT:Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(exporting&&filename.endsWith(".pdf")?"application/pdf":"*/*");
        if(exporting){
            if(filename.endsWith(".pdfn"))intent.setType("application/octet-stream");
            intent.putExtra(Intent.EXTRA_TITLE,filename.replaceAll("[^a-zA-Z0-9._-]","_"));
        }
        pendingKey=key;pendingBridge=bridge;
        try{startActivityForResult(intent,exporting?61:62);}
        catch(Exception ex){pendingBridge=null;bridge.reply(key,false,"No file picker available");}
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if((code!=61&&code!=62)||pendingBridge==null)return;
        Bridge bridge=pendingBridge;pendingBridge=null;
        int key=pendingKey;
        Uri uri=data==null?null:data.getData();
        if(result!=RESULT_OK||uri==null||!"content".equals(uri.getScheme())){
            bridge.reply(key,false,"File selection cancelled");return;
        }
        if(code==62){
            incoming=uri;
            String name=uri.getLastPathSegment();
            try(Cursor c=getContentResolver().query(uri,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
                if(c!=null&&c.moveToFirst())name=c.getString(0);
            }catch(Exception ignored){}
            bridge.reply(key,true,name==null?"book.pdfn":name);
            return;
        }
        queue.execute(()->{
            try{
                output=getContentResolver().openOutputStream(uri,"wt");
                if(output==null)throw new IOException();
                bridge.reply(key,true,"ready");
            }catch(Exception ex){bridge.reply(key,false,"Cannot write this file");}
        });
    }
    private synchronized String writeChunk(String data)throws IOException{
        if(output==null)throw new IOException("No export in progress");
        if(data.isEmpty()){
            try{output.close();}finally{output=null;}
        }else{
            try{output.write(android.util.Base64.decode(data,android.util.Base64.NO_WRAP));}
            catch(IOException ex){try{output.close();}finally{output=null;}throw ex;}
        }
        return "ok";
    }
    private String transfer(String op,String data)throws Exception{
        String id=java.util.UUID.randomUUID().toString();
        File temp=new File(getCacheDir(),"incoming-"+id);
        try(FileOutputStream out=new FileOutputStream(temp)){
            if(op.equals("article")){
                URL url=new URL(data);
                if(!url.getProtocol().equals("https")||url.getUserInfo()!=null||url.getHost().equals("appassets.androidplatform.net"))
                    throw new IOException("Expected a public HTTPS link");
                for(InetAddress addr:InetAddress.getAllByName(url.getHost()))
                    if(addr.isAnyLocalAddress()||addr.isLoopbackAddress()||addr.isLinkLocalAddress()||addr.isSiteLocalAddress())
                        throw new IOException("A public article address is required");
                HttpURLConnection c=(HttpURLConnection)url.openConnection();
                try{
                    c.setConnectTimeout(15000);c.setReadTimeout(30000);c.setInstanceFollowRedirects(false);
                    if(c.getResponseCode()!=200)throw new IOException("Article returned HTTP "+c.getResponseCode());
                    String type=String.valueOf(c.getContentType());
                    if(!type.contains("html")&&!type.contains("application/pdf"))throw new IOException("Expected HTML or PDF");
                    try(InputStream in=c.getInputStream()){Services.copy(in,out,25000000);}
                }finally{c.disconnect();}
            }else new Remote(plan.config(),new JSONObject(data),out).run();
        }catch(Exception e){temp.delete();throw e;}
        return id;
    }
    class Bridge {
        @JavascriptInterface public void readingFullscreen(boolean enabled){
            runOnUiThread(()->{
                android.view.WindowInsetsController bars=getWindow().getInsetsController();
                if(bars==null)return;
                int types=android.view.WindowInsets.Type.systemBars();
                if(enabled){
                    bars.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                    bars.hide(types);
                }else{
                    bars.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_BARS_BY_SWIPE);
                    bars.show(types);
                }
            });
        }

        @JavascriptInterface public void request(int key,String op,String data){
            // The login worker holds the account lock while awaiting the browser.
            if(op.equals("cancelLogin")){plan.cancelLogin();reply(key,true,"");return;}
            if(op.equals("light")){
                runOnUiThread(()->{
                    try{reply(key,true,light(data));}
                    catch(Exception|LinkageError failure){
                        if(frontlight!=null)frontlight=null;
                        reply(key,false,"Light control unavailable. Reopen for Android brightness.");
                    }
                });
                return;
            }
            if(op.equals("pick")||op.equals("export")){
                runOnUiThread(()->choose(this,key,op.equals("export"),data));return;
            }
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
                    if(op.equals("search")||op.equals("related")||op.endsWith("Search"))
                        Services.checkSearch(plan.config(),op);
                    if(op.equals("search")||op.equals("related"))result=search(data,op.equals("related"));
                    else if(op.equals("pdf"))result=download(data);
                    else if(op.equals("chunk"))result=writeChunk(data);
                    else if(op.equals("offlineInk"))result=OfflineInk.read(getAssets(),data);
                    else if(op.equals("hnSearch")||op.equals("patentSearch"))result=Services.publicSearch(op,data);
                    else if(op.equals("webSearch"))result=Services.search(plan.config(),data);
                    else if(op.equals("remoteList"))result=new Remote(plan.config(),new JSONObject(data),null).run();
                    else if(op.equals("remoteGet")||op.equals("article"))result=transfer(op,data);
                    else if(op.equals("loginBrowsers"))result=plan.browsers().toString();
                    else result=plan.run(op,data);
                    reply(key,true,result);
                }catch(LinkageError err){reply(key,false,"This device does not support the selected connection.");}
                catch(Exception ex){reply(key,false,ex.getMessage()==null?"Connection failed":ex.getMessage());}
            });
        }
        void reply(int key,boolean ok,String value){
            runOnUiThread(()->{if(!isDestroyed())view.evaluateJavascript("reply("+key+","+ok+","+JSONObject.quote(value)+")",null);});
        }
    }
}
