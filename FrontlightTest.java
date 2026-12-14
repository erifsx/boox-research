package io.erifsx.folioink;

public final class FrontlightTest {
    private static boolean ctm,deny;
    private static final int[] levels={0,0,11,7,0,0,12,61};
    public static boolean checkCTM(){return ctm;}
    public static int getMaxLightValue(int type){return type==7?100:32;}
    public static int getLightValue(int type){return levels[type];}
    public static boolean setLightValue(int type,int level){
        if(deny)return false;
        levels[type]=level;
        return true;
    }
    public static void main(String[] args)throws Exception{
        assert Frontlight.detect()==null;
        for(boolean combined:new boolean[]{false,true}){
            ctm=combined;
            int intensity=ctm?7:3,color=ctm?6:2;
            Frontlight light=new Frontlight(FrontlightTest.class);
            assert light.combined==ctm;
            assert light.value(0)==levels[intensity]&&light.value(1)==levels[color];
            assert light.limit(0)==(ctm?100:32);
            light.set(0,light.limit(0));
            light.set(1,0);
            assert levels[intensity]==light.limit(0)&&levels[color]==0;
            try{light.set(1,33);throw new AssertionError();}catch(IllegalArgumentException expected){}
            try{light.set(2,1);throw new AssertionError();}catch(IllegalArgumentException expected){}
            deny=true;
            try{light.set(0,5);throw new AssertionError();}catch(IllegalStateException expected){}
            deny=false;
        }
        System.out.println("BOOX channel selection, independent levels, invalid values and denied writes passed");
    }
}
