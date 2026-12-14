import {palette,noteBands} from './passages.mjs'
// PDFN 1. A regular PDF plus two required attachments and an optional native source. Coordinates use the displayed crop box.
const module=await import('./pdf-lib.min.js')
const lib=module.default||globalThis.PDFLib
const {PDFDocument,PDFName,PDFString,rgb,pushGraphicsState,popGraphicsState,rectangle,clip,endPath,concatTransformationMatrix}=lib
const name=s=>PDFName.of(s)
const sourceName='original.pdf', noteName='pdfn.json'
const encoder=new TextEncoder()
export const blank=paper=>({format:'PDFN',version:1,paper,notes:[],marks:{},layout:'inline'})
export function validate(data,count){
 const assert=b=>{if(!b)throw Error('Invalid PDFN note data')}
 assert(data?.format==='PDFN'&&data.version===1&&Array.isArray(data.notes)&&data.notes.length<=10000)
 const page=n=>Number.isInteger(n)&&n>0&&n<=count
 const unit=v=>Number.isFinite(v)&&v>=0&&v<=1
 const highlights=new Map()
 assert(Array.isArray(data.highlights??[])&&Array.isArray(data.bookmarks??[])&&(data.bookmarks??[]).every(page))
 const offset=v=>Number.isInteger(v)&&v>=0&&v<=8000000
 if(data.bookmarkOffsets!==undefined)assert(Array.isArray(data.bookmarkOffsets)&&data.bookmarkOffsets.every(offset))
 for(const h of data.highlights||[]){
   assert(typeof h.id==='string'&&h.id&&!highlights.has(h.id)&&typeof h.color==='string'&&Object.hasOwn(palette,h.color))
   assert(Array.isArray(h.boxes)&&h.boxes.length&&h.boxes.every(([p,x,y,r,b])=>page(p)&&[x,y,r,b].every(unit)&&x<=r&&y<=b))
   assert(h.quote===undefined||typeof h.quote==='string')
   if(h.offsets!==undefined)assert(Array.isArray(h.offsets)&&h.offsets.length===2&&h.offsets.every(offset))
   highlights.set(h.id,h)
 }
 const ids=new Set()
 for(const n of data.notes){
   assert(page(n.page)&&unit(n.at)&&typeof n.author==='string'&&typeof n.text==='string'&&typeof n.id==='string'&&!ids.has(n.id))
   assert(n.placement===undefined||['inline','side'].includes(n.placement))
   if(n.column!==undefined){
     const c=n.column
     assert(c&&unit(c.x)&&c.x>=.45&&c.x<=.55&&typeof c.right==='boolean'&&unit(c.end)&&c.end>n.at)
   }
   assert(n.marginInk===undefined||(typeof n.marginInk==='string'&&Object.hasOwn(marginSizes,n.marginInk)))
   if(n.highlightId!==undefined)assert(highlights.get(n.highlightId)?.boxes.at(-1)[0]===n.page)
   ids.add(n.id)
   assert(Array.isArray(n.strokes)&&n.strokes.every(s=>Array.isArray(s)&&s.every(([x,y])=>Number.isFinite(x)&&x>=0&&x<=1000&&Number.isFinite(y)&&y>=0&&y<100000)))
 }
 for(const [num,marks] of Object.entries(data.marks)){
   assert(page(+num)&&Array.isArray(marks)&&marks.every(([mode,...pts])=>['Pen','Highlight'].includes(mode)&&pts.every(([x,y])=>unit(x)&&unit(y))))
 }
 return data
}
function embed(doc,source,data,native){
 const ctx=doc.context, names=[]
 for(const [filename,bytes,mime] of [[sourceName,source,'application/pdf'],[noteName,encoder.encode(JSON.stringify(data)),'application/json'],...(native?[['source.bin',native,'application/octet-stream']]:[])]){
   const stream=ctx.register(ctx.stream(bytes,{Type:'EmbeddedFile',Subtype:name(mime),Params:{Size:bytes.length}}))
   const spec=ctx.register(ctx.obj({Type:'Filespec',F:PDFString.of(filename),UF:PDFString.of(filename),EF:{F:stream}}))
   names.push(PDFString.of(filename),spec)
 }
 doc.catalog.set(name('Names'),ctx.obj({EmbeddedFiles:{Names:names}}))
}
export async function unpack(bytes){
 const doc=await PDFDocument.load(bytes,{updateMetadata:false})
 const files=doc.catalog.lookup(name('Names'))?.lookup(name('EmbeddedFiles'))?.lookup(name('Names'))
 if(!files)throw Error('PDFN attachments missing')
 const read=filename=>{
   for(let i=0;i<files.size();i+=2)if(files.lookup(i).decodeText()===filename){
     const stream=files.lookup(i+1).lookup(name('EF')).lookup(name('F'))
     return lib.decodePDFRawStream(stream).decode()
   }
   throw Error('Missing '+filename)
 }
 const original=read(sourceName)
 const data=JSON.parse(new TextDecoder().decode(read(noteName)))
 const inner=await PDFDocument.load(original,{updateMetadata:false})
 const result={original,data:validate(data,inner.getPageCount())}
 if(data.source){
   if(!['epub','mobi','html','htm','doc','docx','rtf'].includes(data.source.format))throw Error('Invalid document format')
   result.source=read('source.bin')
 }
 return result
}
export function inkBottom(n){
 let bottom=0
 for(const stroke of n.strokes)for(const [,y] of stroke)bottom=Math.max(bottom,y)
 return bottom
}
// Work on display copies only. Never split a pen-down path or use transcript offsets.
export const marginSizes={small:1.3,medium:1.75,large:2.3,original:1}
export function marginInk(n){
 const scale=marginSizes[n.marginInk||'medium']
 if(scale===1)return n
 const boxes=[]
 for(const pts of n.strokes){
   if(!pts.length)continue
   let l=Infinity,r=0,t=Infinity,b=0
   for(const [x,y] of pts){
     l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
   }
   boxes.push({pts,l,r,t,b,mid:(t+b)/2})
 }
 if(!boxes.length)return {strokes:[]}
 // Estimate letter height from substantial strokes, excluding dots and crossbars.
 const heights=boxes.map(s=>s.b-s.t).filter(h=>h>=6).sort((a,b)=>a-b)
 const em=Math.max(12,Math.min(100,heights[Math.floor(heights.length*.6)]||32))
 const rows=[]
 for(const s of boxes.sort((a,b)=>a.mid-b.mid)){
   let row=rows.at(-1)
   if(!row||s.mid-row.mid>em*.85){
     row={mid:s.mid,parts:[]}
     rows.push(row)
   }
   row.parts.push(s)
   row.mid+=(s.mid-row.mid)/row.parts.length
 }
 const strokes=[]
 let top=20
 for(const row of rows){
   const words=[]
   for(const s of row.parts.sort((a,b)=>a.l-b.l)){
     let w=words.at(-1)
     if(!w||s.l-w.r>em*.43){
       w={l:s.l,r:s.r,t:s.t,b:s.b,parts:[]}
       words.push(w)
     }
     w.r=Math.max(w.r,s.r);w.t=Math.min(w.t,s.t);w.b=Math.max(w.b,s.b)
     w.parts.push(s)
   }
   let x=20,line=[]
   function flush(){
     if(!line.length)return
     let t=Infinity,b=0
     for(const w of line){t=Math.min(t,w.t);b=Math.max(b,w.b)}
     for(const w of line)for(const s of w.parts){
       strokes.push(s.pts.map(([u,v])=>[w.x+(u-w.l)*w.k,top+(v-t)*w.k]))
     }
     top+=(b-t)*line[0].k+Math.max(16,em*scale*.36)
     x=20;line=[]
   }
   for(const w of words){
     const width=w.r-w.l
     if(x+width*scale>980)flush()
     // An unusually long word gets a line to itself at its own uniform scale.
     w.k=Math.min(scale,960/Math.max(1,width))
     w.x=x;line.push(w)
     x+=width*w.k+em*scale*.6
   }
   flush()
 }
 return {strokes}
}
function wrap(text,font,size,width){
 const lines=[]
 if(!text)return lines
 for(const paragraph of text.split('\n')){
   let line=''
   for(const word of paragraph.split(/\s+/)){
     if(line&&font.widthOfTextAtSize(line+' '+word,size)>width){lines.push(line);line=''}
     if(font.widthOfTextAtSize(word,size)>width){
       for(const char of word){
         if(font.widthOfTextAtSize(line+char,size)>width){lines.push(line);line=''}
         line+=char
       }
     }else line+=(line?' ':'')+word
   }
   lines.push(line)
 }
 return lines
}
const green=rgb(.07,.32,.27),blue=rgb(.09,.24,.46)
function stroke(page,pts,x,y,sx,sy,width,highlight=false){
 if(!pts.length)return
 const path=pts.map(([a,b],i)=>(i?'L':'M')+(a*sx).toFixed(2)+' '+(b*sy).toFixed(2)).join(' ')
 page.drawSvgPath(path+(pts.length===1?' l 0.2 0':''),{x,y,borderColor:highlight?rgb(.98,.68,.06):blue,borderWidth:width,borderOpacity:highlight?.44:1,borderLineCap:1})
}
async function draw(out,src,idx,notes,marks,highlights,font,placement){
 const original=src.getPage(idx),box=original.getCropBox()
 const {width:w,height:h}=box
 const rotation=(original.getRotation().angle%360+360)%360
 const W=rotation%180?h:w,H=rotation%180?w:h
 const matrix={0:[1,0,0,1,0,0],90:[0,-1,1,0,0,w],180:[-1,0,0,-1,w,h],270:[0,1,-1,0,h,0]}[rotation]
 const hasContents=original.node.Contents()
 const embedded=hasContents&&await out.embedPage(original,{left:box.x,bottom:box.y,right:box.x+w,top:box.y+h})
 const marginWidth=W*.63
 let offset=0,bottom=0
 const blocks=[],pieces=[]
 function add(n,x,width,top){
   const lines=wrap(n.text,font,11,width-32)
   const label=wrap(n.author+'  ·  '+(n.created||'').slice(0,10),font,10,width-32)
   const display=placement(n)?marginInk(n):n
   const ink=display.strokes.length?(inkBottom(display)+20)*(width-32)/1000:0
   const height=36+14*label.length+ink+15*lines.length
   blocks.push({n:display,top,height,lines,label,ink,width,x})
   return height
 }
 for(const {from,to,lanes} of noteBands(notes.filter(n=>!placement(n)))){
   let next=offset
   for(const {left,right,notes:list} of lanes){
     const x=left*W,width=(right-left)*W
     let a=from*H,shift=offset
     for(const n of list){
       pieces.push({a,b:n.at*H,shift,x,width})
       a=n.at*H
       shift+=add(n,x,width,a+shift)
     }
     pieces.push({a,b:to*H,shift,x,width})
     next=Math.max(next,shift)
   }
   offset=next
 }
 for(const n of notes.filter(placement)){
   const y=n.at*H,x=n.column?.right?W:0
   const part=pieces.find(p=>p.a<=y&&y<=p.b&&p.x<=x&&x<=p.x+p.width)
   const top=Math.max(y+(part?.shift||0),bottom)
   bottom=top+add(n,W+10,marginWidth,top)+8
 }
 const fullH=Math.max(H+offset,bottom)
 const fullW=bottom?W+marginWidth+10:W
 const scale=Math.min(1,14400/fullH,14400/fullW)
 const page=out.addPage([fullW*scale,fullH*scale])
 page.pushOperators(pushGraphicsState(),concatTransformationMatrix(scale,0,0,scale,0,0))
 function slice({a,b,shift,x,width}){
   if(b<=a)return
   const top=fullH-shift
   page.pushOperators(pushGraphicsState(),rectangle(x,top-b,width,b-a),clip(),endPath())
   if(embedded){
     page.pushOperators(pushGraphicsState(),concatTransformationMatrix(1,0,0,1,0,top-H),concatTransformationMatrix(...matrix))
     page.drawPage(embedded)
     page.pushOperators(popGraphicsState())
   }
   for(const h of highlights){
     const color=rgb(...palette[h.color].slice(1).match(/../g).map(v=>parseInt(v,16)/255))
     for(const [p,x,y,r,b] of h.boxes)if(p===idx+1)
       page.drawRectangle({x:x*W,y:top-b*H,width:(r-x)*W,height:(b-y)*H,color,opacity:.42})
   }
   for(const [type,...pts] of marks)stroke(page,pts,0,top,W,H,W*(type==='Pen'?.0025:.018),type==='Highlight')
   page.pushOperators(popGraphicsState())
 }
 for(const piece of pieces)slice(piece)
 for(const {n,top,height,lines,label,ink,width,x} of blocks){
   const y=fullH-top
   page.drawRectangle({x,y:y-height,width,height,color:rgb(.94,.97,.95)})
   page.drawLine({start:{x,y},end:{x:x+width,y},color:green,thickness:1})
   let cursor=y-18
   for(const line of label){page.drawText(line,{x:x+16,y:cursor,font,size:10,color:green});cursor-=14}
   for(const path of n.strokes)stroke(page,path,x+16,cursor,(width-32)/1000,(width-32)/1000,width*.003)
   cursor-=ink+6
   for(const line of lines){page.drawText(line,{x:x+16,y:cursor,font,size:11});cursor-=15}
 }
 page.pushOperators(popGraphicsState())
}
export async function create(original,data,{layout='hidden',editable=true,fontBytes,source}={}){
 if(!['saved','hidden','inline','side'].includes(layout))throw Error('Expected saved, inline, side or hidden')
 const src=await PDFDocument.load(original,{updateMetadata:false})
 validate(data,src.getPageCount())
 const out=await PDFDocument.create()
 let font
 if(layout!=='hidden'&&data.notes.length){
   const kit=await import('./fontkit.js')
   out.registerFontkit(kit.default||globalThis.fontkit)
   font=await out.embedFont(await fontBytes(),{subset:true})
 }
 const plain=[]
 const entries=src.getPageIndices().map(i=>{
   const notes=data.notes.filter(n=>n.page===i+1).sort((a,b)=>a.at-b.at)
   const highlights=(data.highlights||[]).filter(h=>h.boxes.some(box=>box[0]===i+1))
   const marks=data.marks[i+1]||[]
   if(layout==='hidden'||(!notes.length&&!marks.length&&!highlights.length))plain.push(i)
   return {notes,marks,highlights}
 })
 const pages=await out.copyPages(src,plain)
 let next=0
 for(const [idx,{notes,marks,highlights}] of entries.entries()){
   if(idx===plain[next])out.addPage(pages[next++])
   else await draw(out,src,idx,notes,marks,highlights,font,n=>(layout==='saved'?(n.placement||data.layout):layout)==='side')
 }
 if(editable&&data.source&&!source)throw Error('Native source missing')
 if(editable)embed(out,original,{...data,preview:layout},source)
 out.setProducer('Folio Ink · PDFN 1')
 return out.save()
}
