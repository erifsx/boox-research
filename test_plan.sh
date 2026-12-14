#!/bin/bash
set -eu
sdk=${SDK:-/tmp/sdk}
out=$(mktemp -d)
classpath="${JSON_JAR:-/tmp/json.jar}:$sdk/android-35/android.jar"
java -jar "$sdk/ecj.jar" -1.8 -proc:none -bootclasspath "$classpath:$sdk/android-15/core-lambda-stubs.jar" -d "$out" Plan.java Services.java PlanTest.java
java -cp "$out:$classpath" io.erifsx.folioink.PlanTest
