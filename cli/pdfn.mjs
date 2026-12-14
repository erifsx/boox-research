#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises'
import {create,unpack,blank} from '../assets/pdfn.mjs'
const [command,file,destination,layout]=process.argv.slice(2)
const fontBytes=()=>readFile(new URL('../assets/note.ttf',import.meta.url))
const usage='pdfn import source.pdf out.pdfn | original file.pdfn out.pdf | render file.pdfn out.pdf [saved|inline|side] | force file.pdfn out.pdfn [saved|inline|side] | notes file.pdfn | search file.pdfn phrase'
async function run(){
 if(!file||!['import','original','render','force','notes','search'].includes(command)||(!destination&&command!=='notes'))throw Error(usage)
 const input=new Uint8Array(await readFile(file))
 const {original,data}=command==='import'?{original:input,data:blank({title:file.split(/[\\/]/).pop()})}:await unpack(input)
 if(command==='notes')return console.log(JSON.stringify(data,null,2))
 if(command==='search'){
   for(const n of data.notes)if((n.text+' '+n.author).toLowerCase().includes(destination.toLowerCase()))console.log(n.page,n.author,n.text)
   return
 }
 const result=command==='original'?original:await create(original,data,{fontBytes,layout:command==='import'?'hidden':layout||'saved',editable:command!=='render'})
 await writeFile(destination,result,{flag:'wx'})
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
