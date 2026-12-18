export type Row=Record<string,any>
export function amount(raw:string){
 const input=raw.trim().replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-1632)).replace('٫','.')
 if(!/^\d{1,12}(\.\d{1,2})?$/.test(input))throw Error('تحقق من المبلغ بالليرة السورية')
 const [whole,fraction='']=input.split('.')
 return Number(whole)*100+Number(fraction.padEnd(2,'0'))
}
export function display(n:number){
 if(!Number.isSafeInteger(n)||n<0)throw Error('المبلغ خارج الحدود')
 return (n/100).toFixed(2)
}
export function reduction(base:number,input:string,percent:boolean){
 const n=amount(input||'0')
 const discount=percent?Number((BigInt(base)*BigInt(n)+5000n)/10000n):n
 if(discount>=base||discount<0)throw Error('الحسم يتجاوز السعر')
 return discount
}
export function cash(net:number,wire:string,received:string,reference:string){
 const digital=amount(wire||'0')
 if(digital>net)throw Error('قيمة التحويل أعلى من الإجمالي')
 if(digital&&!reference.trim())throw Error('أدخل مرجع شام كاش بعد التحقق من التحويل')
 const due=net-digital
 const tendered=received?amount(received):due
 if(tendered<due)throw Error('المبلغ النقدي غير كافٍ')
 const payments=[]
 if(due)payments.push({method:'cash',amount:display(due)})
 if(digital)payments.push({method:'sham_cash',amount:display(digital),reference:reference.trim()})
 return {payments,change:display(tendered-due)}
}
export function offlineSale(snapshot:Row,lines:Row[],id:string,at:number){
 if(!snapshot.till_id||!lines.length||!snapshot.grants.includes('sale')||!snapshot.grants.includes('sync'))throw Error('لا يوجد تفويض بيع محلي')
 const next=snapshot.allocations.map((x:Row)=>({...x}))
 let total=0
 const items=lines.map(l=>{
   const a=next.find((x:Row)=>x.id===l.allocation_id&&x.variant_id===l.variant_id&&x.location_id===l.location_id)
   if(!a||!Number.isFinite(Date.parse(a.expires_at))||!Number.isFinite(Date.parse(snapshot.server_time))||amount(l.expected_unit_price)!==amount(a.price)||at>=Date.parse(a.expires_at)||at<Date.parse(snapshot.server_time)-120000||!Number.isInteger(l.qty)||l.qty<=0||a.consumed_qty+l.qty>a.allocated_qty)throw Error('الحصة غير كافية أو منتهية')
   const gross=amount(a.price)*l.qty,disc=amount(l.discount)
   if(disc>=gross||BigInt(disc)*10000n>BigInt(gross)*BigInt(Math.min(amount(a.discount_limit),amount(snapshot.discount_limit))))throw Error('الحسم خارج التفويض')
   a.consumed_qty+=l.qty
   total+=gross-disc
   return {variant_id:a.variant_id,location_id:a.location_id,allocation_id:a.id,price_version:a.price_version,qty:l.qty,expected_unit_price:a.price,discount:l.discount}
 })
 const op={operation_id:id,kind:'offline_sale',client_at:new Date(at).toISOString(),authz_version:snapshot.authz_version,
   payload:{till_id:snapshot.till_id,lines:items,payments:[{method:'cash',amount:display(total)}]}}
 return {op,snapshot:{...snapshot,allocations:next}}
}
type Storage={getItemAsync:(k:string)=>Promise<string|null>,setItemAsync:(k:string,v:string)=>Promise<void>,deleteItemAsync:(k:string)=>Promise<void>}
export function book(store:Storage,user:string){
 const prefix='retail.'+user
 async function read():Promise<Row>{
   const pointer=await store.getItemAsync(prefix)
   if(!pointer)return {pending:[],drafts:[],conflicts:[]}
   const [slot,n]=JSON.parse(pointer)
   let text=''
   for(let j=0;j<n;j++){
     const piece=await store.getItemAsync(prefix+'.'+slot+'.'+j)
     if(!piece)throw Error('تعذر استعادة السجل المحلي')
     text+=piece
   }
   return JSON.parse(text)
 }
 async function write(state:Row){
   const pointer=JSON.parse(await store.getItemAsync(prefix)??'[0,0]')
   const slot=1-pointer[0]
   const chunks=JSON.stringify(state).match(/[\s\S]{1,450}/gu)??[]
   if(!chunks.length||chunks.length>700)throw Error('يلزم مزامنة الطابور أولاً')
   for(let j=0;j<chunks.length;j++)await store.setItemAsync(prefix+'.'+slot+'.'+j,chunks[j])
   await store.setItemAsync(prefix,JSON.stringify([slot,chunks.length]))
 }
 return {read,write}
}
