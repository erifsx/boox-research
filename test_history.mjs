import assert from 'node:assert/strict'
import {removeHistory} from './assets/history.js'
const root='chat:1706.03762v1',other=root+'0',second=root+':thread:2',third=root+':thread:3'
const state={active:second,keys:[third,second,root]}
const storage=Object.create({
 setItem(key,value){this[key]=value},
 removeItem(key){delete this[key]}
})
const keep=['library','feed','1706.03762v1#1','1706.03762v1#1note','page1706.03762v1','model:abc']
for(const key of keep)storage[key]='preserve'
for(const k of [...state.keys,other,'discovery','discovery:thread:a']){
 for(const suffix of ['',':draft',':papers'])storage[k+suffix]='content'
}
const session=()=>JSON.parse(storage[root+':sessions'])
removeHistory(storage,root,root,state)
assert.deepEqual(session(),{active:second,keys:[third,second]})
assert.ok(!storage[root+':draft']&&storage[second+':draft'])
removeHistory(storage,root,second,session())
assert.deepEqual(session(),{active:third,keys:[third]})
assert.throws(()=>removeHistory(storage,root,other,session()))
removeHistory(storage,root,null,session())
assert.ok(!storage[third]&&!storage[root+':sessions']&&storage[other]&&storage.discovery)

const snapshot=JSON.stringify(storage)
for(const invalid of [null,undefined,'','chat','chat:','chat:123','device','discovery:thread:a']){
 assert.throws(()=>removeHistory(storage,invalid,null))
 assert.equal(JSON.stringify(storage),snapshot)
}
assert.throws(()=>removeHistory(storage,other,undefined))
removeHistory(storage,'discovery',null)
assert.ok(storage[other]&&!storage.discovery&&!storage['discovery:thread:a'])
removeHistory(storage,other,null)
assert.deepEqual(Object.keys(storage),keep)
console.log('Single-thread deletion and paper/main-page isolation passed')
