// Shared, offline text extraction. Never load document markup in the WebView.
import {unzipSync,parseDocument,read,find,initMobiFile,initKf8File} from './parsers.mjs'
import {blank,unpack} from './pdfn.mjs'
const decode=(b,charset='utf-8')=>new TextDecoder(charset).decode(b)
function markup(html,word=false,article=false){
 const parts=[],skip=new Set(['head','script','style','noscript','svg','nav','iframe','template','footer','del','object'])
 const blocks=new Set(['p','div','article','h1','h2','h3','h4','h5','h6','section','li','blockquote','br','tr','pre'])
 const tree=parseDocument(html,{xmlMode:word})
 let root=tree
 if(article){
   // Prefer the article body when the site supplies a semantic container.
   const pending=[tree],articles=[]
   let main
   while(pending.length){
     const item=pending.pop()
     if(item.name==='article')articles.push(item)
     if(item.name==='main')main=item
     if(item.children)for(const child of item.children)pending.push(child)
   }
   root=articles.length===1?articles[0]:main||tree
 }
 const stack=[root]
 while(stack.length){
   const node=stack.pop()
   if(typeof node==='string'){parts.push(node);continue}
   if(node.type==='text'){if(!word||node.parent.name==='w:t')parts.push(node.data.replace(/\s+/g,' '));continue}
   const tag=node.name?.split(':').pop()
   if(skip.has(tag))continue
   if(blocks.has(tag)){parts.push('\n');stack.push('\n')}
   if(['td','tc','tab'].includes(tag))parts.push(' ')
   if(node.children)for(let i=node.children.length-1;i>=0;i--)stack.push(node.children[i])
 }
 return parts.join('')
}
function archive(bytes,word){
 let total=0,count=0
 const files=unzipSync(bytes,{filter:f=>{
   if(++count>15000)throw Error('Archive has too many entries')
   if(word?f.name!=='word/document.xml':!/\.(?:opf|x?html?|xml)$/i.test(f.name))return false
   total+=f.originalSize
   if(total>48e6)throw Error('Expanded document exceeds 48 MB')
   return true
 }})
 function load(path){
   if(!files[path])throw Error('Missing document section '+path)
   return decode(files[path])
 }
 if(word)return markup(load('word/document.xml'),true)
 function tags(xml,name){
   const pending=[parseDocument(xml,{xmlMode:true})],result=[]
   while(pending.length){
     const node=pending.pop()
     if(node.name?.split(':').pop()===name)result.push(node.attribs)
     if(node.children)for(let i=node.children.length-1;i>=0;i--)pending.push(node.children[i])
   }
   return result
 }
 const path=tags(load('META-INF/container.xml'),'rootfile')[0]?.['full-path']
 const opf=load(path)
 const items=new Map(tags(opf,'item').map(i=>[i.id,i.href]))
 let length=0
 return tags(opf,'itemref').map(({idref})=>{
   const url=new URL(items.get(idref),'https://local/'+path)
   const chapter=load(decodeURIComponent(url.pathname.slice(1)))
   if((length+=chapter.length)>48e6)throw Error('Book too long')
   return markup(chapter)
 }).join('\n\n')
}
// Word 97–2003 compound documents. Map logical character ranges through the CLX piece table.
function binaryWord(bytes){
 const ole=read(bytes,{type:'array'})
 const stream=name=>{
   const f=find(ole,'/'+name)
   if(!f)throw Error('Missing Word '+name+' stream')
   return new Uint8Array(f.content)
 }
 const doc=stream('WordDocument'),fib=new DataView(doc.buffer)
 if(fib.getUint16(10,true)&0x100)throw Error('Encrypted Word file')
 const table=stream(fib.getUint16(10,true)&512?'1Table':'0Table')
 const view=new DataView(table.buffer)
 let at=fib.getUint32(418,true)
 while(table[at]===1)at+=3+view.getUint16(at+1,true)
 if(table[at++]!==2)throw Error('Unsupported Word piece table')
 const count=(view.getUint32(at,true)-4)/12
 if(!Number.isInteger(count)||count<1||count>200000)throw Error('Invalid Word pieces')
 at+=4
 const end=fib.getUint32(76,true)
 const chunks=[]
 let total=0
 for(let i=0;i<count;i++){
   const start=view.getUint32(at+4*i,true)
   if(start>=end)break
   const n=Math.min(end,view.getUint32(at+4*i+4,true))-start
   const fc=view.getUint32(at+4*(count+1)+i*8+2,true)
   const ansi=fc&0x40000000,pos=(fc&0x3fffffff)/(ansi?2:1)
   if(n<0||pos+n*(ansi?1:2)>doc.length||(total+=n)>8e6)throw Error('Invalid Word character range')
   chunks.push(decode(doc.subarray(pos,pos+n*(ansi?1:2)),ansi?'windows-1252':'utf-16le'))
 }
 return chunks.join('').replace(/\x13[^\x14\x15]*[\x14\x15]/g,'').replace(/[\r\x07\x0b]/g,'\n')
}
function rtf(bytes){
 const s=decode(bytes,'windows-1252'),stack=[],out=[]
 let state={hide:false,uc:1},skip=0
 const controls=/\\(?:([a-z]+)(-?\d+)? ?|'([a-f\d]{2})|(.))/iy
 for(let i=0;i<s.length;){
   const c=s[i++]
   if(c==='{'){if(stack.length>500)throw Error('Too many RTF groups');stack.push(state);state={...state};continue}
   if(c==='}'){state=stack.pop()||state;continue}
   if(c==='\r'||c==='\n')continue
   if(c!=='\\'){if(skip)skip--;else if(!state.hide)out.push(c);continue}
   controls.lastIndex=i-1
   const m=controls.exec(s)
   if(!m)continue
   i=controls.lastIndex
   const [,key,val,hex,symbol]=m
   if(symbol==='*'||/^(fonttbl|colortbl|stylesheet|info|pict|object|header|footer|fldinst|listtable|filetbl|generator)$/.test(key))state.hide=true
   if(key==='bin'){i+=Math.max(0,Number(val)||0);continue}
   if(state.hide)continue
   if(skip){skip--;continue}
   if(key==='uc')state.uc=Math.max(0,Number(val))
   else if(key==='u'){out.push(String.fromCharCode(Number(val)));skip=state.uc}
   else if(hex)out.push(decode(Uint8Array.of(parseInt(hex,16)),'windows-1252'))
   else if(symbol)out.push(symbol==='~'?' ':symbol)
   else if(['par','line','page','row'].includes(key))out.push('\n')
   else if(['tab','cell'].includes(key))out.push(' ')
   else if(['emdash','endash','bullet','lquote','rquote','ldblquote','rdblquote'].includes(key))out.push(({emdash:'—',endash:'–',bullet:'•',lquote:'‘',rquote:'’',ldblquote:'“',rdblquote:'”'})[key])
 }
 return out.join('')
}
async function mobi(bytes){
 const header=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
 const offset=header.getUint32(78)
 if(header.getUint16(offset+12))throw Error('Encrypted MOBI books are unsupported')
 if(header.getUint32(offset+4)>48e6)throw Error('Book too long')
 const init=header.getUint32(offset+36)===8?initKf8File:initMobiFile
 const book=await init(bytes)
 try{return book.getSpine().map(c=>markup(book.loadChapter(c.id)?.html||'')).join('\n')}
 finally{book.destroy()}
}
export async function convert(bytes,filename,fontBytes,style={},mapOnly=false){
 if(bytes.length>100e6)throw Error('Document exceeds 100 MB')
 const title=filename.split(/[\\/]/).pop(),ext=title.split('.').pop().toLowerCase()
 if(ext==='pdfn')return unpack(bytes)
 const data=blank({title})
 if(ext==='pdf')return {original:bytes,data}
 let text
 if(['epub','docx'].includes(ext))text=archive(bytes,ext==='docx')
 else if(ext==='mobi')text=await mobi(bytes)
 else if(ext==='rtf'||(ext==='doc'&&decode(bytes.slice(0,5))==='{\\rtf'))text=rtf(bytes)
 else if(ext==='doc'&&bytes[0]===208)text=binaryWord(bytes)
 else if(ext==='doc'&&!/^\s*</.test(decode(bytes.slice(0,200))))throw Error('Expected Word 97–2003 DOC, RTF or HTML')
 else if(['html','htm','doc'].includes(ext))text=markup(decode(bytes),false,true)
 else throw Error('Choose PDF, PDFN, EPUB, MOBI, HTML, RTF, DOC or DOCX.')
 text=text.replace(/[\x00-\x09\x0b-\x1f]/g,'').trim()
 if(!text||text.length>8e6)throw Error('No readable text or document too long')
 const {face,pt,leading,margin}=appearance(style)
 const lib=await import('./pdf-lib.min.js'),kit=await import('./fontkit.js')
 const doc=await (lib.default||globalThis.PDFLib).PDFDocument.create()
 doc.registerFontkit(kit.default||globalThis.fontkit)
 const font=await doc.embedFont(await fontBytes(face),{subset:true})
 const widths=new Map()
 const measure=w=>{
   if(!widths.has(w)){
     if(widths.size>30000)widths.clear()
     widths.set(w,font.widthOfTextAtSize(w,pt))
   }
   return widths.get(w)
 }
 let page,y,offset=0
 const lines=[],available=598-2*margin
 function line(s){
   if(!lines.length||y<52){
     lines.push([]);y=772-pt
     if(!mapOnly){
       page=doc.addPage([600,820])
       page.drawText(String(lines.length),{x:294,y:24,size:10,font})
     }
   }
   lines.at(-1).push({s,y,start:offset})
   offset+=s.replace(/\s/g,'').length
   if(page)page.drawText(s,{x:margin,y,size:pt,font})
   y-=pt*leading
 }
 function words(page){
   const result=[]
   for(const {s,y,start} of lines[page-1]||[]){
     let pos=start,x=margin
     for(const text of s.split(' ')){
       const right=x+measure(text)
       result.push({text,page,start:pos,end:pos+text.length,left:x/600,right:Math.min(1,right/600),
         top:(820-y-pt*.89)/820,bottom:(820-y+pt*.24)/820})
       x=right+measure(' ');pos+=text.length
     }
   }
   return result
 }
 for(const para of text.split(/\n+/)){
   if(!para.trim())continue
   let buf='',width=0
   for(const w of para.trim().split(/\s+/)){
     const size=w.length>120?Infinity:measure(w)
     if(buf&&width+measure(' ')+size>available){line(buf);buf='';width=0}
     if(size>available){
       for(const c of w){
         if(width+measure(c)>available){line(buf);buf='';width=0}
         buf+=c;width+=measure(c)
       }
     }else{width+=size+(buf?measure(' '):0);buf+=(buf?' ':'')+w}
   }
   if(buf)line(buf)
   y-=8
 }
 data.source={name:title,format:ext}
 return {original:mapOnly?null:await doc.save(),data,source:bytes,lines,words}
}
export function appearance(style={}){
 return {
   face:['note','serif','mono'].includes(style?.face)?style.face:'note',
   pt:Number.isInteger(style?.pt)&&style.pt>=11&&style.pt<=26?style.pt:14,
   leading:[1.35,22/14,1.85].includes(style?.leading)?style.leading:22/14,
   margin:[30,48,72].includes(style?.margin)?style.margin:48
 }
}
