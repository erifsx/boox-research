#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises'
import {attach,anchor} from '../assets/passages.mjs'
import {convert} from '../assets/documents.mjs'
import {create,unpack} from '../assets/pdfn.mjs'
const [command,file,destination,...args]=process.argv.slice(2)
const fontBytes=()=>readFile(new URL('../assets/note.ttf',import.meta.url))
const usage='pdfn import source out.pdfn | original file.pdfn native-output | render file.pdfn out.pdf [saved|inline|side] | force file.pdfn out.pdfn [saved|inline|side] | notes file.pdfn | search file.pdfn phrase | add file.pdfn out.pdfn page fraction|@highlight-id inline|side author text | ink file.pdfn out.pdfn page fraction|@highlight-id inline|side author strokes.json|--draw | edit file.pdfn out.pdfn id text (use - for stdin)'
async function readFileFromStdin(){
 process.stdin.setEncoding('utf8')
 let text=''
 for await(const chunk of process.stdin)text+=chunk
 return text
}
async function run(){
 if(!file||!['import','original','render','force','notes','search','add','ink','edit'].includes(command)||(!destination&&command!=='notes'))throw Error(usage)
 const input=new Uint8Array(await readFile(file))
 const {original,data,source}=command==='import'?await convert(input,file,fontBytes):await unpack(input)
 if(command==='notes')return console.log(JSON.stringify(data,null,2))
 if(command==='search'){
   for(const n of data.notes)if((n.text+' '+n.author).toLowerCase().includes(destination.toLowerCase()))console.log(n.page,n.author,n.text)
   return
 }
 let layout=args[0]
 if(['add','ink','edit'].includes(command)){
   if(args.length!==(command==='edit'?2:5))throw Error(usage)
   const value=args.pop()
   const interactive=command==='ink'&&value==='--draw'
   const text=interactive?await (await import('./draw.mjs')).draw():
      value==='-'?await readFileFromStdin():command==='ink'?await readFile(value,'utf8'):value
   if(!text.trim())throw Error('Enter a nonempty note')
   if(command!=='edit'){
     const [page,at,placement,author]=args
     if(!author.trim()||!at.trim()||!['inline','side'].includes(placement))throw Error(usage)
     const payload=command==='ink'?JSON.parse(text):{text,strokes:[]}
     const strokes=Array.isArray(payload)?payload:payload.strokes
     if(command==='ink'&&(!Array.isArray(strokes)||!strokes.some(s=>s.length)))throw Error('Provide nonempty pen strokes')
     let target={page:Number(page),at:Number(at)}
     if(at.startsWith('@')){
       const h=data.highlights?.find(item=>item.id===at.slice(1))
       if(!h||anchor(h).page!==Number(page))throw Error('Expected a highlight ending on the given page')
       target=anchor(h)
       const column=data.notes.find(n=>n.highlightId===h.id&&n.column)?.column
       if(column&&column.end>target.at)target.column=column
     }
     data.notes.push({id:crypto.randomUUID(),...(command==='ink'?{}:{kind:'text'}),...target,
       placement,author:author.trim(),created:new Date().toISOString(),text:payload.text||'',strokes})
   }else{
     const note=data.notes.find(n=>n.id===args[0])
     if(!note||note.strokes.length)throw Error('Expected the ID of a text-only note')
     note.text=text
     note.kind='text'
   }
   for(const note of data.notes)attach(data,note)
   layout='saved'
 }
 const result=command==='original'?(source||original):await create(original,data,{source,fontBytes,layout:command==='import'?'hidden':layout||'saved',editable:command!=='render'})
 await writeFile(destination,result,{flag:'wx'})
 if(command==='ink')console.log('Saved',destination)
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
