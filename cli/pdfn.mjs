#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises'
import {create,unpack,blank} from '../assets/pdfn.mjs'
const [command,file,destination,...args]=process.argv.slice(2)
const fontBytes=()=>readFile(new URL('../assets/note.ttf',import.meta.url))
const usage='pdfn import source.pdf out.pdfn | original file.pdfn out.pdf | render file.pdfn out.pdf [saved|inline|side] | force file.pdfn out.pdfn [saved|inline|side] | notes file.pdfn | search file.pdfn phrase | add file.pdfn out.pdfn page fraction inline|side author text | edit file.pdfn out.pdfn id text (use - for stdin)'
async function readFileFromStdin(){
 process.stdin.setEncoding('utf8')
 let text=''
 for await(const chunk of process.stdin)text+=chunk
 return text
}
async function run(){
 if(!file||!['import','original','render','force','notes','search','add','edit'].includes(command)||(!destination&&command!=='notes'))throw Error(usage)
 const input=new Uint8Array(await readFile(file))
 const {original,data}=command==='import'?{original:input,data:blank({title:file.split(/[\\/]/).pop()})}:await unpack(input)
 if(command==='notes')return console.log(JSON.stringify(data,null,2))
 if(command==='search'){
   for(const n of data.notes)if((n.text+' '+n.author).toLowerCase().includes(destination.toLowerCase()))console.log(n.page,n.author,n.text)
   return
 }
 let layout=args[0]
 if(command==='add'||command==='edit'){
   if(args.length!==(command==='add'?5:2))throw Error(usage)
   const value=args.pop()
   const text=value==='-'?await readFileFromStdin():value
   if(!text.trim())throw Error('Enter a nonempty note')
   if(command==='add'){
     const [page,at,placement,author]=args
     if(!author.trim()||!at.trim()||!['inline','side'].includes(placement))throw Error(usage)
     data.notes.push({id:crypto.randomUUID(),kind:'text',page:Number(page),at:Number(at),
       placement,author:author.trim(),created:new Date().toISOString(),text,strokes:[]})
   }else{
     const note=data.notes.find(n=>n.id===args[0])
     if(!note||note.strokes.length)throw Error('Expected the ID of a text-only note')
     note.text=text
     note.kind='text'
   }
   layout='saved'
 }
 const result=command==='original'?original:await create(original,data,{fontBytes,layout:command==='import'?'hidden':layout||'saved',editable:command!=='render'})
 await writeFile(destination,result,{flag:'wx'})
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
