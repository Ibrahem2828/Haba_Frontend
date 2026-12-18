import {definitiveFailure} from './retry'
import Finance from './Finance'
import React,{useEffect,useMemo,useRef,useState} from 'react'
import {View,Text,TextInput,Pressable,StyleSheet,Share} from 'react-native'
import * as vault from 'expo-secure-store'
import * as fs from 'expo-file-system/legacy'
import {uuid} from 'expo-modules-core'
import {client} from './client'
import {amount,display,cash,reduction,book,offlineSale,Row} from './retail'
import brand from '../../assets/brand/tokens.json'
import theme from '../ui/theme.json'

type Props={api:ReturnType<typeof client>,owner:string,manager:boolean,grants:string[]}
export default function Register({api,owner,manager,grants}:Props){
 const can=(k:string)=>manager||grants.includes(k)
 const ledger=useMemo(()=>book(vault,owner+'.'+api.device()),[api,owner])
 const [db,update]=useState<Row>({pending:[],drafts:[],conflicts:[]})
 const [info,show]=useState<Row>({})
 const [fields,edit]=useState<Row>({})
 const [cart,change]=useState<Row[]>([])
 const [page,go]=useState(can('sale')?'بيع':'الصندوق')
 const [notice,tell]=useState('')
 const lock=useRef(false)
 const [busy,wait]=useState(false)
 const field=(k:string)=>fields[k]??''
 const set=(k:string,v:string)=>edit(f=>({...f,[k]:v}))
 const offline=!!info.offline
 const snapshot=offline?db.snapshot:info.snapshot
 const till=info.till??{}
 const value=(k:string)=>display(amount(field(k)||'0'))
 async function save(next:Row){await ledger.write(next);update(next)}
 async function run(action:()=>any){
   if(lock.current)return
   lock.current=true;wait(true);tell('')
   try{await action()}catch(e){tell(e instanceof Error?e.message:'تعذرت العملية')}
   finally{lock.current=false;wait(false)}
 }
 function button(title:string,action:()=>any,selected=false,key=title){
   return <Pressable key={key} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled:busy,busy}} disabled={busy} onPress={()=>run(action)}
     style={({pressed})=>[s.button,selected&&{backgroundColor:brand.primary},pressed&&{backgroundColor:selected?theme.colors.pressed:brand.rose},busy&&{opacity:0.65}]}>
     <Text style={[s.text,selected&&{color:brand.customerBackground}]}>{title}</Text></Pressable>
 }
 function input(k:string,label:string,numeric=false){
   return <View key={k}><Text style={s.text}>{label}</Text><TextInput style={s.input} accessibilityLabel={label}
    editable={!busy} value={field(k)} keyboardType={numeric?'decimal-pad':'default'} onChangeText={v=>set(k,v)}/></View>
 }
 async function refresh(){
   let local=await ledger.read()
   update(local)
   try{
     if(local.pending.length){
       const operations=local.pending.slice(0,30)
       const {results}=await api.call('sync/push',{device_id:api.device(),operations})
       const done=operations.filter((x:Row)=>results.some((r:Row)=>x.operation_id===r.operation_id))
       local={...local,pending:local.pending.filter((x:Row)=>!done.includes(x)),
         conflicts:[...local.conflicts,...results.filter((r:Row)=>r.status!=='accepted').map((r:Row)=>({...r,op:done.find((x:Row)=>x.operation_id===r.operation_id)}))],
         receipts:[...results.filter((r:Row)=>r.invoice),...(local.receipts??[])].slice(0,100)}
       await save(local)
     }
     const drawer=await api.call('till')
     if(!can('sale')){show({till:drawer});return}
     const snap=await api.call('sync/pull')
     const list=async(path:string)=>(await api.call(path)).items
     const locations=(await list('locations')).filter((x:Row)=>!x.parent_id&&(x.kind!=='warehouse'||can('warehouse_sale')))
     const products=await list('products')
     snap.variants.forEach((v:Row)=>v.title=[products.find((p:Row)=>p.id===v.product_id)?.name,v.sku,...Object.values(v.attributes)].filter(Boolean).join(' · '))
     const lots=can('cost')?await list('inventory/lots'):[]
     if(!local.pending.length)await save({...local,snapshot:{...snap,locations,variants:snap.variants.filter((v:Row)=>snap.allocations.some((a:Row)=>a.variant_id===v.id))}})
     show(prev=>({...prev,till:drawer,snapshot:snap,locations,lots,offline:false}))
   }catch(e){
     if(!(e instanceof Error&&e.message.startsWith('تعذر الاتصال')&&local.snapshot))throw e
     show({offline:true,locations:local.snapshot.locations})
     tell('الاتصال مقطوع. البيع النقدي متاح ضمن حصص الجهاز فقط.')
   }
 }
 useEffect(()=>{void run(refresh)},[])
 useEffect(()=>{
   if(!db.pending.length||cart.length)return
   const timer=setInterval(()=>void run(refresh),30000)
   return ()=>clearInterval(timer)
 },[db.pending.length,cart.length])
 const lines=cart.map(({title,...line})=>line)
 const sum=cart.reduce((n,x)=>n+amount(x.expected_unit_price)*x.qty-amount(x.discount),0)
 function total(){return sum-(offline?0:amount(value('extra')))}
 function reset(){change([]);edit({})}
 async function send(body:Row){
   const current=await ledger.read()
   await save({...current,sending:body})
   let result
   try{result=await api.call('sales',body,'POST',true,true,body.operation_id)}
   catch(e:any){
     if(definitiveFailure(e.status))await save({...current,sending:null})
     throw e
   }
   await save({...current,sending:null})
   reset();show(i=>({...i,detail:result}));go('الفواتير')
   tell('اعتُمدت الفاتورة '+result.invoice.number+' بمبلغ '+result.invoice.total+' ل.س')
 }
 async function checkout(){
   if((await book(vault,'finance.'+owner+'.'+api.device()).read()).request)throw Error('تحقق من العملية المعلقة من المالية أولاً')
   if(cart.some(x=>!!x.allocation_id!==offline))throw Error('تغير الاتصال، أعد اختيار البنود')
   if(!cart.length||total()<=0)throw Error('تحقق من السلة والحسم')
   const payment=cash(total(),offline?'':field('wire'),field('received'),field('ref'))
   if(offline){
     const result=offlineSale(db.snapshot,lines,uuid.v4(),Date.now())
     await save({...db,snapshot:result.snapshot,pending:[...db.pending,result.op]})
     reset();tell('إيصال مؤقت '+result.op.operation_id+' · الباقي '+payment.change)
   }else{
     if(!till.id||till.closed)throw Error('افتح الصندوق أولاً')
     await send({lines,till_id:till.id,invoice_discount:value('extra'),operation_id:uuid.v4(),payments:payment.payments,...(field('why')?{reason:field('why')}:{})})
   }
 }
 const site=field('site')||info.locations?.[0]?.id
 const title=(id:string)=>snapshot?.variants.find((x:Row)=>x.id===id)?.title??id
 function add(v:Row,a?:Row){
   const qty=amount(field('qty')||'1')/100
   const price=a?.price??v.sale_price
   if(cart.some(x=>x.variant_id===v.id&&x.location_id===site))throw Error('أدخل الكمية في بند واحد')
   if(!site||!Number.isInteger(qty)||qty<1||qty>9999||!Number.isSafeInteger(amount(price)*qty))throw Error('تحقق من الكمية والموقع')
   const discount=display(reduction(amount(price)*qty,field('discount'),!!field('percent')))
   change([...cart,{title:v.title,variant_id:v.id,location_id:site,qty,expected_unit_price:price,discount,
    ...(a?{allocation_id:a.id}:field('lot'+v.id)?{lot_id:field('lot'+v.id)}:{})}])
   edit(f=>({...f,qty:'',discount:'',q:''}))
 }
 async function drawer(path:string,data:Row){
   if(db.pending.length||db.sending)throw Error('زامن المبيعات أولاً')
   const result=await api.call('till/'+path,data)
   edit({});await refresh()
   tell('تم التسجيل'+(result.difference?' · الفرق '+result.difference:''))
 }
 async function download(){
   const bill=info.detail.invoice
   const data=await api.pdf(bill.id)
   const saf=fs.StorageAccessFramework
   const dir=await saf.requestDirectoryPermissionsAsync()
   if(!dir.granted)return
   const uri=await saf.createFileAsync(dir.directoryUri,bill.number,'application/pdf')
   await fs.writeAsStringAsync(uri,data,{encoding:fs.EncodingType.Base64})
   tell('حُفظت الفاتورة')
 }
 const pages=[...(can('sale')?['بيع','الفواتير']:[]),'الصندوق','المزامنة',...(manager?['الحسومات']:[]),...(can('price')&&can('cost')?['التسعير']:[])]
 const patch=(data:Row)=>show(i=>({...i,...data}))
 return <View style={s.stack}>
   <View style={s.wrap}>{pages.map(p=>button(p,async()=>{
     go(p)
     if(p==='الحسومات')patch({employees:(await api.call('discounts')).items})
     if(p==='الصندوق'&&!cart.length)await refresh()
     if(p==='المزامنة'&&manager)patch({reviews:(await api.call('sync/conflicts')).items})
   },page===p))}</View>
   <Text style={s.text}>{offline?'دون اتصال':till.id&&!till.closed?'الصندوق مفتوح':'الصندوق غير متاح'} · معلّقة {db.pending.length} · ل.س</Text>
   {!cart.length&&button('تحديث ومزامنة',refresh)}
   {!!notice&&<Text accessibilityLiveRegion="polite" style={s.note}>{notice}</Text>}
   {!!db.sending&&button('تحقق من البيع السابق وأعد الإرسال بنفس الرقم',()=>send(db.sending),true)}
   {page==='بيع'&&!db.sending&&<>
     <Text style={s.note}>مفرق · حد الحسم {snapshot?.discount_limit??'—'}٪</Text>
     <View style={s.wrap}>{info.locations?.map((x:Row)=>button(x.label,()=>set('site',x.id),site===x.id,x.id))}</View>
     {input('q','اسم المنتج أو الرمز أو القياس')}
     {input('qty','الكمية (افتراضياً قطعة)',true)}
     {input('discount','حسم البند',true)}
     {button(field('percent')?'الحسم بالنسبة ٪':'الحسم بالليرة',()=>set('percent',field('percent')?'':'1'))}
     {snapshot?.variants.filter((v:Row)=>v.title.toLowerCase().includes(field('q').toLowerCase())).slice(0,15).map((v:Row)=>
       <View key={v.id} style={s.stack}>
        {!offline&&info.lots?.filter((x:Row)=>x.variant_id===v.id&&x.location_id===site).map((x:Row)=>button('دفعة '+x.id.slice(-5)+' · '+x.cost,()=>set('lot'+v.id,field('lot'+v.id)===x.id?'':x.id),field('lot'+v.id)===x.id,x.id))}
        {offline?snapshot.allocations.filter((x:Row)=>x.variant_id===v.id&&x.location_id===site).map((x:Row)=>button(v.title+' · '+x.price+' · المتاح '+(x.allocated_qty-x.consumed_qty),()=>add(v,x),false,x.id)):
          button('+ '+v.title+' · '+v.sale_price,()=>add(v))}
       </View>)}
     <Text style={s.note}>السلة · {sum/100} ل.س قبل حسم الفاتورة</Text>
     {cart.map((x,i)=>button(x.title+' × '+x.qty+' · حسم '+x.discount+' · حذف',()=>change(cart.filter(y=>y!==x)),false,String(i)))}
     {!!cart.length&&button('تعليق السلة',async()=>{await save({...db,drafts:[...db.drafts,{offline,cart}]});reset()})}
     {!cart.length&&db.drafts.map((x:Row,i:number)=>x.offline===offline&&button('استعادة '+x.cart[0].title,async()=>{
       await save({...db,drafts:db.drafts.filter((y:Row)=>x!==y)});change(x.cart)
     },false,String(i)))}
     {!offline&&<>
       {input('extra','حسم الفاتورة بالليرة',true)}
       {input('wire','مبلغ شام كاش المؤكد',true)}
       {input('ref','مرجع التحويل')}
       {input('why','سبب الاستثناء عند الحاجة')}
     </>}
     {input('received','النقد المستلم لحساب الباقي',true)}
     {button('مراجعة المبلغ والباقي',async()=>{
       const p=cash(total(),offline?'':field('wire'),field('received'),field('ref'))
       if(offline)offlineSale(db.snapshot,lines,uuid.v4(),Date.now())
       const net=offline?display(total()):(await api.call('sales/quote',{lines,invoice_discount:value('extra')})).net_total
       tell('الصافي '+net+' · الباقي '+p.change+' ل.س')
     })}
     {!offline&&!!cart.length&&<Finance api={api} owner={owner} manager={manager} grants={grants} done={reset} cart={()=>{
       if(field('wire')||field('ref'))throw Error('احذف بيانات التحويل قبل البيع الآجل أو التبديل')
       if(!till.id||till.closed)throw Error('افتح الصندوق أولاً')
       return {lines,net:total(),invoice_discount:value('extra'),till_id:till.id,reason:field('why')}
     }}/>}
     {!!cart.length&&button(offline?'تسجيل بيع نقدي مؤقت':'تأكيد البيع المدفوع بالكامل',checkout,true)}
   </>}
   {page==='الصندوق'&&can('cashbox')&&<>
     <Text style={s.note}>المتوقع {till.expected??'—'} · شام كاش {till.sham_cash??'—'} · الفرق {till.difference??'—'}</Text>
     {input('money',till.closed?'رصيد الافتتاح':'مبلغ الحركة',true)}
     {till.closed?button('فتح الصندوق المشترك',()=>drawer('open',{opening:value('money')})):<>
       {input('reason','سبب الحركة أو فرق الجرد')}
       {['deposit','withdrawal'].map(kind=>button(kind==='deposit'?'إيداع':'سحب',()=>drawer('movements',{kind,amount:value('money'),reason:field('reason'),till_id:till.id})))}
       {input('counted','النقد المعدود للإغلاق',true)}
       {!!field('counted')&&button('تأكيد إغلاق الصندوق للجميع',()=>drawer('close',{counted:value('counted'),reason:field('reason'),till_id:till.id}))}
     </>}
     {till.entries?.map((e:Row,i:number)=><Text key={i} style={s.text}>{e.at} · {e.method} · {e.amount} · {e.reason} · {e.actor}</Text>)}
   </>}
   {page==='الحسومات'&&manager&&<>
     {input('cap','الحد الجديد ٪',true)}{input('policy','سبب التعديل')}
     {info.employees?.map((x:Row)=>button(x.identifier+' · '+x.percent+'٪ '+(x.enabled?'':'صلاحية الحسم معطلة')+' · تطبيق الحد',async()=>{
       await api.call('discounts',{employee_id:String(x.employee_id),percent:display(amount(field('cap'))),reason:field('policy')},'PUT')
       patch({employees:(await api.call('discounts')).items});tell('حُفظ الحد')
     },false,String(x.employee_id)))}
   </>}
   {page==='التسعير'&&<>
     {input('cost','تكلفة القطعة',true)}{input('rate','النسبة ٪',true)}
     {['markup','margin'].map(mode=>button(mode==='markup'?'إضافة إلى التكلفة':'هامش من سعر البيع',async()=>{
       const r=await api.call('pricing/preview',{unit_cost:value('cost'),rate:value('rate'),mode})
       tell('سعر المفرق المقترح '+r.sale_price+' ل.س')
     }))}
   </>}
   {page==='الفواتير'&&<>
     {input('number','رقم الفاتورة')}
     {button('بحث وعرض المبيعات',async()=>patch({sales:(await api.call('sales?number='+encodeURIComponent(field('number')))).items}))}
     {button('ملخص المبيعات',async()=>patch({summary:await api.call('sales/summary')}))}
     {info.summary&&<Text style={s.note}>{info.summary.count} فاتورة · {info.summary.net_sales} ل.س {info.summary.top_items?.map((x:Row)=>x.name+' × '+x.qty).join('، ')}</Text>}
     {info.detail&&<>
       <Text style={s.note}>فاتورة {info.detail.invoice.number} · {info.detail.invoice.total} ل.س</Text>
       {info.detail.lines?.map((x:Row)=><Text key={x.id} style={s.text}>{title(x.variant_id)} × {x.qty} · {x.line_net}</Text>)}
       {can('export')&&button('حفظ PDF على الجهاز',download)}
       {can('export')&&button('مشاركة ملخص نصي',()=>Share.share({message:'فاتورة '+info.detail.invoice.number+' بمبلغ '+info.detail.invoice.total+' ل.س'}))}
     </>}
     {info.sales?.map((x:Row)=>button(x.sold_at+' · '+x.net_total,async()=>patch({detail:await api.call('sales/'+x.id)}),false,x.id))}
   </>}
   {page==='المزامنة'&&<>
     {db.pending.map((x:Row)=><Text key={x.operation_id} style={s.note}>مؤقت · {x.operation_id} · {x.payload.payments[0].amount}</Text>)}
     {db.receipts?.map((x:Row)=><Text key={x.operation_id} style={s.text}>{x.operation_id} · فاتورة {x.invoice.number}</Text>)}
     {db.conflicts.map((x:Row)=><Text key={x.operation_id} style={s.note}>راجع المدير · {x.operation_id} · {x.code}</Text>)}
     {manager&&<>
       {input('whyReview','سبب التعارض')}{input('decision','الإجراء المتخذ بعد المراجعة')}
       {info.reviews?.filter((x:Row)=>x.status==='open').map((x:Row)=>button(x.operation_id+' · '+x.reason_code+' · إغلاق المراجعة دون إنشاء بيع',async()=>{
         await api.call('sync/conflicts/'+x.id+'/resolve',{reason:field('whyReview'),resolution:field('decision')})
         patch({reviews:(await api.call('sync/conflicts')).items})
       },false,x.id))}
     </>}
   </>}
 </View>
}
const s=StyleSheet.create({
 stack:{gap:10},wrap:{flexDirection:'row',flexWrap:'wrap',gap:8},
 text:{fontSize:16,color:brand.ink,textAlign:'right'},
 note:{fontSize:17,fontWeight:'bold',textAlign:'right',padding:12,color:brand.primary,backgroundColor:brand.customerBackground,borderRadius:theme.radius.card},
 input:{minHeight:theme.buttonMinHeight,borderWidth:1,borderColor:theme.colors.outline,borderRadius:theme.radius.input,padding:10,textAlign:'right',color:brand.ink},
 button:{maxWidth:'100%',minWidth:theme.touchMin,backgroundColor:brand.surface,minHeight:theme.buttonMinHeight,borderWidth:1,borderColor:brand.primary,borderRadius:theme.radius.input,padding:12,justifyContent:'center'}
})
