#!/bin/bash
# Pass a directory with sample.{doc,docx,html,epub,mobi,rtf} fixtures.
set -eu
work=$(mktemp -d)
cli=${CLI:-cli/pdfn.mjs}
echo '{"text":"handwritten example","strokes":[[[12,20],[30,24],[40,2]],[[80,30],[90,13]]]}' > "$work/strokes.json"
for ext in html doc docx rtf mobi epub; do
  src="$1/sample.$ext"
  dst="$work/$ext"
  node "$cli" import "$src" "$dst.pdfn"
  node "$cli" add "$dst.pdfn" "$dst-typed.pdfn" 1 0.3 inline Sam "typed example"
  node "$cli" ink "$dst-typed.pdfn" "$dst-ink.pdfn" 1 0.3 side Alex "$work/strokes.json"
  node "$cli" original "$dst-ink.pdfn" "$dst-copy.$ext"
  cmp "$src" "$dst-copy.$ext"
  node "$cli" render "$dst-ink.pdfn" "$dst.pdf"
  pdftotext -raw "$dst.pdf" "$dst.txt"
  grep -q 'typed example' "$dst.txt"
  grep -q 'handwritten example' "$dst.txt"
  echo "$ext text, ink, render and native recovery passed"
done
