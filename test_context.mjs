import assert from 'node:assert/strict'
import {paperMessages} from './assets/context.js'
const pdf={numPages:30,async getPage(n){return {
  getTextContent:async()=>({items:[{str:(n===25?'specialresult ':'text ')+('words '.repeat(1200))}]})
}}}
const turns=Array.from({length:42},(_,i)=>({question:'Question '+i,page:1,answer:'a'.repeat(1600)}))
turns.push({page:12,question:'Compare specialresult with page 27'})
const input=await paperMessages(pdf,{title:'Paper'},turns)
assert.match(input[2].content,/Question 0$/)
assert.match(input.at(-3).content,/Question 41$/)
assert.match(input.at(-1).content,/page 12/)
const pages=JSON.parse(input[1].content.slice(input[1].content.indexOf('{'))).pages
assert.ok([12,25,27].every(n=>pages.some(p=>p.page===n)))
assert.ok(pages.reduce((n,p)=>n+p.excerpt.length,0)<=48000)
await assert.rejects(paperMessages({numPages:1,async getPage(){throw Error()}},{},turns),/No readable text/)
console.log('Long conversation, page selection and empty PDF tests passed')
import {reference} from './assets/context.js'
import {query,keywords,localMatches} from './assets/related.js'
const other=await reference(pdf,{title:'Other work',id:'2209.15001v3'},turns,true)
assert.ok(other.pages.reduce((n,p)=>n+p.excerpt.length,0)<=12000)
assert.equal(other.pages[0].page,1)
assert.ok(other.pages.some(p=>p.page===25))
const multi=await paperMessages(pdf,{title:'Main'},turns,[other])
assert.match(multi[1].content,/Other work/)
assert.match(multi[0].content,/direct contradictions/)
assert.equal(keywords({title:'Attention Is All You Need',summary:'The Transformer replaces recurrence.'}),'attention transformer')
assert.equal(query('attention transformer',false),'all:attention AND all:transformer')
assert.match(query('attention transformer',true),/replication/)
assert.equal(query('arXiv:2209.15001v3',false),'id:2209.15001v3')
assert.deepEqual(localMatches([{id:'1234.5678v1',title:'A paper'}],['1234.5678v2'],'paper'),[])
console.log('Reference and search tests passed')
import {respond,discoveryMessages} from './assets/discovery.js'
const ask=[{question:'find critiques',ids:[]}]
const params={turns:ask,input:discoveryMessages(ask,[],[]),progress:()=>{},
 search:async q=>{assert.match(q,/critique/);return [{id:'1234.12345v2',title:'Verified title',summary:'Abstract'}]},
 generate:async m=>m[0].content.startsWith('Select up to')?'{"picks":[{"index":500,"reason":"out of range"},{"index":1,"title":"fake","reason":"test"}]}':'{"search":"attention","critical":true}'}
const picks=await respond(params)
assert.deepEqual(picks.results.map(p=>p.title),['Verified title'])
assert.equal((await respond({...params,generate:async()=> 'Ordinary reply'})).answer,'Ordinary reply')
console.log('Verified result selection and ordinary conversation passed')
