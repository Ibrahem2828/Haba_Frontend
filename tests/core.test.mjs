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
import {lookup} from '../packages/mobile/search.ts'
test('T02-06 offline snapshot searches product, SKU, size and shelf without network',()=>{
 const rows=JSON.parse(JSON.stringify([{id:'1',name:'قميص',code:'HR-000042',status:'published',items:[
 {sku:'HR-000042-01',details:'M أحمر قطن',location:'الرف الثالث',price:'24000'},
 {sku:'HR-000042-02',details:'L أزرق قطن',location:'الرف الثاني',price:'25000'}]}]))
 assert.equal(lookup(rows,'hr-000042')[0].items.length,2)
 assert.equal(lookup(rows,'HR-000042-02')[0].items[0].price,'25000')
 assert.equal(lookup(rows,'قميص أحمر الثالث')[0].items.length,1)
 assert.equal(lookup(rows,'غير موجود').length,0)
})
import {addRow,whole,seriesSize} from '../packages/mobile/purchasing.ts'
test('series multiplies pack counts and normalizes Arabic digits',()=>{
 const rows=addRow(addRow([],'S','٢','',true),'M','٤','',true)
 assert.equal(seriesSize(rows,'٣'),18)
 assert.throws(()=>addRow(rows,'S','2','',true))
 assert.throws(()=>whole('-1'))
 assert.throws(()=>whole(''))
})
test('unit mode requires price, quantities cannot be fractional',()=>{
 assert.throws(()=>addRow([],'S','1','',false))
 assert.throws(()=>whole('1.5'))
 assert.equal(addRow([],'S','1','١٢٫٥٠',false)[0].unit_cost,'12.50')
})
