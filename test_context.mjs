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
