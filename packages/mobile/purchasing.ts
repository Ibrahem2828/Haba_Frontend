export type PurchaseRow={variant_id:string,ordered_qty:number,unit_cost?:string}
export function normalizeNumber(s:string){
 return s.trim().replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-1632)).replace('٫','.')
}
export function whole(s:string,zero=false){
 const n=normalizeNumber(s)
 if(!/^\d+$/.test(n)||Number(n)<(zero?0:1)||Number(n)>100000)throw Error('تحقق من الكمية')
 return Number(n)
}
export function addRow(rows:PurchaseRow[],id:string,qty:string,cost:string,series:boolean){
 if(!id)throw Error('اختر متغيّر المنتج')
 if(rows.some(x=>x.variant_id===id))throw Error('هذا المقاس موجود، احذف السطر لتعديله')
 const value=normalizeNumber(cost)
 if((!series||value)&&(!/^\d+(\.\d{1,2})?$/.test(value)||Number(value)<=0))throw Error('أدخل تكلفة صحيحة')
 return [...rows,{variant_id:id,ordered_qty:whole(qty),...(value?{unit_cost:value}:{})}]
}
export function seriesSize(rows:PurchaseRow[],packs:string){
 return rows.reduce((t,x)=>t+x.ordered_qty,0)*whole(packs)
}
