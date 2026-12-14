package io.erifsx.folioink;

import java.lang.reflect.Method;

// Optional BOOX firmware API. Keep the device's own step count for each slider.
final class Frontlight {
    private final Method read, write;
    private final int[] channels;
    private final int[] limits=new int[2];
    final boolean combined;

    static Frontlight detect(){
        try{return new Frontlight(Class.forName("android.onyx.hardware.DeviceController"));}
        catch(Exception|LinkageError unavailable){return null;}
    }

    Frontlight(Class<?> api)throws Exception{
        combined=(Boolean)api.getMethod("checkCTM").invoke(null);
        // CTM exposes intensity and temperature. Older devices expose the two LEDs.
        channels=combined?new int[]{7,6}:new int[]{3,2};
        read=api.getMethod("getLightValue",int.class);
        write=api.getMethod("setLightValue",int.class,int.class);
        Method max=api.getMethod("getMaxLightValue",int.class);
        for(int i=0;i<2;i++){
            limits[i]=((Number)max.invoke(null,channels[i])).intValue();
            if(limits[i]<1)throw new IllegalStateException();
            value(i);
        }
    }

    int limit(int index){return limits[index];}
    int value(int index)throws Exception{
        int v=((Number)read.invoke(null,channels[index])).intValue();
        if(v<0||v>limits[index])throw new IllegalStateException();
        return v;
    }
    void set(int index,int value)throws Exception{
        if(index<0||index>1||value<0||value>limits[index])throw new IllegalArgumentException();
        Object ok=write.invoke(null,channels[index],value);
        if(Boolean.FALSE.equals(ok)&&value(index)!=value)throw new IllegalStateException();
    }
}
