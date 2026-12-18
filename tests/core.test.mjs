import test from 'node:test'
import assert from 'node:assert/strict'
import {phone,queue} from '../packages/mobile/core.ts'
test('canonical mobile',()=>{
 for(const n of ['٠٩١١١١١١١١','00963911111111','+963911111111'])assert.equal(phone(n),'+963911111111')
 assert.throws(()=>phone('123'))
})
test('T01-06 reopen, deduplicate and isolate',async()=>{
 const data=new Map()
 const store={getItemAsync:async k=>data.get(k),setItemAsync:async(k,v)=>data.set(k,v)}
 const q=queue(store,'one')
 await Promise.all(['a','b','a'].map(q.append))
 assert.deepEqual(await queue(store,'one').read(),['a','b'])
 assert.deepEqual(await queue(store,'two').read(),[])
})
test('write failure keeps prior queue',async()=>{
 let value='["a"]'
 const q=queue({getItemAsync:async()=>value,setItemAsync:async()=>{throw Error()}},'one')
 await assert.rejects(q.append('b'))
 assert.deepEqual(await q.read(),['a'])
})
