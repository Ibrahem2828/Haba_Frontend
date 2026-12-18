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

import {amount,cash,reduction,offlineSale,book} from '../packages/mobile/retail.ts'
test('HR-SRS-C04 / Arabic input, exact discount and split payment',()=>{
 assert.equal(amount('١٢٫٥٠'),1250)
 assert.equal(reduction(1250,'5',true),63)
 assert.equal(cash(1250,'5','10','transfer').change,'2.50')
 assert.throws(()=>cash(1250,'5','10',''))
 assert.throws(()=>cash(1250,'','10',''))
 assert.throws(()=>reduction(100,'100',true))
})
test('HR-SRS-C04 / enforce quota, price and discount before storing provisional receipt',()=>{
 const now=Date.now()
 const snapshot={till_id:'t',server_time:new Date(now).toISOString(),grants:['sale','sync'],discount_limit:'10',
   allocations:[{id:'a',variant_id:'v',location_id:'l',price:'100',discount_limit:'5',allocated_qty:2,consumed_qty:0,expires_at:new Date(now+1000).toISOString()}]}
 const row={variant_id:'v',location_id:'l',allocation_id:'a',qty:2,discount:'10',expected_unit_price:'100'}
 const sale=offlineSale(snapshot,[row],'op',now)
 assert.equal(sale.op.payload.payments[0].amount,'190.00')
 assert.equal(snapshot.allocations[0].consumed_qty,0)
 assert.throws(()=>offlineSale(sale.snapshot,[row],'op2',now))
 assert.throws(()=>offlineSale(snapshot,[row],'op2',now+1000))
 for(const delta of [{discount:'11'},{location_id:'x'},{expected_unit_price:'99'}])
   assert.throws(()=>offlineSale(snapshot,[{...row,...delta}],'op2',now))
})
test('HR-SRS-C04 / interrupted device writes preserve queue and isolate accounts',async()=>{
 const data=new Map()
 let fail=false
 const store={getItemAsync:async k=>data.get(k),setItemAsync:async(k,v)=>{
   if(fail&&k.endsWith('.1'))throw Error('interrupted')
   data.set(k,v)
 }}
 const ledger=book(store,'staff.device')
 await ledger.write({pending:['op']})
 fail=true
 await assert.rejects(ledger.write({pending:['x'.repeat(800)]}))
 assert.deepEqual((await ledger.read()).pending,['op'])
 assert.deepEqual((await book(store,'other.device').read()).pending,[])
})
