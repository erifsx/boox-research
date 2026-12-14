export const palette={Mint:'#54bda4',Gold:'#f5bf35',Sky:'#67aaf4',Rose:'#ec8896',Lilac:'#aa92de'}
const clamp=x=>Math.min(1,Math.max(0,x))
export function anchor(h){
 const [page,,,,b]=h.boxes.at(-1)
 return {page,at:clamp(b+.003),highlightId:h.id}
}
export function attach(data,n){
 const list=data.highlights??=[]
 let h=list.find(a=>a.id===n.highlightId)
 if(!h){
   h=list.find(a=>anchor(a).page===n.page&&Math.abs(anchor(a).at-n.at)<.0001)
   if(!h){
     const y=Math.max(0,n.at-.019)
     h={id:crypto.randomUUID(),color:'Gold',boxes:[[n.page,.08,y,.22,y+.016]],location:true}
     list.push(h)
   }
   n.highlightId=h.id
 }
 return h
}
function boxesFor(words){
 const boxes=[]
 for(const w of words){
   const last=boxes.at(-1)
   if(last&&last[0]===w.page&&Math.abs(last[2]-w.top)<(w.bottom-w.top)*.38&&w.left>=last[1]&&w.left-last[3]<.05){
     last[3]=Math.max(last[3],w.right);last[4]=Math.max(last[4],w.bottom)
   }else boxes.push([w.page,w.left,w.top,w.right,w.bottom])
 }
 return boxes
}
function nearest(words,x,y){
 let distance=Infinity,index=-1
 for(let i=0;i<words.length;i++){
   const w=words[i],dx=Math.max(0,w.left-x,x-w.right),dy=Math.max(0,w.top-y,y-w.bottom)
   const d=dx*dx+dy*dy*4
   if(d<distance){distance=d;index=i}
 }
 return index
}
export function selection(words,page,start,end,color){
 const a=nearest(words,...start),b=nearest(words,...end),w=words[a]
 if(w&&Math.abs((w.top+w.bottom)/2-start[1])<.028&&start[0]>w.left-.025&&start[0]<w.right+.025){
   const range=words.slice(Math.min(a,b),Math.max(a,b)+1)
   return {color,quote:range.map(w=>w.text).join(' '),boxes:boxesFor(range)}
 }
 const x=clamp(Math.min(start[0],end[0])),y=clamp(start[1])
 return {color,boxes:[[page,Math.min(.97,x),clamp(y-.009),clamp(Math.max(x+.03,start[0],end[0])),clamp(y+.009)]]}
}
export async function pdfWords(pdfPage,page,pdfjs){
 const vp=pdfPage.getViewport({scale:1}),words=[]
 const {items,styles}=await pdfPage.getTextContent()
 const ctx=document.createElement('canvas').getContext('2d')
 for(const item of items){
   if(!item.str?.trim()||!item.width)continue
   const [a,b,,,x,y]=pdfjs.Util.transform(vp.transform,item.transform)
   if(Math.abs(b)>Math.abs(a))continue
   const height=Math.hypot(a,b)
   ctx.font='100px '+(styles[item.fontName]?.fontFamily||'serif')
   const unit=item.width/Math.max(1,ctx.measureText(item.str).width)
   let left=x
   for(const [text] of item.str.matchAll(/\s+|\S+/gu)){
     const right=left+ctx.measureText(text).width*unit
     if(text.trim())words.push({text,page,left:clamp(left/vp.width),right:clamp(right/vp.width),
       top:clamp((y-height*.89)/vp.height),bottom:clamp((y+height*.24)/vp.height)})
     left=right
   }
 }
 return words
}
export function remap(data,old,next,current){
 const first=p=>old.lines[p-1]?.[0]?.start??0
 function locate(offset){
   let lo=0,hi=next.lines.length
   while(hi-lo>1){
     const mid=(hi+lo)>>1
     if(next.lines[mid][0].start<=offset)lo=mid
     else hi=mid
   }
   return lo+1
 }
 function find(p,x,y){
   const words=old.words(p)
   return words[nearest(words,x,y)]?.start??first(p)
 }
 for(const h of data.highlights){
   const [p,x,y]=h.boxes[0],[q,,,right,bottom]=h.boxes.at(-1)
   const start=h.offsets?.[0]??find(p,x+.0005,(y+h.boxes[0][4])/2)
   const end=h.offsets?.[1]??Math.max(start,find(q,right-.0005,(h.boxes.at(-1)[2]+bottom)/2))
   h.offsets=[start,end]
   const range=[]
   for(let i=locate(start);i<=locate(end);i++)
     for(const word of next.words(i))if(word.end>start&&word.start<=end)range.push(word)
   if(!range.length)throw Error('Could not locate a highlight. The previous layout was kept.')
   h.boxes=boxesFor(range)
 }
 for(const n of data.notes)Object.assign(n,anchor(attach(data,n)))
 data.bookmarkOffsets??=data.bookmarks.map(first)
 data.bookmarks=[...new Set(data.bookmarkOffsets.map(locate))]
 const moved={}
 for(const [p,marks] of Object.entries(data.marks)){
   for(const [type,...points] of marks){
     if(!points.length)continue
     const [x,y]=points[0],offset=find(+p,x,y),dest=locate(offset)
     const from=old.words(+p).find(w=>w.start===offset)
     const to=next.words(dest).find(w=>w.start<=offset&&w.end>offset)
     const dx=from&&to?to.left-from.left:0,dy=from&&to?to.top-from.top:0
     ;(moved[dest]??=[]).push([type,...points.map(([a,b])=>[clamp(a+dx),clamp(b+dy)])])
   }
 }
 data.marks=moved
 return locate(first(current))
}

// Look for a continuous gutter between two populated text runs near this
// passage. A title or a later full-width paragraph can cross the same x.
export function columnAt(words,h){
 const [page,,,,bottom]=h.boxes.at(-1)
 const local=words.filter(w=>Math.abs(w.bottom-bottom)<.095)
 let best=null,score=0
 for(let i=0;i<=20;i++){
   const x=.5+(i%2?1:-1)*Math.ceil(i/2)*.005
   const crosses=w=>w.left<x+.009&&w.right>x-.009
   let start=0,end=1
   for(const w of words)if(crosses(w)){
     if(w.bottom<=bottom-.002)start=Math.max(start,w.bottom)
     else end=Math.min(end,w.top)
   }
   if(end<=bottom+.003)continue
   const boxes=h.boxes.filter(b=>b[0]===page)
   const right=boxes.every(b=>b[1]>=x)
   if(!right&&!boxes.every(b=>b[3]<=x))continue
   const rows=[new Set(),new Set()]
   let gap=.06
   for(const w of local){
     if(w.top<start||w.bottom>end)continue
     const distance=Math.max(x-w.right,w.left-x)
     if(distance>.087)continue
     gap=Math.min(gap,distance)
     rows[Number(w.left>x)].add(Math.round(w.bottom*70))
   }
   const count=Math.min(...rows.map(r=>r.size))
   if(count>=4&&count*gap>score){
     score=count*gap
     best={x,right,end}
   }
 }
 return best
}

// Shared by the reader and PDF export. Synchronize the lanes again before
// full-width content, keeping the shorter column stationary up to that point.
export function noteBands(notes){
 const bands=[]
 let from=0
 function full(to,list=[]){
   if(to>from||list.length)bands.push({from,to,lanes:[{left:0,right:1,notes:list}]})
   from=to
 }
 for(let i=0;i<notes.length;){
   const n=notes[i++],c=n.column
   if(!c){full(n.at,[n]);continue}
   full(n.at)
   const lanes=[{left:0,right:c.x,notes:[]},{left:c.x,right:1,notes:[]}]
   lanes[+c.right].notes.push(n)
   let to=c.end
   while(i<notes.length&&notes[i].at<to){
     const next=notes[i],d=next.column
     if(!d||Math.abs(d.x-c.x)>.012){to=next.at;break}
     lanes[+d.right].notes.push(next)
     to=Math.min(to,d.end)
     i++
   }
   bands.push({from,to,lanes})
   from=to
 }
 full(1)
 return bands
}
