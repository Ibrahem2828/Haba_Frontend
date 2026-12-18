export function phone(raw:string){
  const n=raw.replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-1632)).replace(/[ ()-]/g,'').replace(/^09/,'+9639').replace(/^00963/,'+963')
  if(!/^\+9639[0-9]{8}$/.test(n)) throw Error('أدخل رقم جوال سورياً صحيحاً')
  return n
}
export type Store={getItemAsync:(key:string)=>Promise<string|null>,setItemAsync:(k:string,v:string)=>Promise<void>}
export function queue(store:Store,account:string){
  const key='probe.'+account
  let chain=Promise.resolve()
  async function read():Promise<string[]>{
    const rows=JSON.parse(await store.getItemAsync(key)??'[]')
    if(!Array.isArray(rows)||!rows.every(x=>typeof x==='string')) throw Error('تعذر فتح الطابور')
    return rows
  }
  function append(id:string){
    const job=chain.then(async()=>{
      const rows=await read()
      if(rows.includes(id))return
      if(rows.length>=40)throw Error('امتلأ طابور الاختبار')
      await store.setItemAsync(key,JSON.stringify([...rows,id]))
    })
    chain=job.catch(()=>{})
    return job
  }
  return {append,read}
}
export const permissions:Record<string,string>={receive:'اعتماد الاستلام',adjust:'اعتماد الجرد',transfer:'نقل المخزون',allocate:'حصص الأجهزة',cost:'تكاليف الشراء',publish:'نشر المنتجات',price:'تسعير المنتجات',history:'تاريخ الأسعار',catalog:'المنتجات',inventory:'المخزون',purchase:'المشتريات',sale:'البيع',discount:'الحسم',deposit:'العربون',credit:'الدين',returns:'الإرجاع',finance:'المالية والتكلفة',link:'ربط الفواتير',requests:'الطلبات',sync:'المزامنة'}
export const errors:Record<string,string>={
  PROTECTED_STOCK:'الرصيد محجوز أو مخصص لجهاز',STALE_COUNT:'تغيّر الرصيد بعد العدّ. ابدأ جرداً جديداً',
  OVER_RECEIPT:'الكمية تتجاوز المتبقي',OVERPAYMENT:'الدفعة تتجاوز المستحق',OFFLINE_UNSETTLED:'يلزم إقرار الجهاز وتسوية حصته',
  STOCK_UNAVAILABLE:'الكمية المتاحة لا تكفي',SETTLE_VALUE_FIRST:'يلزم تسوية فرق تقييم الرصيد قبل تغيير الطريقة',
  LOT_REQUIRED:'اختر دفعة لتسعير الزيادة',EXCEL_HEADER:'استخدم أعمدة sku وqty وunit_cost',REFERENCE_USED:'استُخدم هذا المرجع من قبل',
  INVALID_CREDENTIALS:'تحقّق من الرقم وكلمة المرور',WRONG_APP:'استخدم التطبيق المخصص لحسابك',
  INVALID_CHALLENGE:'الرمز غير صحيح أو انتهت صلاحيته',OTP_UNAVAILABLE:'التحقق الهاتفي غير متاح حالياً',
  RATE_LIMIT:'محاولات كثيرة، انتظر قليلاً',VERSION_CONFLICT:'تغيّرت الصلاحيات، أعد فتح الموظف',
  DEVICE_LIMIT:'اطلب من المدير إبطال جهازك السابق',DEVICE_REVOKED:'هذا الجهاز غير مصرح له',
  WEAK_PASSWORD:'استخدم كلمة مرور قوية من عشرة أحرف على الأقل',IDENTIFIER_EXISTS:'رقم الهاتف مسجّل مسبقاً',
  DENIED:'لا تملك إذناً لهذه العملية',TOKEN_INVALID:'انتهت الجلسة، سجّل الدخول مجدداً'
}
