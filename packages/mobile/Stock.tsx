import {book} from './retail'
import * as vault from 'expo-secure-store'
import React,{useEffect,useRef,useState} from 'react'
import {View,Text,TextInput,Pressable,StyleSheet,Image} from 'react-native'
import {getDocumentAsync} from 'expo-document-picker'
import {uuid} from 'expo-modules-core'
import Catalog from './Catalog'
import {client} from './client'
import {addRow,whole,normalizeNumber,seriesSize,PurchaseRow} from './purchasing'
import brand from '../../assets/brand/tokens.json'
import theme from '../ui/theme.json'

type Props={api:ReturnType<typeof client>,owner:string,manager:boolean,grants:string[]}
type Data=Record<string,any>
const titles:Record<string,string>={balance:'الأرصدة',purchase:'شراء جديد',invoices:'فواتير الموردين',supplier:'الموردون',transfer:'نقل داخلي',count:'الجرد والتالف',devices:'حصص الأجهزة',threshold:'حدود التنبيه',policy:'طريقة التكلفة',log:'سجل الحركات'}
const methods:Record<string,string>={fifo:'الأقدم أولاً',average:'المتوسط المرجّح',manual:'تحديد الدفعة يدوياً'}
const status:Record<string,string>={draft:'مسودة',partial:'استلام جزئي',received:'مستلمة',submitted:'بانتظار الاعتماد',approved:'معتمد',rejected:'مرفوض'}
const actions:Record<string,string>={receipt:'استلام',transfer:'نقل',sale:'بيع',return:'إرجاع',count:'جرد',supplier_return:'مرتجع للمورد'}
export default function Stock(props:Props){
 const {api,manager,grants}=props
 const can=(k:string)=>manager||grants.includes(k)
 const purchase=can('purchase')&&can('cost')
 const [tab,setTab]=useState('balance'),[busy,setBusy]=useState(false),[note,setNote]=useState('')
 const [lists,setLists]=useState<Record<string,Data[]>>({}),[detail,setDetail]=useState<Data>(),[ledger,setLedger]=useState<Data[]>([])
 const [series,setSeries]=useState(false),[weighted,setWeighted]=useState(false),[byValue,setByValue]=useState(false)
 const [lines,setLines]=useState<PurchaseRow[]>([]),[estimate,setEstimate]=useState<Data>(),[editing,setEditing]=useState(false)
 const [form,setForm]=useState<Record<string,string>>({}),[counted,setCounted]=useState<Record<string,Data>>({})
 const [policy,setPolicy]=useState(''),[full,setFull]=useState(false)
 const running=useRef(false),retry=useRef({key:'',signature:''})
 const val=(k:string)=>form[k]??''
 const set=(k:string,x:string)=>{setForm(f=>({...f,[k]:x}));setEstimate(undefined)}
 const get=(k:string)=>lists[k]??[]
 const locations=get('locations').filter(x=>!x.parent_id)
 const loc=val('site')||locations[0]?.id
 const other=locations.find(x=>x.id!==loc)
 const location=(id:string)=>locations.find(x=>x.id===id)?.label??''
 const sku=(id:string)=>get('variants').find(x=>x.id===id)?.sku??id.slice(-6)
 const name=(id:string)=>get('products').find(x=>x.id===id)?.name??''

 const rows=get('variants').filter(x=>x.active&&[x.sku,name(x.product_id),...Object.values(x.attributes)].join(' ').toLowerCase().includes(val('q').toLowerCase()))
 const variant=val('variant')
 async function run(task:()=>unknown){
   if(running.current)return
   running.current=true;setBusy(true);setNote('')
   try{await task()}catch(e){setNote(e instanceof Error?e.message:'تعذر التنفيذ')}
   finally{running.current=false;setBusy(false)}
 }
 async function all(path:string){
   let cursor='',items:Data[]=[]
   do{
     const p=await api.call(path+(cursor?'?cursor='+cursor:''))
     items.push(...p.items);cursor=p.next_cursor
   }while(cursor)
   return items
 }
 async function write(path:string,data:object,verb='POST'){
   const signature=JSON.stringify([path,verb,data])
   if(retry.current.signature!==signature)retry.current={key:uuid.v4(),signature}
   const result=await api.call(path,data,verb,true,true,retry.current.key)
   retry.current={key:'',signature:''}
   return result
 }
 async function load(t:string){
   const paths:Record<string,string>={locations:'locations',variants:'variants',products:'products'}
   if(t==='balance'||t==='transfer'||t==='threshold')paths.balance='inventory/balances'
   if(['purchase','invoices','supplier'].includes(t))paths.suppliers='suppliers'
   if(t==='invoices')paths.purchases='purchases'
   if(t==='log')paths.log='inventory/movements'
   if(t==='count'){
     paths.counts='inventory/counts'
     if(can('cost'))paths.lots='inventory/lots'
   }
   if(t==='threshold'||(t==='balance'&&can('inventory')))paths.min='inventory/thresholds'
   if(t==='balance'&&manager)paths.notices='me/notifications'
   if(t==='devices'){
     paths.allocations='inventory/allocations'
     if(manager)paths.devices='devices'
   }
   if(t==='policy')setPolicy((await api.call('inventory/cost-policy')).method)
   const result=await Promise.all(Object.entries(paths).map(async([k,p])=>[k,await all(p)]))
   setLists(Object.fromEntries(result))
 }
 async function open(t:string){
   setForm({});setTab(t);setDetail(undefined);setCounted({});setLists({});setLedger([]);setEstimate(undefined)
   await load(t)
 }
 useEffect(()=>{void run(()=>load('balance'))},[])
 function btn(title:string,fn:()=>unknown,on=false,id=title){
   return <Pressable key={id} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled:busy,busy}} disabled={busy} style={({pressed})=>[s.btn,on&&s.primary,pressed&&{backgroundColor:on?theme.colors.pressed:brand.rose},busy&&{opacity:0.65}]} onPress={()=>void run(fn)}>
    <Text style={[s.txt,{textAlign:'center',color:on?brand.surface:brand.primary}]}>{title}</Text>
   </Pressable>
 }
 function field(k:string,title:string,numeric=false){
   return <View><Text style={s.txt}>{title}</Text><TextInput style={s.input} accessibilityLabel={title} editable={!busy} value={val(k)} keyboardType={numeric?'decimal-pad':'default'} onChangeText={x=>set(k,x)}/></View>
 }
 function sites(){return <View style={s.stack}>{locations.map(x=>btn(x.label,()=>set('site',x.id),x.id===loc,x.id))}</View>}
 function picker(){return <>
    {field('q','البحث بالرمز أو المنتج أو المقاس')}
    {rows.slice(0,20).map(x=>btn([name(x.product_id),x.sku,...Object.values(x.attributes)].join(' · '),()=>set('variant',x.id),variant===x.id,x.id))}
    {rows.length>20&&<Text style={s.txt}>ضيّق البحث لعرض نتائج أخرى</Text>}
    {!!variant&&<Text style={s.txt}>المحدد · {sku(variant)}</Text>}
 </>}
 function draft(){
   if(!lines.length)throw Error('أضف بنداً للفاتورة')
   return {lines,mode:series?'series':'piece',packs:series?whole(val('packs')):1,
     ...(series?{pack_price:normalizeNumber(val('packPrice'))}:{}),
     series_basis:weighted?'value':'quantity',shipping:normalizeNumber(val('shipping'))||'0',shipping_basis:byValue?'value':'quantity'}
 }
 async function file(excel:boolean){
   const pick=await getDocumentAsync({type:excel?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'image/*',copyToCacheDirectory:true})
   if(pick.canceled)return
   const x=pick.assets[0],data=new FormData()
   data.append('file',{uri:x.uri,name:x.name,type:x.mimeType??'application/octet-stream'} as any)
   return data
 }
 async function invoice(id:string){
   const path='purchases/'+id
   const result=await api.call(path)
   setLedger(await all(path+'/ledger'));setDetail(result);setForm({})
 }
 const current=detail?.purchase
 const path='purchases/'+current?.id
 const count=detail?.count
 const countPath='inventory/counts/'+count?.id
 async function readCount(id:string){
   const x=await api.call('inventory/counts/'+id)
   setDetail(x)
   setCounted(Object.fromEntries(x.lines.filter((l:Data)=>l.counted_qty!==undefined).map((l:Data)=>[l.variant_id,{variant_id:l.variant_id,counted_qty:l.counted_qty,reason:l.reason??''}])))
 }
 const tabs=['balance','log',...(purchase?['purchase','invoices','supplier']:[]),...(can('transfer')?['transfer']:[]),...(can('inventory')?['count','threshold']:[]),'devices',...(manager?['policy']:[])]
 if(editing)return <>{btn('الرجوع للفاتورة وتحديث المنتجات',async()=>{setEditing(false);await load('purchase')})}<Catalog {...props}/></>
 return <View style={s.stack}>
   <View style={s.wrap}>{tabs.map(k=>btn(titles[k],()=>open(k),tab===k))}</View>
   <Text style={s.title}>{titles[tab]}</Text>
   {(note||busy)&&<Text style={s.info} accessibilityLiveRegion="polite">{busy?'جارٍ التنفيذ…':note}</Text>}
   {tab==='balance'&&<>
     {field('q','بحث بالاسم أو الرمز')}
     {get('notices').filter(x=>['low_stock','goods_received'].includes(x.event)&&!x.seen).map(x=>
       btn((x.event==='low_stock'?'تنبيه انخفاض مخزون · ':'وصول بضاعة · ')+new Date(x.created).toLocaleString('ar-SY')+' · تعليم كمقروء',async()=>{
         await write('me/notifications/'+x.id+'/read',{});await load('balance')
       },false,String(x.id)))}
     {get('balance').filter(x=>get('min').some(t=>t.variant_id===x.variant_id&&t.location_id===x.location_id&&x.available_qty<=t.min_qty)).map(x=>
       <Text style={s.info} key={x.variant_id+x.location_id}>مخزون منخفض · {sku(x.variant_id)} · {location(x.location_id)} · {x.available_qty}</Text>)}
     {get('balance').filter(x=>rows.some(r=>r.id===x.variant_id)).map(x=><View key={x.variant_id+x.location_id} style={s.card}>
       <Text style={s.title}>{sku(x.variant_id)} · {location(x.location_id)}</Text>
       <Text style={s.txt}>فعلي {x.sellable_qty} · محجوز {x.held_qty} · مخصص {x.allocated_qty}</Text>
       <Text style={s.txt}>متاح للبيع {x.available_qty}</Text>
     </View>)}
   </>}
   {tab==='supplier'&&<>
     {field('name','اسم المورد')}{field('phone','التواصل')}{field('address','العنوان')}
     {btn('إضافة المورد',async()=>{await write('suppliers',{name:val('name'),contact:val('phone'),address:val('address')});await open(tab)},true)}
     {get('suppliers').map(x=><Text key={x.id} style={s.card}>{x.name} · {x.contact} · {x.address}{'\n'}الرصيد المستحق {x.balance} ل.س</Text>)}
   </>}
   {tab==='purchase'&&<>
     {!get('suppliers').length&&<Text style={s.info}>أضف مورداً من قسم الموردين أولاً</Text>}
     {get('suppliers').map(x=>btn(x.name,()=>set('supplier',x.id),x.id===val('supplier'),x.id))}
     {field('ref','رقم فاتورة المورد')}
     {btn('بالقطعة',()=>{setSeries(false);setEstimate(undefined)},!series)}
     {btn('بالسيري',()=>{setSeries(true);setEstimate(undefined)},series)}
     {series&&<>
       {field('packs','عدد السيريات',true)}{field('packPrice','سعر السيري الواحد ل.س',true)}
       {btn(weighted?'التوزيع بنسبة القيمة · اضغط للتساوي':'بالتساوي لكل قطعة · اضغط للترجيح',()=>{setWeighted(!weighted);setEstimate(undefined)})}
     </>}
     {picker()}
     {can('catalog')&&btn('إنشاء منتج دون فقد البنود',()=>setEditing(true))}
     {field('qty',series?'عدد هذا المقاس في السيري الواحد':'عدد القطع',true)}
     {(!series||weighted)&&field('cost',series?'قيمة ترجيح القطعة':'تكلفة القطعة ل.س',true)}
     {btn('إضافة البند',()=>{setLines(addRow(lines,variant,val('qty'),series&&!weighted?'':val('cost'),series&&!weighted));set('qty','');set('cost','')})}
     {!lines.length&&btn('معاينة بنود ملف Excel',async()=>{const f=await file(true);if(f){const data=await write('purchases/import',f);setLines(data.lines);setSeries(false)}})}
     {lines.map(x=>btn(sku(x.variant_id)+' × '+x.ordered_qty+' · حذف البند',()=>{setLines(lines.filter(i=>i!==x));setEstimate(undefined)},false,x.variant_id))}
     {field('shipping','النقل والشحن ل.س',true)}
     {btn(byValue?'النقل حسب القيمة · اضغط للتبديل':'النقل حسب العدد · اضغط للتبديل',()=>{setByValue(!byValue);setEstimate(undefined)})}
     {btn('احتساب التكلفة',async()=>{const data=draft();setEstimate({...await write('purchases/quote',data),invoice_at:new Date().toISOString(),quantity:seriesSize(lines,String(data.packs))})},true)}
     {estimate&&<View style={s.card}>
       <Text style={s.title}>{estimate.quantity} قطعة · {estimate.landed} ل.س</Text>
       <Text style={s.txt}>البضاعة {estimate.total} · النقل {estimate.shipping}</Text>
       {estimate.lines.map((l:Data)=><Text style={s.txt} key={l.id}>{sku(l.variant_id)} × {l.ordered_qty} · تكلفة البند {l.landed} · الوحدة {l.unit_cost}{l.extra_units?' مع تسوية الكسور':''}</Text>)}
       {btn('حفظ مسودة دون زيادة الرصيد',async()=>{
          if(!val('supplier'))throw Error('اختر المورد')
          const result=await write('purchases',{...draft(),supplier_id:val('supplier'),external_ref:val('ref'),invoice_at:estimate.invoice_at})
          setLines([]);await open('invoices');await invoice(result.purchase.id)
       },true)}
     </View>}
   </>}
   {tab==='invoices'&&<>
     {!current&&get('purchases').slice().reverse().map(x=>btn(x.external_ref+' · '+status[x.status]+' · '+x.total+' ل.س',()=>invoice(x.id),false,x.id))}
     {current&&<>
       <Text style={s.title}>{current.external_ref} · {status[current.status]}</Text>
       <Text style={s.txt}>البضاعة {current.total} · الشحن {current.shipping} · المسدد {current.paid} · المستحق {current.due} · رصيد لنا {current.credit}</Text>
       {current.has_attachment?<Image style={{height:220}} resizeMode="contain" source={api.attachment(current.id)}/>:btn('إرفاق صورة الفاتورة',async()=>{const f=await file(false);if(f){await write(path+'/attachment',f);await invoice(current.id)}})}
       {sites()}
       {detail?.lines.map((l:Data)=><View key={l.id} style={s.card}>
         <Text style={s.txt}>{sku(l.variant_id)} · استلام {l.received_qty} من {l.ordered_qty} · مرتجع {l.returned_qty??0}</Text>
         {l.received_qty<l.ordered_qty&&can('receive')&&field(l.id,'الكمية المستلمة الآن',true)}
         {l.received_qty>0&&can('finance')&&can('transfer')&&btn('اختيار للرد للمورد',()=>set('line',l.id),l.id===val('line'))}
       </View>)}
       {current.status!=='received'&&can('receive')&&btn('اعتماد الاستلام الفعلي',async()=>{
          const receipt=detail?.lines.filter((x:Data)=>val(x.id)).map((x:Data)=>({purchase_line_id:x.id,location_id:loc,qty:whole(val(x.id))}))
          if(!receipt.length)throw Error('حدد الكمية المستلمة')
          await write(path+'/receipts',{lines:receipt});await invoice(current.id)
       },true)}
       {can('finance')&&<>
         {field('reference','مرجع العملية الفريد')}
         {field('payment','دفعة نقدية للمورد ل.س',true)}
         {btn('تأكيد دفع المبلغ',async()=>{await write(path+'/payments',{amount:normalizeNumber(val('payment')),reference:val('reference')});await invoice(current.id)})}
         {!!val('line')&&<>
           {field('returned','كمية الإرجاع',true)}{field('reason','سبب الرد')}
           {btn('اعتماد مرتجع المورد',async()=>{await write(path+'/returns',{purchase_line_id:val('line'),location_id:loc,qty:whole(val('returned')),reason:val('reason'),reference:val('reference')});await invoice(current.id)})}
         </>}
       </>}
       {ledger.map(l=><Text style={s.txt} key={l.id}>{l.kind==='payment'?'دفعة':'مرتجع'} · {l.details.reference} · {l.amount}</Text>)}
       {btn('كل الفواتير',()=>open(tab))}
     </>}
   </>}
   {['transfer','threshold'].includes(tab)&&<>
     {picker()}{sites()}{field('qty',tab==='transfer'?'الكمية المنقولة':'حد التنبيه',true)}
     {tab==='transfer'?btn('تأكيد النقل إلى '+(other?.label??''),async()=>{
       await write('inventory/transfers',{source_id:loc,destination_id:other?.id,lines:[{variant_id:variant,qty:whole(val('qty'))}]});await open('balance')
     },true):<>
       {btn('حفظ الحد',async()=>{await write('inventory/thresholds/'+variant+'/'+loc,{min_qty:whole(val('qty'),true)},'PUT');await open(tab)},true)}
       {get('min').map(x=><Text style={s.txt} key={x.variant_id+x.location_id}>{sku(x.variant_id)} · {location(x.location_id)} · {x.min_qty}</Text>)}
     </>}
   </>}
   {tab==='log'&&get('log').slice().reverse().map(x=><Text style={s.card} key={x.id}>{sku(x.variant_id)} · {location(x.location_id)} · {actions[x.kind]??'حركة'} · {x.delta}{'\n'}{new Date(x.at).toLocaleString('ar-SY')}</Text>)}
   {tab==='policy'&&<>
      <Text style={s.txt}>الحالية · {methods[policy]}</Text>
      {Object.keys(methods).map(x=>btn(methods[x],()=>set('method',x),val('method')===x))}
      {field('reason','سبب تغيير الطريقة')}
      {btn('تطبيق على الحركات الجديدة',async()=>{await write('inventory/cost-policy',{method:val('method'),reason:val('reason')},'PUT');await open(tab)},true)}
   </>}
   {tab==='count'&&<>
    {!count?<>{sites()}{btn(full?'جرد كامل · تبديل':'جرد جزئي · تبديل',()=>setFull(!full))}
     {btn('بدء الجرد',async()=>{const x=await write('inventory/counts',{location_id:loc,scope:full?'full':'partial'});await readCount(x.count.id)},true)}
     {get('counts').slice().reverse().map(x=>btn(location(x.location_id)+' · '+status[x.status]+' · '+new Date(x.started_at).toLocaleString('ar-SY'),()=>readCount(x.id),false,x.id))}
    </>:<>
      <Text style={s.title}>{location(count.location_id)} · {status[count.status]}</Text>
      {count.status==='draft'&&<>
        {picker()}{field('actual','العدد الفعلي الصالح للبيع',true)}{field('reason','سبب الفرق مثل تلف أو فقدان')}
        {get('lots').filter(x=>x.variant_id===variant&&x.location_id===count.location_id).map(x=>btn('دفعة الزيادة '+x.id.slice(-5)+' · '+x.cost,()=>set('lot',x.id),val('lot')===x.id,x.id))}
        {btn('تثبيت العدّ محلياً',()=>{if(!variant)throw Error('اختر المنتج');setCounted({...counted,[variant]:{variant_id:variant,counted_qty:whole(val('actual'),true),reason:val('reason'),...(val('lot')?{lot_id:val('lot')}:{})}});set('actual','');set('lot','')})}
        {btn('حفظ العدّ وإرساله للموافقة',async()=>{
          const saved=await write(countPath+'/lines',{expected_version:count.version,lines:Object.values(counted)},'PUT')
          await write(countPath+'/submit',{expected_version:saved.count.version});await readCount(count.id)
        },true)}
      </>}
      {detail?.lines.map((l:Data)=><Text key={l.variant_id} style={s.txt}>{sku(l.variant_id)} · المتوقع {l.expected_qty} · الفعلي {counted[l.variant_id]?.counted_qty??'—'} {counted[l.variant_id]?.reason}</Text>)}
      {count.status==='submitted'&&can('adjust')&&<>
        {field('decision','سبب القرار')}
        {[true,false].map(approve=>btn(approve?'اعتماد وتسوية الفروقات':'رفض الجرد',async()=>{
          await write(countPath+'/decision',{approve,reason:val('decision'),expected_version:count.version});await open(tab)
        },approve))}
      </>}
      {btn('قائمة الجرد',()=>open(tab))}
    </>}
   </>}
   {tab==='devices'&&<>
      {can('allocate')&&<>
        {picker()}{sites()}
        {!manager&&field('device','معرّف جهاز الموظف المخوّل')}
        {get('devices').filter(x=>!x.revoked_at).map(x=>btn('جهاز '+x.id.slice(-8)+' · حساب '+x.user_id.slice(-8),()=>set('device',x.id),x.id===val('device'),x.id))}
        {field('qty','كمية الحصة',true)}
        {btn('تخصيص كمية للجهاز',async()=>{await write('inventory/allocations',{device_id:val('device'),variant_id:variant,location_id:loc,qty:whole(val('qty'))});await open(tab)},true)}
      </>}
      {get('allocations').filter(x=>x.status==='active').map(x=><View style={s.card} key={x.id}>
        <Text style={s.txt}>{sku(x.variant_id)} · {location(x.location_id)} · {x.allocated_qty} · جهاز {x.device_id.slice(-8)}</Text>
        {x.device_id===api.device()&&btn('إقرار عدم وجود مبيعات معلّقة',async()=>{const local=book(vault,props.owner+'.'+api.device())
          const saved=await local.read()
          if(saved.pending.length)throw Error('زامن المبيعات أولاً')
          if(saved.snapshot){
            saved.snapshot.allocations=saved.snapshot.allocations.filter((q:Data)=>q.id!==x.id)
            await local.write(saved)
          }
          const a=await write('inventory/allocations/'+x.id+'/ack',{});set('ack'+x.id,a.device_ack_id)})}
        {!!val('ack'+x.id)&&<Text selectable style={s.txt}>{val('ack'+x.id)}</Text>}
        {can('allocate')&&<>{field('ack'+x.id,'معرّف إقرار الجهاز')}{field('why'+x.id,'سبب التسوية')}
         {btn('تسوية وتحرير الحصة',async()=>{await write('inventory/allocations/'+x.id+'/reconcile',{device_ack_id:val('ack'+x.id),reason:val('why'+x.id)});await open(tab)})}
        </>}
      </View>)}
   </>}
   {!!note&&<Text accessibilityLiveRegion="polite" style={s.info}>{note}</Text>}
 </View>
}
const s=StyleSheet.create({
 stack:{gap:12},wrap:{flexDirection:'row',flexWrap:'wrap',gap:8},card:{padding:12,borderRadius:theme.radius.card,backgroundColor:brand.customerBackground,gap:8,textAlign:'right',fontSize:16,color:brand.ink},
 txt:{textAlign:'right',fontSize:16,lineHeight:26,color:brand.ink},title:{textAlign:'right',fontSize:20,fontWeight:'700',color:brand.ink},
 input:{minHeight:theme.buttonMinHeight,borderWidth:1,borderColor:theme.colors.outline,borderRadius:theme.radius.input,padding:10,textAlign:'right',color:brand.ink,fontSize:16},
 btn:{maxWidth:'100%',minWidth:theme.touchMin,backgroundColor:brand.surface,minHeight:theme.buttonMinHeight,borderWidth:1,borderColor:brand.primary,borderRadius:theme.radius.input,padding:10,justifyContent:'center'},
 primary:{backgroundColor:brand.primary},info:{padding:12,textAlign:'right',color:brand.ink,backgroundColor:brand.rose}
})
