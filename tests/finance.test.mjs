import test from 'node:test'
import assert from 'node:assert/strict'
import {schedule} from '../packages/mobile/plan.ts'
test('T05-04 monthly installments preserve cents and month ends',()=>{
 const rows=schedule(10000,'2028-01-31',3)
 assert.deepEqual(rows.map(x=>x.date),['2028-01-31','2028-02-29','2028-03-31'])
 assert.deepEqual(rows.map(x=>x.amount),['33.34','33.33','33.33'])
})
test('invalid plans rejected before submission',()=>{
 assert.throws(()=>schedule(1,'2027-02-29',1))
 for(const n of [0,1.5,61])assert.throws(()=>schedule(100,'2027-01-01',n))
 assert.throws(()=>schedule(2,'2027-01-01',3))
})

import {book} from '../packages/mobile/retail.ts'
test('dates remain representable on the API and totals fit the money contract',()=>{
 for(const args of [[100,'0000-01-01',1],[100,'9999-12-31',2],[100000000000000,'2027-01-31',1]])
   assert.throws(()=>schedule(...args))
})
test('Gregorian monthly dates, exact minor units and stable installments',()=>{
 for(const year of [2027,2028,2099,2100,2400]){
   for(let month=1;month<=12;month++){
     const last=new Date(Date.UTC(year,month,0))
     for(let count=1;count<=60;count++){
       const due=99999999999999-count
       const rows=schedule(due,last.toISOString().slice(0,10),count)
       const amounts=rows.map(x=>Number(x.amount.replace('.','')))
       assert.equal(rows.length,count)
       assert.equal(amounts.reduce((a,b)=>a+b,0),due)
       assert.ok(Math.max(...amounts)-Math.min(...amounts)<=1)
       rows.forEach((row,i)=>{
         const target=new Date(Date.UTC(year,month+i,0))
         target.setUTCDate(Math.min(target.getUTCDate(),last.getUTCDate()))
         assert.equal(row.date,target.toISOString().slice(0,10))
       })
     }
   }
 }
})
test('pending payment survives Arabic separators, app restart and failed storage commits',async()=>{
 const entries=new Map()
 let interrupt=-1
 const store={getItemAsync:async k=>entries.get(k),setItemAsync:async(k,v)=>{
   if(interrupt--===0)throw Error('interrupted')
   entries.set(k,v)
 }}
 const pending={request:{key:'op',body:{reason:'نقل\u2028بضاعة\u2029📦'.repeat(100)}}}
 await book(store,'finance.a').write(pending)
 for(let i=0;i<3;i++){
   interrupt=i
   let failed=false
   try{await book(store,'finance.a').write(pending)}catch{failed=true}
   assert.ok(failed)
   assert.deepEqual(await book(store,'finance.a').read(),pending)
 }
 assert.equal((await book(store,'finance.b').read()).request,undefined)
})

import {definitiveFailure} from '../packages/mobile/retry.ts'
test('retain operation UUID on ambiguous errors and throttling',()=>{
 for(const status of [undefined,0,401,408,425,429,500,502,503,504])
   assert.equal(definitiveFailure(status),false)
 for(const status of [400,403,404,409,422])
   assert.equal(definitiveFailure(status),true)
})
