export function schedule(due:number,first:string,count:number){
 const start=Date.parse(first+'T00:00:00Z')
 if(!Number.isFinite(start)||new Date(start).toISOString().slice(0,10)!==first)
   throw Error('أدخل تاريخاً صحيحاً مثل 2027-01-15')
 if(!Number.isSafeInteger(due)||!Number.isInteger(count)||count<1||count>60||due<count)
   throw Error('تحقق من الدفعة الأولى وعدد الأقساط')
 const day=new Date(start).getUTCDate()
 return Array.from({length:count},(_,index)=>{
   const date=new Date(start)
   date.setUTCMonth(date.getUTCMonth()+index+1,0)
   date.setUTCDate(Math.min(day,date.getUTCDate()))
   const share=Math.floor(due/count)+(index<due%count?1:0)
   return {date:date.toISOString().slice(0,10),amount:(share/100).toFixed(2)}
 })
}
