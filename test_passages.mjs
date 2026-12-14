import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {convert} from './assets/documents.mjs'
import {columnAt,noteBands,anchor,remap,selection,attach,palette} from './assets/passages.mjs'
import {validate,create,unpack} from './assets/pdfn.mjs'
const font=face=>readFile('assets/'+(face||'note')+'.ttf')
const sample=Buffer.from('<p>'+Array.from({length:1500},(_,i)=>'word'+i).join(' ')+'</p>')
const original=await convert(sample,'sample.html',font)
const data=original.data
data.highlights=[]
data.bookmarks=[1,2]
const words=original.words(2)
const center=w=>[(w.left+w.right)/2,(w.top+w.bottom)/2]
for(const [i,color] of Object.keys(palette).entries()){
 const h={...selection(words,2,center(words[i*14]),center(words[i*14+10]),color),id:color}
 data.highlights.push(h)
 data.notes.push({...anchor(h),id:'note'+i,author:'Reader',text:'Observation '+i,strokes:[[[21,3],[50,5]]]})
}
const legacy={page:1,at:.2,id:'older',author:'Sam',text:'Legacy',strokes:[]}
data.notes.push(legacy)
assert.equal(attach(data,legacy).id,legacy.highlightId)
let prev=original,page=2
for(const [face,pt] of [['serif',26],['mono',11],['note',14]]){
 const next=await convert(sample,'sample.html',font,{face,pt})
 page=remap(data,prev,next,page)
 validate(data,next.lines.length)
 for(const h of data.highlights.filter(h=>h.quote)){
   const selected=h.boxes.flatMap(([p,x,y,r,b])=>next.words(p).filter(w=>{
     const [a,c]=center(w)
     return x<=a&&a<=r&&y<=c&&c<=b
   }))
   assert.equal(selected.map(w=>w.text).join(' '),h.quote)
   assert.equal(data.notes.find(n=>n.highlightId===h.id).page,h.boxes.at(-1)[0])
 }
 const file=await create(next.original,data,{layout:'saved',fontBytes:font,source:sample})
 const recovered=await unpack(file)
 assert.deepEqual(recovered.data.highlights,data.highlights)
 assert.deepEqual(recovered.data.bookmarks,data.bookmarks)
 assert.deepEqual(recovered.data.notes,data.notes)
 assert.deepEqual(Buffer.from(recovered.source),sample)
 prev=next
}
assert.deepEqual(data.bookmarks,[1,2])
assert.throws(()=>validate({...data,highlights:[]},original.lines.length))
assert.throws(()=>validate({...data,bookmarks:[0]},original.lines.length))
console.log('Five colors, exact word ranges, linked ink, legacy notes, bookmarks, reflow and PDFN round trips passed')
if(process.argv[2])for(const ext of ['html','doc','docx','rtf','epub','mobi']){
 const name='sample.'+ext
 const src=await readFile(process.argv[2]+'/'+name)
 const before=await convert(src,name,font,{},true)
 const after=await convert(src,name,font,{face:'serif',pt:20,margin:72})
 assert.ok(after.original.length)
 assert.equal(before.words(1)[0].text,after.words(1)[0].text)
 console.log(ext,'typography passed')
}

const body=Array.from({length:15},(_,i)=>[.43,.52].map(left=>({
 left,right:left+.05,top:.32+.016*i,bottom:.332+.016*i
}))).flat()
const span=top=>({left:.37,right:.65,top,bottom:top+.014})
const paper=[span(.1),...body,span(.58)]
const quote=(x,r)=>({boxes:[[1,x,.38,r,.396]]})
const left=columnAt(paper,quote(.1,.48)),right=columnAt(paper,quote(.54,.8))
assert.deepEqual(left,{x:.5,right:false,end:.58})
assert.deepEqual(right,{...left,right:true})
assert.equal(columnAt(paper,quote(.25,.75)),null)
assert.equal(columnAt(body.map(w=>span(w.top)),quote(.1,.18)),null)
assert.equal(columnAt([],quote(.2,.3)),null)
const bands=noteBands([{at:.4,column:left},{at:.45,column:right},{at:.62}])
assert.deepEqual(bands.map(b=>[b.from,b.to,b.lanes.length]),[[0,.4,1],[.4,.58,2],[.58,.62,1],[.62,1,1]])
assert.deepEqual(bands[1].lanes.map(l=>l.notes[0].at),[.4,.45])
console.log('Independent columns, spanning text and single-column fallback passed')
