import lib from '../assets/pdf-lib.min.js'
import {blank,create} from '../assets/pdfn.mjs'
import {writeFile} from 'node:fs/promises'
const doc=await lib.PDFDocument.create()
for(let i=1;i<=4;i++){
 const page=doc.addPage([600,920])
 page.drawText('Attention and memory',{x:52,y:834,size:28})
 page.drawText('Tablet test document   /   Page '+i,{x:52,y:795,size:16})
 page.drawText('A longer context can change what a reader remembers.',{x:52,y:720,size:16})
}
const bytes=await doc.save()
await writeFile('Sample.pdf',bytes)
await writeFile('Sample.pdfn',await create(bytes,blank({title:'Attention and memory'})))
