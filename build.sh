#!/bin/bash
set -eu
sdk=${SDK:-/tmp/sdk}
bt=$sdk/android-15
platform=$sdk/android-35/android.jar
out=$(mktemp -d)
mkdir "$out/classes"
libs=${LIBS:-/tmp/folio-network}
bash tools/network.sh
bash tools/ocr.sh "$out"
classpath=$(printf ':%s' "$libs"/*.jar)
java -jar "$sdk/ecj.jar" -1.8 -proc:none -bootclasspath "$platform:$bt/core-lambda-stubs.jar" -classpath "$out/classes.jar:${classpath#:}" -d "$out/classes" Main.java OfflineInk.java Plan.java Services.java Remote.java Frontlight.java
"$bt/d8" --min-api 30 --lib "$platform" --output "$out" "$out"/classes/io/erifsx/folioink/*.class "$libs"/*.jar "$out/classes.jar"
"$bt/aapt" package -f -M AndroidManifest.xml -I "$platform" -A assets -S res -F "$out/base.apk"
(cd "$out" && zip -qr base.apk classes*.dex lib)
"$bt/zipalign" -f 4 "$out/base.apk" "$out/aligned.apk"
key=${KEYSTORE:-$out/folio-test.p12}
export KEY_PASS=${KEY_PASS:-$(openssl rand -hex 20)}
if [ ! -e "$key" ]; then
 keytool -genkeypair -keystore "$key" -alias folio -keyalg RSA -keysize 3072 -validity 10000 -storepass:env KEY_PASS -dname "CN=Folio Ink"
fi
"$bt/apksigner" sign --ks "$key" --ks-pass env:KEY_PASS --out FolioInk.apk "$out/aligned.apk"
"$bt/apksigner" verify --verbose FolioInk.apk
