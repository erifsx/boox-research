import {query} from './related.js'

export const providers={arxiv:'arXiv',hn:'Hacker News',patents:'Google Patents',web:'Web'}

function plain(s){
 const text=document.createElement('textarea')
 text.innerHTML=String(s||'').replace(/<[^>]*>/g,'').replaceAll('<','&lt;')
 return text.value.replace(/\s+/g,' ').trim().slice(0,450)
}
function https(s){
 try{
   const u=new URL(s)
   if(u.protocol==='https:'&&!u.username&&!u.password)return u.href
 }catch{}
}
function stories(data){
 return data.hits.filter(h=>h.title&&/^\d+$/.test(h.objectID)).map(h=>{
   const discussion='https://news.ycombinator.com/item?id='+h.objectID
   const article=https(h.url)
   return {title:plain(h.title),url:discussion,article:article!==discussion?article:null,
     meta:[h.author,h.created_at?.slice(0,10),Number(h.points||0)+' points',Number(h.num_comments||0)+' comments'].filter(Boolean).join(' · '),
     snippet:plain(h.story_text)}
 })
}
function patents(data){
 return (data.results.cluster||[]).flatMap(c=>c.result||[]).filter(r=>r.patent&&/^patent\/[A-Za-z0-9]+\/[a-z-]+$/.test(r.id)).map(r=>{
   const p=r.patent
   const pdf=/^[a-z0-9/]+\.pdf$/i.test(p.pdf)?'https://patentimages.storage.googleapis.com/'+p.pdf:null
   return {title:plain(p.title)||p.publication_number,url:'https://patents.google.com/'+r.id,pdf,
     meta:[p.publication_number,p.publication_date,plain(p.assignee)].filter(Boolean).join(' · '),snippet:plain(p.snippet)}
 })
}
export async function lookup(source,terms,request,parse){
 if(source==='arxiv'){
   const papers=parse(await request('related',query(terms,false)))
   return papers.slice(0,8).map(p=>({paper:p,title:p.title,meta:[p.id,p.authors,p.date.slice(0,10)].join(' · '),snippet:p.summary.slice(0,350)}))
 }
 const data=JSON.parse(await request({hn:'hnSearch',patents:'patentSearch',web:'webSearch'}[source],terms))
 const items=source==='hn'?stories(data):source==='patents'?patents(data):data
 return items.filter(i=>https(i.url)).slice(0,8).map(i=>({...i,source,meta:i.meta||new URL(i.url).hostname}))
}
