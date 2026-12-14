#!/bin/bash
set -eu
sdk=${SDK:-/tmp/sdk}
libs=${LIBS:-/tmp/folio-network}
out=$(mktemp -d)
cp="${JSON_JAR:-/tmp/json.jar}$(printf ':%s' "$libs"/*.jar)"
java -jar "$sdk/ecj.jar" -1.8 -proc:none -cp "$cp" -d "$out" Remote.java Services.java ServicesTest.java
java -cp "$out:$cp" io.erifsx.folioink.ServicesTest "$@"
