package io.erifsx.folioink;
import java.io.*;
import java.security.*;
import java.security.interfaces.RSAPublicKey;
import java.util.Base64;
import org.json.*;

public class PlanTest {
    static String enc(byte[] b){return Base64.getUrlEncoder().withoutPadding().encodeToString(b);}
    static String signed(KeyPair pair,JSONObject claims)throws Exception{
        String text=enc("{\"alg\":\"RS256\",\"kid\":\"test\"}".getBytes())+"."+enc(claims.toString().getBytes());
        Signature s=Signature.getInstance("SHA256withRSA");
        s.initSign(pair.getPrivate());s.update(text.getBytes());
        return text+"."+enc(s.sign());
    }
    interface Attempt {void run()throws Exception;}
    static void reject(Attempt test)throws Exception{
        try{test.run();throw new AssertionError("Unexpected acceptance");}catch(IOException expected){}
    }
    static String stream(String s)throws Exception{return Plan.stream(new BufferedReader(new StringReader(s)));}
    public static void main(String[] args)throws Exception{
        String host=Plan.hostId(null);
        if(!host.startsWith("urn:uuid:")||java.util.UUID.fromString(host.substring(9)).version()!=4
            ||!host.equals(Plan.hostId(host.substring(9)))||!host.equals(Plan.hostId(host)))
            throw new AssertionError("SIWC host ID creation, migration or reuse");
        KeyPairGenerator gen=KeyPairGenerator.getInstance("RSA");gen.initialize(2048);
        KeyPair pair=gen.generateKeyPair();
        RSAPublicKey pub=(RSAPublicKey)pair.getPublic();
        JSONArray keys=new JSONArray().put(new JSONObject().put("kid","test").put("kty","RSA")
            .put("n",enc(pub.getModulus().toByteArray())).put("e",enc(pub.getPublicExponent().toByteArray())));
        long now=System.currentTimeMillis()/1000;
        JSONObject id=new JSONObject().put("iss","https://auth.openai.com").put("aud","client")
            .put("nonce","nonce").put("sub","person").put("iat",now).put("exp",now+90);
        String jwt=signed(pair,id);
        Plan.verify(jwt,"client","nonce",keys);
        reject(()->Plan.verify(jwt,"client","wrong",keys));
        reject(()->Plan.verify(jwt,"wrong","nonce",keys));
        reject(()->Plan.verify(signed(gen.generateKeyPair(),id),"client","nonce",keys));
        reject(()->Plan.verify(signed(pair,id.put("exp",now-1)),"client","nonce",keys));
        String delta="data: {\"type\":\"response.output_text.delta\",\"delta\":\"abc\"}\n\n";
        reject(()->stream(delta));
        reject(()->stream(delta+"data: {\"type\":\"response.failed\"}"));
        if(!stream(delta+delta+"data: {\"type\":\"response.completed\"}").equals("abcabc"))throw new AssertionError();
        System.out.println("Identity verification and stream tests passed");
    }
}
