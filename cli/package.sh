#!/bin/bash
# Run from the root of the source checkout.
set -eu
dest=${1:-pdfn-cli.zip}
if [ -e "$dest" ]; then echo "Destination exists" >&2; exit 1; fi
zip -q "$dest" LICENSE PDFN.md cli/pdfn.mjs assets/{pdfn.mjs,pdf-lib.min.js,fontkit.js,note.ttf,PDFLIB-LICENSE.txt,NOTO-LICENSE.txt,THIRD-PARTY.txt}
