// Group new strokes by baseline. Keep the original paths in the notebook.
export function rows(strokes){
 const parts=[]
 for(const points of strokes){
   if(!points.length)continue
   let l=Infinity,t=Infinity,r=0,b=0
   for(const [x,y] of points){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
   parts.push({l,r,t,b,points,mid:(t+b)/2})
 }
 const heights=parts.map(p=>p.b-p.t).filter(h=>h>5).sort((a,b)=>a-b)
 const em=Math.max(14,Math.min(120,heights[Math.floor(heights.length*.65)]||28))
 const lines=[]
 for(const p of parts.sort((a,b)=>a.mid-b.mid)){
   let row=lines.at(-1)
   if(!row||p.mid-row.mid>em*.84){
     row={l:p.l,r:p.r,t:p.t,b:p.b,mid:p.mid,paths:[]}
     lines.push(row)
   }
   row.paths.push(p.points)
   row.mid+=(p.mid-row.mid)/row.paths.length
   row.l=Math.min(row.l,p.l);row.r=Math.max(row.r,p.r)
   row.t=Math.min(row.t,p.t);row.b=Math.max(row.b,p.b)
 }
 return lines
}
function linePixels(row){
 const scale=Math.min(40/Math.max(10,row.b-row.t),2036/Math.max(1,row.r-row.l))
 const width=Math.ceil((row.r-row.l)*scale)+10
 const canvas=document.createElement('canvas')
 canvas.height=48;canvas.width=Math.max(320,Math.ceil(width/8)*8)
 const c=canvas.getContext('2d')
 c.fillStyle='#808080';c.fillRect(0,0,canvas.width,48)
 c.fillStyle='#fff';c.fillRect(0,0,width,48)
 c.lineWidth=Math.max(2,Math.min(4,3*scale));c.lineJoin=c.lineCap='round'
 for(const points of row.paths){
   c.beginPath()
   for(const [x,y] of points)c.lineTo(5+(x-row.l)*scale,4+(y-row.t)*scale)
   if(points.length===1)c.lineTo(5.1+(points[0][0]-row.l)*scale,4+(points[0][1]-row.t)*scale)
   c.stroke()
 }
 const pixels=c.getImageData(0,0,canvas.width,48).data
 let str=''
 for(let i=0;i<pixels.length;i+=4)str+=String.fromCharCode(pixels[i])
 return btoa(str)
}
export async function offline(request,strokes,valid){
 const text=[]
 for(const row of rows(strokes)){
   if(!valid())return ''
   text.push((await request('offlineInk',linePixels(row))).trim()||'[?]')
 }
 return text.join('\n')
}
export function checkpoint(n){
 const k=n.transcribedStrokes
 return Number.isInteger(k)&&k>=0&&k<=n.strokes.length?k:n.text?n.strokes.length:0
}
export function append(n,from,text){
 const first=n.strokes[from]?.[0],last=n.strokes[from-1]?.[0]
 const nextLine=first&&last&&(first[1]-last[1]>45||first[0]<last[0]-30)
 const separator=!n.text||/\s$/.test(n.text)||/^[.,;:!?]/.test(text)?'':nextLine?'\n':' '
 n.text=(n.text||'')+separator+text
 n.transcribedStrokes=n.strokes.length
 n.dirty=false
}
