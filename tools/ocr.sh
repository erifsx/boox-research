#!/bin/bash
set -eu
dest=$1
aar=${OCR_AAR:-/tmp/folio-ort-1.22.0.aar}
if [ ! -f "$aar" ]; then
  curl -fsSL --retry 3 https://repo.maven.apache.org/maven2/com/microsoft/onnxruntime/onnxruntime-android/1.22.0/onnxruntime-android-1.22.0.aar -o "$aar"
fi
echo "04a4617a9c797cf49225595e45b5546081cb34c86ac817581141577d3b7dbfe2  $aar" | sha256sum -c -
echo '4e16deb22c4da6468bdca539b2cd3c8687825538b67109177c47d359ab994cd7  assets/ocr/rec.onnx
e025a66d31f327ba0c232e03f407ae8d105e1e709e7ccb3f408aa778c24e70d6  assets/ocr/dict.txt' | sha256sum -c -
unzip -q "$aar" classes.jar 'jni/*/*.so' -d "$dest"
mv "$dest/jni" "$dest/lib"
