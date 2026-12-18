export function schedule(due:number,first:string,count:number){
 const start=Date.parse(first+'T00:00:00Z')
 if(!/^\d{4}-\d{2}-\d{2}$/.test(first)||first.startsWith('0000')||!Number.isFinite(start)||new Date(start).toISOString().slice(0,10)!==first)
   throw Error('أدخل تاريخاً صحيحاً مثل 2027-01-15')
 if(due>99999999999999||!Number.isSafeInteger(due)||!Number.isInteger(count)||count<1||count>60||due<count)
   throw Error('تحقق من الدفعة الأولى وعدد الأقساط')
 const day=new Date(start).getUTCDate()
 return Array.from({length:count},(_,index)=>{
   const date=new Date(start)
   date.setUTCMonth(date.getUTCMonth()+index+1,0)
   if(date.getUTCFullYear()>9999)throw Error('يتجاوز آخر قسط النطاق الزمني المسموح')
   date.setUTCDate(Math.min(day,date.getUTCDate()))
   const share=Math.floor(due/count)+(index<due%count?1:0)
   return {date:date.toISOString().slice(0,10),amount:Math.floor(share/100)+'.'+String(share%100).padStart(2,'0')}
 })
}
