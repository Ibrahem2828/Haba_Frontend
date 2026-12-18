import Finance from './Finance'
import Register from './Register'
import React,{useEffect,useRef,useState} from 'react'
import {AppState,BackHandler,Image,KeyboardAvoidingView,Pressable,ScrollView,StatusBar,StyleSheet,Text,TextInput,View} from 'react-native'
import {uuid} from 'expo-modules-core'
import * as store from 'expo-secure-store'
import brand from '../../assets/brand/tokens.json'
import theme from '../ui/theme.json'
import {phone,permissions,queue} from './core'
import {client} from './client'

import Catalog from './Catalog'
import Stock from './Stock'
type Page='المالية'|'نقطة البيع'|'المخزون والمشتريات'|'المنتجات'|'دخول'|'حساب جديد'|'استعادة الحساب'|'حسابي'|'الموظفون'|'الأجهزة'|'سجل النشاط'|'التشخيص'|'الصلاحيات'|'تغيير كلمة المرور'
type Kind='customer'|'staff'|'manager'|'support'
type Profile={user:{id:string,identifier:string,role:Kind},grants:string[]}
type Row={id:string,identifier:string,active:boolean,revoked_at:string,user_id:string,action:string,at:string,reason:string,last_seen_at:string}
const roles={staff:'موظف',customer:'زبون',manager:'مدير المحل',support:'الدعم التقني'}
const colors=theme.colors
const copy={staff:'إدارة المحل',customer:'تطبيق الزبائن'}
const activity:Record<string,string>={'login':'تسجيل دخول','logout':'تسجيل خروج','device.revoke':'إبطال جهاز','staff.created':'إنشاء موظف','grants.changed':'تعديل التفويض','registered':'تسجيل حساب','password.change':'تغيير كلمة المرور','password.reset':'استعادة الحساب','staff.enabled':'تفعيل موظف','staff.disabled':'تعطيل موظف','provision':'تجهيز حساب'}
export default function Mobile({app}:{app:'customer'|'staff'}){
 const [page,setPage]=useState<Page>('دخول'),[me,setMe]=useState<Profile|null>(null)
 const [number,setNumber]=useState(''),[secret,setSecret]=useState(''),[next,setNext]=useState('')
 const [challenge,setChallenge]=useState(''),[code,setCode]=useState(''),[reason,setReason]=useState('')
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[count,setCount]=useState(0)
 const [rows,setRows]=useState<Row[]>([]),[cursor,setCursor]=useState(''),[target,setTarget]=useState<Row|null>(null)
 const [selected,setSelected]=useState<string[]>([]),[version,setVersion]=useState(0)
 const working=useRef(false)
 function go(name:Page){
   setSecret('');setNext('');setCode('');setChallenge('');setReason('');setMessage('')
   setRows([]);setCursor('');setTarget(null);setNumber('');setPage(name)
 }
 function reset(){setMe(null);go('دخول');setCount(0)}
 const [api]=useState(()=>client(app,reset))
 async function run(task:()=>Promise<unknown>){
   if(working.current)return
   working.current=true;setBusy(true);setMessage('')
   try{await task()}catch(e){setMessage(e instanceof Error?e.message:'تعذّر إتمام الطلب')}
   finally{working.current=false;setBusy(false)}
 }
 async function enter(profile:Profile){
   setMe(profile);go('حسابي')
   if(app==='staff')setCount((await queue(store,profile.user.id).read()).length)
 }
 useEffect(()=>{void run(async()=>{const p=await api.restore();if(p)await enter(p)})},[])
 useEffect(()=>{
   const back=BackHandler.addEventListener('hardwareBackPress',()=>{
     if(busy)return true
     if(page==='دخول'||page==='حسابي')return false
     go(me?'حسابي':'دخول');return true
   })
   const state=AppState.addEventListener('change',s=>{
     if(s==='active'&&me&&!working.current)void run(async()=>{setMe(await api.call('auth/me'))})
   })
   return ()=>{back.remove();state.remove()}
 },[busy,page,me])
 function button(label:string,task:()=>unknown,primary=false){
   return <Pressable key={label} accessibilityRole="button" disabled={busy}
     onPress={()=>void run(async()=>task())}
     style={({pressed})=>[styles.btn,primary&&styles.primary,pressed&&{backgroundColor:primary?colors.pressed:brand.rose},busy&&{opacity:.65}]}>
     <Text style={[styles.text,styles.buttonText,primary&&{color:brand.surface}]}>{label}</Text>
   </Pressable>
 }
 function field(label:string,value:string,set:(v:string)=>void,type:'password'|'phone'|'code'|'reason'='password'){
   return <View style={styles.group}><Text style={styles.text}>{label}</Text>
    <TextInput accessibilityLabel={label} editable={!busy} value={value} onChangeText={set}
      style={[styles.text,styles.input]} secureTextEntry={type==='password'} autoCapitalize="none"
      autoCorrect={false} keyboardType={type==='phone'?'phone-pad':type==='code'?'number-pad':'default'}
      maxLength={type==='reason'?240:128} autoComplete={type==='phone'?'tel':type==='code'?'sms-otp':'off'}/>
   </View>
 }
 const phoneBox=field('رقم الجوال',number,setNumber,'phone')
 const reasonBox=field('سبب الإجراء دون معلومات شخصية',reason,setReason,'reason')
 const manager=me?.user.role==='manager'
 const lists={'الموظفون':'staff','الأجهزة':'devices','سجل النشاط':'audit-events'}
 async function list(name:keyof typeof lists,more=false){
    const data=await api.call(lists[name]+(more?'?cursor='+cursor:''))
    if(!more)go(name)
    setRows(more?[...rows,...data.items]:data.items);setCursor(data.next_cursor??'')
 }
 async function verify(){
    const identifier=phone(number),register=page==='حساب جديد'
    if(!challenge){
      const x=await api.call('auth/challenges',{identifier,purpose:register?'register':'reset'},'POST',false)
      setChallenge(x.challenge_id);setMessage('أدخل رمز التحقق خلال خمس دقائق');return
    }
    await api.call(register?'auth/customer/register':'auth/password/reset',
      {identifier,challenge_id:challenge,code,[register?'password':'new_password']:secret},'POST',false)
    go('دخول');setMessage('يمكنك تسجيل الدخول الآن')
 }
 const staff=app==='staff'
 return <KeyboardAvoidingView style={styles.screen} behavior="height">
  <StatusBar backgroundColor={brand.customerBackground} barStyle="dark-content"/>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.wrap}>
   <View style={[styles.hero,staff&&{backgroundColor:brand.staffBackground}]}>
    <Image source={staff?require('../../assets/brand/PNG/Logo-White-512.png'):require('../../assets/brand/PNG/Logo-Red-512.png')}
      style={{width:138,height:86}} resizeMode="contain" accessibilityLabel="حبّة رمان"/>
    <Text style={[styles.text,staff&&{color:brand.staffForeground}]}>{copy[app]}</Text>
   </View>
   <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.heading}>{page}</Text>
    {page==='دخول'&&<>
      {phoneBox}{field('كلمة المرور',secret,setSecret)}
      {button('تسجيل الدخول',async()=>{await api.login(number,secret);await enter(await api.call('auth/me'))},true)}
      {button('استعادة جلسة محفوظة',async()=>{const p=await api.restore();if(p)await enter(p);else setMessage('لا توجد جلسة محفوظة')})}
      {!staff&&button('إنشاء حساب',()=>go('حساب جديد'))}
      {button('نسيت كلمة المرور',()=>go('استعادة الحساب'))}
    </>}
    {(page==='استعادة الحساب'||page==='حساب جديد')&&<>
      {!challenge?phoneBox:<><Text style={styles.text}>{number}</Text>
        {field('رمز التحقق',code,setCode,'code')}{field('كلمة المرور الجديدة · ١٠ أحرف على الأقل',secret,setSecret)}</>}
      {button(challenge?'تأكيد وحفظ':'طلب رمز التحقق',verify,true)}
      {!!challenge&&button('تغيير الرقم أو إعادة الطلب',()=>setChallenge(''))}
    </>}
    {page==='حسابي'&&me&&<>
      <Text style={styles.text}>{roles[me.user.role]} · {me.user.identifier}</Text>
      {me.user.role==='staff'&&<Text style={styles.text}>سعر البيع متاح دائماً. {me.grants.map(x=>permissions[x]).join('، ')}</Text>}
      {staff&&me.user.role!=='support'&&button('المنتجات',()=>go('المنتجات'),true)}
      {staff&&me.user.role!=='support'&&(manager||['finance','returns','credit'].some(k=>me.grants.includes(k)))&&button('المالية',()=>go('المالية'))}
      {staff&&me.user.role!=='support'&&(manager||me.grants.includes('sale')||me.grants.includes('cashbox'))&&button('نقطة البيع',()=>go('نقطة البيع'))}
      {staff&&me.user.role!=='support'&&button('المخزون والمشتريات',()=>go('المخزون والمشتريات'))}
      {manager&&Object.keys(lists).map(n=>button(n,()=>list(n as keyof typeof lists),n==='الموظفون'))}
      {me.user.role==='support'&&button('تشخيص الاتصال',async()=>{
        const x=await api.call('support/diagnostics');go('التشخيص');setMessage('الخدمة متصلة · الإصدار '+x.version)
      },true)}
      {staff&&me.user.role!=='support'&&button('اختبار الحفظ المحلي · '+count,async()=>{
        const q=queue(store,me.user.id);await q.append(uuid.v4());setCount((await q.read()).length)
        setMessage('حُفظ معرّف تجريبي فقط دون عملية بيع')
      })}
      {button('تحديث الصلاحيات',async()=>enter(await api.call('auth/me')))}
      {button('تغيير كلمة المرور',()=>go('تغيير كلمة المرور'))}
      {button('تسجيل الخروج',api.logout)}
    </>}
    {page==='المالية'&&me&&staff&&me.user.role!=='support'&&<Finance api={api} owner={me.user.id} manager={manager} grants={me.grants}/>}
    {page==='نقطة البيع'&&me&&staff&&me.user.role!=='support'&&<Register api={api} owner={me.user.id} manager={manager} grants={me.grants}/>}
    {page==='المخزون والمشتريات'&&me&&staff&&me.user.role!=='support'&&<Stock api={api} owner={me.user.id} manager={manager} grants={me.grants}/>}
    {page==='المنتجات'&&me&&staff&&me.user.role!=='support'&&<Catalog api={api} owner={me.user.id} manager={manager} grants={me.grants}/>}
    {page==='تغيير كلمة المرور'&&<>
      {field('كلمة المرور الحالية',secret,setSecret)}{field('كلمة المرور الجديدة',next,setNext)}
      {button('حفظ والخروج',async()=>{await api.call('auth/password/change',{current_password:secret,new_password:next});await api.clear()},true)}
    </>}
    {manager&&page==='الموظفون'&&<>
      {phoneBox}{field('كلمة مرور أولية قوية',secret,setSecret)}
      {button('إضافة موظف',async()=>{await api.call('staff',{identifier:phone(number),initial_password:secret,active:true});await list('الموظفون')},true)}
      {rows.map(r=><View key={r.id} style={styles.block}>
        <Text style={styles.text}>{r.identifier} · {r.id.slice(-8)} · {r.active?'نشط':'متوقف'}</Text>
        {button('إدارة الصلاحيات',async()=>{
          const x=await api.call('staff/'+r.id+'/grants');go('الصلاحيات');setTarget(r)
          setVersion(x.authz_version);setSelected(x.grants)
        })}
        {button(r.active?'تعطيل الحساب وإبطال جلساته':'تفعيل الحساب',async()=>{
          await api.call('staff/'+r.id,{active:!r.active},'PATCH');await list('الموظفون')
        })}
      </View>)}
    </>}
    {manager&&page==='الصلاحيات'&&target&&<>
      <Text style={styles.text}>{target.identifier} · سعر البيع متاح دائماً</Text>
      {Object.entries(permissions).map(([k,label])=>button((selected.includes(k)?'✓ ':'○ ')+label,()=>
        setSelected(selected.includes(k)?selected.filter(v=>v!==k):[...selected,k])))}
      {reasonBox}
      {button('اعتماد الصلاحيات',async()=>{
        await api.call('staff/'+target.id+'/grants',{codes:selected,expected_version:version,reason},'PUT');await list('الموظفون')
      },true)}
    </>}
    {manager&&page==='الأجهزة'&&<>
     {rows.map(r=><View key={r.id} style={styles.block}>
       <Text style={styles.text}>جهاز {r.id.slice(-8)} · {r.user_id===me?.user.id?'حسابي':r.user_id.slice(-8)}</Text>
       <Text style={styles.text}>{new Date(r.last_seen_at).toLocaleString('ar-SY')}</Text>
       {r.revoked_at?<Text style={styles.text}>مُبطل</Text>:target?.id===r.id?<>{reasonBox}
         {button('تأكيد إبطال جلسات الجهاز',async()=>{await api.call('devices/'+r.id+'/revoke',{reason});await list('الأجهزة')},true)}
       </>:button('إبطال الجهاز',()=>{setTarget(r);setReason('')})}
     </View>)}
    </>}
    {manager&&page==='سجل النشاط'&&rows.map(r=><View key={r.id} style={styles.block}>
      <Text style={styles.text}>{activity[r.action]??'نشاط حساب'} · {new Date(r.at).toLocaleString('ar-SY')}</Text>
      {!!r.reason&&<Text style={styles.text}>{r.reason}</Text>}
    </View>)}
    {page in lists&&!rows.length&&<Text style={styles.text}>لا توجد سجلات بعد</Text>}
    {!!cursor&&button('عرض المزيد',()=>list(page as keyof typeof lists,true))}
    {(busy||!!message)&&<Text accessibilityLiveRegion="polite" style={styles.notice}>{busy?'جارٍ التنفيذ…':message}</Text>}
    {page!=='دخول'&&page!=='حسابي'&&button('رجوع',()=>go(me?'حسابي':'دخول'))}
   </View>
  </ScrollView>
 </KeyboardAvoidingView>
}
const styles=StyleSheet.create({
 screen:{flex:1,direction:'rtl',backgroundColor:brand.customerBackground},
 wrap:{padding:16,paddingTop:(StatusBar.currentHeight??0)+16,paddingBottom:56,gap:16,width:'100%',maxWidth:540,alignSelf:'center'},
 hero:{alignItems:'center',padding:20,borderRadius:theme.radius.sheet,gap:8},
 card:{backgroundColor:brand.surface,padding:20,borderRadius:theme.radius.sheet,gap:12},
 block:{padding:12,borderRadius:theme.radius.card,backgroundColor:brand.customerBackground,gap:8},
 group:{gap:4},text:{color:brand.ink,fontSize:16,lineHeight:26,textAlign:'right'},
 heading:{fontSize:24,lineHeight:36,fontWeight:'700',textAlign:'right',color:brand.ink},
 input:{borderWidth:1,borderRadius:theme.radius.input,borderColor:colors.outline,paddingHorizontal:12,minHeight:52},
 btn:{borderWidth:1,borderColor:brand.primary,minHeight:theme.buttonMinHeight,justifyContent:'center',borderRadius:theme.radius.input,padding:10},
 primary:{backgroundColor:brand.primary},buttonText:{textAlign:'center',color:brand.primary,fontWeight:'600'},
 notice:{padding:12,textAlign:'right',backgroundColor:brand.rose,color:brand.ink,fontSize:16,lineHeight:26}
})
