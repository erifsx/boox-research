#!/bin/bash
set -eu
cd "$(dirname "$0")"
npm ci --ignore-scripts
node_modules/.bin/esbuild parsers.js --bundle --format=esm --platform=browser --minify --outfile=../assets/parsers.mjs
node - <<'JS' >../assets/PARSERS-LICENSES.txt
const fs=require('fs')
for(const dir of Object.keys(require('./package-lock.json').packages)){
 if(!dir||dir.includes('esbuild')||!fs.existsSync(dir))continue
 const license=fs.readdirSync(dir).find(s=>/^licen[cs]e(\.|$)/i.test(s))
 if(!license)throw Error(dir)
 console.log(dir,fs.readFileSync(dir+'/'+license,'utf8'))
}
JS
