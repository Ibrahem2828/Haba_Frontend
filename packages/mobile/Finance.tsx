import {definitiveFailure} from './retry'
import React,{useEffect,useRef,useState} from 'react'
import {View,Text,Pressable,TextInput,StyleSheet,Alert} from 'react-native'
import * as vault from 'expo-secure-store'
import {uuid} from 'expo-modules-core'
import {amount,display,book,Row} from './retail'
import {schedule} from './plan'
import {client} from './client'
import brand from '../../assets/brand/tokens.json'
import theme from '../ui/theme.json'

type Props={api:ReturnType<typeof client>,owner:string,manager:boolean,grants:string[],
 cart?:()=>Row,done?:()=>void}
const names:Record<string,string>={cash:'النقد',expense:'المصاريف',inventory:'المخزون',cogs:'تكلفة المبيعات',
 sales:'المبيعات',receivable:'ذمم الزبائن',returns:'المرتجعات',payable:'ذمم الموردين',drawing:'مسحوبات المالك',
 exchange:'التبديل',clearing:'تسوية الصندوق',damage:'التالف والعجز',gain:'زيادة الجرد',sham_cash:'شام كاش',
 supplier_funds:'دفعات الموردين',freight_due:'مصاريف الشراء المستحقة'}
export default function Finance({api,owner,manager,grants,cart,done}:Props){
 const can=(k:string)=>manager||grants.includes(k)
 const [fields,edit]=useState<Row>({})
 const [data,patch]=useState<Row>({})
 const [tab,go]=useState('')
 const [notice,tell]=useState('')
 const [pending,hold]=useState<Row|null>(null)
 const [busy,wait]=useState(false)
 const lock=useRef(false)
 const ledger=book(vault,'finance.'+owner+'.'+api.device())
 const get=(k:string)=>fields[k]??''
 const set=(k:string,v:string)=>edit(f=>({...f,[k]:v}))
 const update=(x:Row)=>patch(old=>({...old,...x}))
 const money=(k:string)=>display(amount(get(k)))
 const number=(k:string)=>amount(get(k))/100
 const call=(action:string,body:Row={})=>api.call('finance/'+action,body)
 const settings=data.settings??{}
 const policy=settings.policy??{}
 const till_id=settings.till_id
 const tabs=cart?[...(can('credit')?['بيع بالدين']:[]),...(can('returns')?['تبديل']:[])]:
   [...(can('credit')?['الذمم']:[]),...(can('returns')?['إرجاع']:[]),
    ...(can('finance')?['مصروف','الأرباح']:[]),...(manager?['التالف','سحب شخصي','التفويض','السياسة']:[])]
 async function run(action:()=>any){
   if(lock.current)return
   lock.current=true;wait(true);tell('')
   try{await action()}catch(e){tell(e instanceof Error?e.message:'تعذرت العملية')}
   finally{lock.current=false;wait(false)}
 }
 async function load(){
   const state=await ledger.read()
   hold(state.request??null)
   const settings=await call('settings')
   update({settings})
   if(!cart&&can('credit'))update({debts:(await call('debts')).items})
 }
 useEffect(()=>{void run(load)},[])
 function btn(title:string,action:()=>any,selected=false,key=title){
   return <Pressable key={key} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled:busy,busy}} disabled={busy} style={({pressed})=>[s.btn,selected&&s.selected,pressed&&{backgroundColor:selected?theme.colors.pressed:brand.rose},busy&&{opacity:0.65}]} onPress={()=>run(action)}>
     <Text style={[s.text,selected&&{color:brand.customerBackground}]}>{title}</Text>
   </Pressable>
 }
 function input(k:string,title:string,numeric=false){
   return <View key={k}><Text style={s.text}>{title}</Text>
    <TextInput value={get(k)} style={s.input} editable={!busy} accessibilityLabel={title}
     keyboardType={numeric?'decimal-pad':'default'} onChangeText={v=>set(k,v)}/></View>
 }
 async function submit(request:Row){
   const {action,body,key}=request
   await ledger.write({request});hold(request)
   let r
   try{r=await api.call('finance/'+action,body,'POST',true,true,key)}
   catch(e:any){
     if(definitiveFailure(e.status)){
       await ledger.write({});hold(null)
     }
     throw e
   }
   await ledger.write({});hold(null)
   const message=r.invoice?'فاتورة '+r.invoice.number+' · الدين '+r.due:
     r.refund!==undefined?'رد نقدي '+r.refund+' · تخفيض الدين '+r.reduced+' · تحصيل '+r.received+(r.replacement?' · البديل '+r.replacement:''):
     r.due!==undefined?'الرصيد المتبقي '+r.due:'تم الحفظ'
   edit({});patch({});go('')
   if(action==='credit'||(action==='return'&&body.lines))done?.()
   Alert.alert('تمت العملية',message)
   await load()
 }
 async function confirm(action:string,body:Row,summary:string){
   if((await ledger.read()).request)throw Error('تحقق من العملية المعلقة أولاً')
   const yes=await new Promise<boolean>(resolve=>Alert.alert('مراجعة العملية',summary,[
     {text:'إلغاء',onPress:()=>resolve(false)},{text:'تأكيد',onPress:()=>resolve(true)}],{cancelable:false}))
   if(yes)await submit({action,body,key:uuid.v4()})
 }
 function plan(){
   const sale=cart!()
   if(!till_id||sale.till_id!==till_id)throw Error('تغيّر الصندوق، حدّث نقطة البيع أولاً')
   const down=amount(get('down')||'0')
   const rows=schedule(sale.net-down,get('first'),number('count'))
   const {net,...payload}=sale
   return {body:{...payload,phone:get('phone'),down:display(down),plan:rows},
      summary:get('phone')+' · صافي '+display(net)+' · نقداً '+display(down)+' · دين '+display(net-down)+' ل.س\n'+rows.map(x=>x.date+' · '+x.amount).join('\n')}
 }
 async function lookup(number:string){
   const r=await call('lookup',{number})
   update({invoice:r});set('line','')
 }
 function reverse(){
   const line=data.invoice.lines.find((x:Row)=>x.id===get('line'))
   if(!line)throw Error('اختر القطعة')
   const qty=number('qty')
   if(!Number.isInteger(qty)||qty<1||qty>line.remaining)throw Error('تحقق من الكمية')
   const replacement=cart?.()
   if(!till_id||(replacement&&replacement.till_id!==till_id))throw Error('تغيّر الصندوق، حدّث نقطة البيع أولاً')
   if(replacement&&(!Number.isSafeInteger(replacement.net)||replacement.net<=0))throw Error('تحقق من مبلغ التبديل والحسم')
   if(replacement&&(replacement.lines.length!==1||replacement.lines[0].qty!==qty))throw Error('اختر بنداً بديلاً بنفس الكمية')
   const diff=(replacement?.net??0)-amount(line.price)*qty
   return confirm('return',{till_id,number:data.invoice.number,line_id:line.id,qty,reason:get('reason'),
     sellable:!get('damaged'),override:!!get('override'),...(replacement?{lines:replacement.lines,invoice_discount:replacement.invoice_discount}:{})},
     data.invoice.number+' · '+line.name+' × '+qty+' · '+(get('damaged')?'تالف':'صالح')+'\n'+
     (diff===0?'تبديل دون فرق نقدي':(diff>0?'تحصيل نقدي ':'يخصم من الدين ثم يرد الباقي ')+display(Math.abs(diff))+' ل.س'))
 }
 if(!tabs.length)return null
 const report=data.report
 return <View style={s.stack}>
   {!!pending&&btn('استكمال الطلب المعلّق بنفس المعرّف',()=>submit(pending),true)}
   {!pending&&<View style={s.wrap}>{tabs.map(p=>btn(p,async()=>{
     go(tab===p?'':p);edit({});patch({});await load()
     if(p==='التالف')update({damaged:(await call('damaged')).items})
   },p===tab))}</View>}
   {!!notice&&<Text accessibilityLiveRegion="polite" style={s.note}>{notice}</Text>}
   {busy&&<Text style={s.text}>جارٍ التحقق…</Text>}
   {!pending&&!!tab&&!!data.settings&&<>
   {tab==='بيع بالدين'&&<>
     {input('phone','هاتف الزبون المعتمد')}{input('down','دفعة نقدية أولى اختيارية',true)}
     {input('first','أول استحقاق YYYY-MM-DD')}{input('count','عدد الأقساط الشهرية',true)}
     {btn('مراجعة جدول السداد',()=>{const p=plan();return confirm('credit',p.body,p.summary)},true)}
   </>}
   {(tab==='إرجاع'||tab==='تبديل')&&<>
     <Text style={s.note}>الإرجاع خلال {policy.minutes} دقيقة · التبديل خلال {policy.hours} ساعة</Text>
     {input('phone','البحث برقم الزبون للفواتير المرتبطة')}
     {btn('عرض الفواتير',async()=>update({numbers:(await call('lookup',{phone:get('phone')})).numbers,invoice:null}))}
     {data.numbers?.map((n:string)=>btn(n,()=>lookup(n)))}
     {input('number','رقم الفاتورة')}{btn('فتح الفاتورة',()=>lookup(get('number')))}
     {data.invoice&&<>
       <Text style={s.note}>{data.invoice.number} · {data.invoice.sold}</Text>
       {data.invoice.lines.map((l:Row)=>btn(l.name+' · المتبقي '+l.remaining+' · '+l.price,()=>set('line',l.id),get('line')===l.id,l.id))}
       {input('qty','الكمية',true)}{input('reason','سبب الإرجاع أو الاستثناء')}
       {btn(get('damaged')?'تالف · لن يعود للبيع':'صالح لإعادة البيع',()=>set('damaged',get('damaged')?'':'1'))}
       {manager&&btn('السماح بتجاوز المهلة',()=>set('override',get('override')?'':'1'),!!get('override'))}
       {btn('مراجعة '+tab,reverse,true)}
     </>}
   </>}
   {tab==='الذمم'&&<>
     {input('phone','تصفية برقم الهاتف')}
     {btn('تحديث الذمم',async()=>update({debts:(await call('debts',{phone:get('phone')})).items}))}
     {input('pay','مبلغ التحصيل النقدي',true)}
     {data.debts?.map((x:Row)=>btn(x.number+' · '+x.phone+' · متبقٍ '+x.due+' · '+(x.days<0?'متأخر':x.days===0?'اليوم':'بعد '+x.days+' يوم')+
       '\n'+x.plan.map((p:Row)=>p.date+' · '+p.amount).join('\n'),()=>confirm('collect',{till_id,invoice_id:x.invoice_id,amount:money('pay')},x.number+' · تحصيل '+money('pay')),x.days<=2,x.invoice_id))}
   </>}
   {(tab==='مصروف'||tab==='سحب شخصي')&&<>
     {tab==='مصروف'&&policy.categories.map((x:string)=>btn(x,()=>set('category',x),x===get('category')))}
     {input('value','المبلغ بالليرة',true)}{input('reason','البيان')}
     {btn('تسجيل '+tab,()=>confirm(tab==='مصروف'?'expense':'drawing',{till_id,amount:money('value'),category:get('category'),reason:get('reason')},tab+' · '+money('value')+' · '+get('reason')),true)}
   </>}
   {tab==='التالف'&&<>
     <Text style={s.note}>مرتجعات تالفة مستبعدة من البيع · آخر ١٠٠ عملية</Text>
     {data.damaged?.map((x:Row)=><Text key={x.id} style={s.text}>{x.number} · {x.name} × {x.qty} · {x.reason}</Text>)}
   </>}
   {tab==='التفويض'&&<>
     {input('phone','رقم الهاتف')}{input('limit','السقف بالليرة · صفر للإيقاف',true)}
     {btn('اعتماد سقف دين الزبون',()=>confirm('customer',{phone:get('phone'),limit:money('limit')},'زبون '+get('phone')+' · '+money('limit')))}
     {input('duration','مدة تفويض الموظف بالساعات',true)}
     {btn('تفويض الموظف لكل فاتورة',()=>confirm('staff',{phone:get('phone'),hours:number('duration'),limit:money('limit')},'موظف '+get('phone')+' · '+money('limit')+' · '+get('duration')+' ساعة'))}
   </>}
   {tab==='السياسة'&&<>
     <Text style={s.note}>{policy.minutes} دقيقة · {policy.hours} ساعة · {policy.categories.join('، ')}</Text>
     {input('minutes','مدة الإرجاع بالدقائق',true)}{input('hours','مدة التبديل بالساعات',true)}
     {input('categories','تصنيفات المصاريف مفصولة بفاصلة')}
     {btn('تحديث السياسة',()=>confirm('policy',{minutes:get('minutes')?number('minutes'):policy.minutes,hours:get('hours')?number('hours'):policy.hours,
       categories:get('categories')?get('categories').split(/[،,]/).map((x:string)=>x.trim()):policy.categories},'تطبيق التغييرات على عمليات الإرجاع التالية'))}
   </>}
   {tab==='الأرباح'&&<>
     {input('start','من YYYY-MM-DD')}{input('end','إلى YYYY-MM-DD')}
     {btn('عرض التقرير',async()=>update({report:await call('report',{start:get('start'),end:get('end')})}))}
     {report&&<>
       <Text style={s.note}>صافي المبيعات {report.sales} · التكلفة {report.cost} · المصاريف والتالف {report.expenses} · الربح {report.profit} ل.س</Text>
       {Object.keys(report.balances).map(k=><Text key={k} style={s.text}>{names[k]} · {report.balances[k]}</Text>)}
       {report.entries.map((x:Row)=><Text key={x.source} style={s.text}>{x.created.slice(0,10)} · مدين {names[x.debit]} · دائن {names[x.credit]} · {x.amount} · {x.memo}</Text>)}
     </>}
   </>}
   </>}
 </View>
}
const s=StyleSheet.create({
 stack:{gap:10},wrap:{flexDirection:'row',flexWrap:'wrap',gap:8},selected:{backgroundColor:brand.primary},
 text:{fontSize:16,color:brand.ink,textAlign:'right'},note:{fontSize:17,fontWeight:'bold',color:brand.primary,textAlign:'right'},
 input:{minHeight:theme.buttonMinHeight,borderWidth:1,borderColor:theme.colors.outline,borderRadius:theme.radius.input,padding:10,textAlign:'right',color:brand.ink},
 btn:{maxWidth:'100%',minWidth:theme.touchMin,backgroundColor:brand.surface,minHeight:theme.buttonMinHeight,borderWidth:1,borderColor:brand.primary,borderRadius:theme.radius.input,padding:12,justifyContent:'center'}
})
