#!/bin/bash
set -eu
root=${LIBS:-/tmp/folio-network}
mkdir -p "$root"
while read -r sha path; do
  dest="$root/${path##*/}.jar"
  if [ ! -f "$dest" ]; then
    curl -fsSL --retry 3 "https://repo.maven.apache.org/maven2/$path.jar" -o "$dest.tmp"
    echo "$sha  $dest.tmp"|sha256sum -c -
    mv "$dest.tmp" "$dest"
  fi
  echo "$sha  $dest"|sha256sum -c -
done <network.lock
