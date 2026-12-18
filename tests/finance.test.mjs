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
