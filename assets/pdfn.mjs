// PDFN 1. A regular PDF plus two embedded files. Coordinates use the displayed crop box.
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
 const ids=new Set()
 for(const n of data.notes){
   assert(page(n.page)&&unit(n.at)&&typeof n.author==='string'&&typeof n.text==='string'&&typeof n.id==='string'&&!ids.has(n.id))
   assert(n.placement===undefined||['inline','side'].includes(n.placement))
   ids.add(n.id)
   assert(Array.isArray(n.strokes)&&n.strokes.every(s=>Array.isArray(s)&&s.every(([x,y])=>Number.isFinite(x)&&x>=0&&x<=1000&&Number.isFinite(y)&&y>=0&&y<100000)))
 }
 for(const [num,marks] of Object.entries(data.marks)){
   assert(page(+num)&&Array.isArray(marks)&&marks.every(([mode,...pts])=>['Pen','Highlight'].includes(mode)&&pts.every(([x,y])=>unit(x)&&unit(y))))
 }
 return data
}
function embed(doc,source,data){
 const ctx=doc.context, names=[]
 for(const [filename,bytes,mime] of [[sourceName,source,'application/pdf'],[noteName,encoder.encode(JSON.stringify(data)),'application/json']]){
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
 return {original,data:validate(data,inner.getPageCount())}
}
export function inkBottom(n){
 let bottom=0
 for(const stroke of n.strokes)for(const [,y] of stroke)bottom=Math.max(bottom,y)
 return bottom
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
async function draw(out,src,idx,notes,marks,font,placement){
 const original=src.getPage(idx),box=original.getCropBox()
 const {width:w,height:h}=box
 const rotation=(original.getRotation().angle%360+360)%360
 const W=rotation%180?h:w,H=rotation%180?w:h
 const matrix={0:[1,0,0,1,0,0],90:[0,-1,1,0,0,w],180:[-1,0,0,-1,w,h],270:[0,1,-1,0,h,0]}[rotation]
 const hasContents=original.node.Contents()
 const embedded=hasContents&&await out.embedPage(original,{left:box.x,bottom:box.y,right:box.x+w,top:box.y+h})
 const marginWidth=W*.63
 let offset=0,bottom=0
 // Place margin notes at the original split before inserting inline notes at the same anchor.
 const blocks=notes.slice().sort((a,b)=>a.at-b.at||Number(placement(b))-Number(placement(a))).map(n=>{
   const side=placement(n),width=side?marginWidth:W
   const lines=wrap(n.text,font,11,width-32)
   const label=wrap(n.author+'  ·  '+(n.created||'').slice(0,10),font,10,width-32)
   const ink=n.strokes.length?(inkBottom(n)+20)*(width-32)/1000:0
   const height=36+14*label.length+ink+15*lines.length
   const top=side?Math.max(n.at*H+offset,bottom):n.at*H+offset
   if(side)bottom=top+height+8
   else offset+=height
   return {n,top,height,lines,label,ink,width,side}
 })
 const fullH=Math.max(H+offset,bottom)
 const fullW=bottom?W+marginWidth+10:W
 const scale=Math.min(1,14400/fullH,14400/fullW)
 const page=out.addPage([fullW*scale,fullH*scale])
 page.pushOperators(pushGraphicsState(),concatTransformationMatrix(scale,0,0,scale,0,0))
 function slice(a,b,shift){
   if(b<=a)return
   const top=fullH-shift
   page.pushOperators(pushGraphicsState(),rectangle(0,top-b,W,b-a),clip(),endPath())
   if(embedded){
     page.pushOperators(pushGraphicsState(),concatTransformationMatrix(1,0,0,1,0,top-H),concatTransformationMatrix(...matrix))
     page.drawPage(embedded)
     page.pushOperators(popGraphicsState())
   }
   for(const [type,...pts] of marks)stroke(page,pts,0,top,W,H,W*(type==='Pen'?.0025:.018),type==='Highlight')
   page.pushOperators(popGraphicsState())
 }
 let a=0,shift=0
 for(const {n,top,height,lines,label,ink,width,side} of blocks){
   if(!side){slice(a,n.at*H,shift);a=n.at*H;shift+=height}
   const x=side?W+10:0,y=fullH-top
   page.drawRectangle({x,y:y-height,width,height,color:rgb(.94,.97,.95)})
   page.drawLine({start:{x,y},end:{x:x+width,y},color:green,thickness:1})
   let cursor=y-18
   for(const line of label){page.drawText(line,{x:x+16,y:cursor,font,size:10,color:green});cursor-=14}
   for(const path of n.strokes)stroke(page,path,x+16,cursor,(width-32)/1000,(width-32)/1000,width*.003)
   cursor-=ink+6
   for(const line of lines){page.drawText(line,{x:x+16,y:cursor,font,size:11});cursor-=15}
 }
 slice(a,H,shift)
 page.pushOperators(popGraphicsState())
}
export async function create(original,data,{layout='hidden',editable=true,fontBytes}={}){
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
   const marks=data.marks[i+1]||[]
   if(layout==='hidden'||(!notes.length&&!marks.length))plain.push(i)
   return {notes,marks}
 })
 const pages=await out.copyPages(src,plain)
 let next=0
 for(const [idx,{notes,marks}] of entries.entries()){
   if(idx===plain[next])out.addPage(pages[next++])
   else await draw(out,src,idx,notes,marks,font,n=>(layout==='saved'?(n.placement||data.layout):layout)==='side')
 }
 if(editable)embed(out,original,{...data,preview:layout})
 out.setProducer('Folio Ink · PDFN 1')
 return out.save()
}
