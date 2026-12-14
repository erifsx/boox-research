#!/bin/bash
# Run from the root of the source checkout.
set -eu
dest=${1:-pdfn-cli.zip}
if [ -e "$dest" ]; then echo "Destination exists" >&2; exit 1; fi
zip -q "$dest" LICENSE PDFN.md docs/DesktopInk.png cli/pdfn.mjs cli/draw.mjs cli/ink.html assets/{passages.mjs,parsers.mjs,PARSERS-LICENSES.txt,documents.mjs,pdfn.mjs,pdf-lib.min.js,fontkit.js,note.ttf,PDFLIB-LICENSE.txt,NOTO-LICENSE.txt,THIRD-PARTY.txt}
