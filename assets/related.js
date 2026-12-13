const noise=new Set('this that from with using beyond through paper study methods method learning towards need have model models their more than into over which these only based approach they propose show results data task tasks'.split(' '))
export function keywords(p){
 const words=s=>(s.toLowerCase().match(/[\p{L}\d]{4,}/gu)||[]).filter(w=>!noise.has(w))
 const title=words(p.title)
 const abstract=words(p.summary)
 const frequent=[...new Set(abstract)].sort((a,b)=>abstract.filter(x=>x===b).length-abstract.filter(x=>x===a).length)
 return [...new Set([...title,...frequent])].slice(0,2).join(' ')
}
export function query(text,critical){
 const clean=text.trim().replace(/^arxiv:\s*/i,'')
 if(/^(?:[a-z.-]+\/\d{7}|\d{4}\.\d{4,5})(?:v\d+)?$/i.test(clean))return 'id:'+clean
 const words=clean.toLowerCase().match(/[\p{L}\d-]+/gu)||[]
 if(!words.length)throw Error('Enter a topic, title or arXiv ID.')
 const base=words.slice(0,10).map(w=>'all:'+w).join(' AND ')
 return base+(critical?' AND (all:critique OR all:replication OR all:limitations OR all:revisiting OR all:counterexample)':'')
}
export const baseId=id=>id.replace(/v\d+$/,'')
export function localMatches(papers,exclude,text){
 const seen=new Set(exclude.map(baseId))
 const parts=text.toLowerCase().trim().split(/\s+/)
 return papers.filter(p=>{
   const id=baseId(p.id)
   if(seen.has(id))return false
   const haystack=[p.title,p.authors,p.id].join(' ').toLowerCase()
   if(!parts.every(t=>haystack.includes(t)))return false
   seen.add(id)
   return true
 })
}
