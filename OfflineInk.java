package io.erifsx.folioink;

import android.content.res.AssetManager;
import android.util.Base64;
import ai.onnxruntime.*;
import java.io.*;
import java.nio.FloatBuffer;
import java.util.*;

final class OfflineInk {
    private static OrtSession session;
    private static final List<String> alphabet=new ArrayList<>();

    // One grayscale line, 48 pixels high. Keep one session for the app process.
    static synchronized String read(AssetManager assets,String line)throws Exception{
        if(line.length()>140000)throw new IOException("Ink line too long");
        byte[] pixels=Base64.decode(line,Base64.NO_WRAP);
        int width=pixels.length/48;
        if(width<32||width>2048||pixels.length!=48*width)throw new IOException("Invalid ink dimensions");
        OrtEnvironment env=OrtEnvironment.getEnvironment();
        if(session==null){
            try(BufferedReader r=new BufferedReader(new InputStreamReader(assets.open("ocr/dict.txt"),"UTF-8"))){
                alphabet.clear();
                alphabet.add("");
                String s;
                while((s=r.readLine())!=null)alphabet.add(s);
                alphabet.add(" ");
            }
            try(InputStream in=assets.open("ocr/rec.onnx"); OrtSession.SessionOptions opts=new OrtSession.SessionOptions()){
                opts.setIntraOpNumThreads(2);
                byte[] model=new byte[in.available()];
                new DataInputStream(in).readFully(model);
                session=env.createSession(model,opts);
            }
        }
        float[] rgb=new float[pixels.length*3];
        for(int i=0;i<rgb.length;i++)rgb[i]=(pixels[i%pixels.length]&255)/127.5f-1f;
        try(OnnxTensor tensor=OnnxTensor.createTensor(env,FloatBuffer.wrap(rgb),new long[]{1,3,48,width});
            OrtSession.Result result=session.run(Collections.singletonMap("x",tensor))){
            float[][] steps=((float[][][])result.get(0).getValue())[0];
            StringBuilder text=new StringBuilder();
            int previous=0;
            for(float[] scores:steps){
                int best=0;
                for(int i=1;i<scores.length;i++)if(scores[i]>scores[best])best=i;
                if(best!=0&&best!=previous)text.append(alphabet.get(best));
                previous=best;
            }
            return text.toString().trim();
        }
    }
}
