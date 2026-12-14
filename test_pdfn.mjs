import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import lib from './assets/pdf-lib.min.js'
import {blank,create,unpack,validate} from './assets/pdfn.mjs'
const fontBytes=()=>readFile('assets/note.ttf')
const src=await lib.PDFDocument.create()
const a=src.addPage([600,800])
a.drawText('Test page')
const b=src.addPage([600,800])
b.setRotation(lib.degrees(90))
b.drawText('Second page')
const bytes=await src.save()
const data=blank({title:'Two authors'})
data.marks[1]=[['Highlight',[.1,.1],[.25,.1]]]
for(const [i,author] of ['Alex','Sam','Renée'].entries()){
 data.notes.push({id:String(i),author,page:i===2?2:1,at:.45,strokes:[[[10,40],[15,120],[500,280]]],text:'A searchable transcript'})
}
for(const layout of ['inline','side','hidden']){
 const encoded=await create(bytes,data,{layout,fontBytes})
 const round=await unpack(encoded)
 assert.deepEqual(round.original,bytes)
 assert.deepEqual(round.data,{...data,preview:layout})
 const pdf=await lib.PDFDocument.load(encoded)
 assert.equal(pdf.getPageCount(),2)
 if(layout==='inline')assert.ok(pdf.getPage(0).getHeight()>1100)
 if(layout==='side')assert.ok(pdf.getPage(1).getWidth()>800)
 if(layout==='hidden')assert.equal(pdf.getPage(0).getWidth(),600)
}
assert.throws(()=>validate({...data,version:2},2))
assert.throws(()=>validate({...data,notes:[...data.notes,data.notes[0]]},2))
const flat=await create(bytes,data,{layout:'inline',fontBytes,editable:false})
await assert.rejects(unpack(flat))
console.log('PDFN original, multiple authors, same-anchor notes, rotation, validation and layouts passed')
data.notes[0].placement='side'
const mixed=await create(bytes,data,{layout:'saved',fontBytes})
const mixedPage=(await lib.PDFDocument.load(mixed)).getPage(0)
assert.ok(mixedPage.getWidth()>600&&mixedPage.getHeight()>800)
const restored=await unpack(mixed)
assert.equal(restored.data.notes[0].placement,'side')
assert.deepEqual(restored.data.notes[0].strokes,data.notes[0].strokes)
assert.equal(restored.data.notes[1].placement,undefined)
const allInline=await create(bytes,data,{layout:'inline',fontBytes})
assert.equal((await lib.PDFDocument.load(allInline)).getPage(0).getWidth(),600)
assert.throws(()=>validate({...data,notes:[{...data.notes[0],placement:'unknown'}]},2))
console.log('Mixed layout round trip and forced inline override passed')
