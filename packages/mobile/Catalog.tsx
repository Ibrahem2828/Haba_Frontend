import React,{useEffect,useRef,useState} from 'react'
import {Image,Pressable,StyleSheet,Text,TextInput,View} from 'react-native'
import * as store from 'expo-secure-store'
import {getDocumentAsync} from 'expo-document-picker'
import {client} from './client'
import {lookup,Snapshot} from './search'
import palette from '../../assets/brand/tokens.json'
import theme from '../ui/theme.json'

type Group={id:string,name:string,label:string,code:string,kind:string,active:boolean,version:number,parent_id?:string}
type Item={id:string,sku:string,attributes:Record<string,string>,location_ids:string[],product_id:string,sale_price:string,version:number,active:boolean}
type Product={id:string,code:string,name:string,status:string,version:number,description:string,category_id:string,media:{id:string,position:number,url:string,status:string}[]}
type Props={api:ReturnType<typeof client>,owner:string,manager:boolean,grants:string[]}
const states:Record<string,string>={draft:'مسودة داخلية',published:'منشور',archived:'مؤرشف'}
type Mode='بحث'|'بطاقة'|'متغير'|'تصنيفات'|'مواقع'
export default function Catalog({api,owner,manager,grants}:Props){
 const [mode,setMode]=useState<Mode>('بحث')
 const [products,setProducts]=useState<Product[]>([]),[variants,setVariants]=useState<Item[]>([])
 const [cats,setCats]=useState<Group[]>([]),[places,setPlaces]=useState<Group[]>([])
 const [rows,setRows]=useState<Snapshot[]>([]),[query,setQuery]=useState('')
 const [p,setP]=useState<Product>(),[v,setV]=useState<Item>(),[group,setGroup]=useState<Group>()
 const [name,setName]=useState(''),[description,setDescription]=useState(''),[parent,setParent]=useState('')
 const [color,setColor]=useState(''),[size,setSize]=useState(''),[fabric,setFabric]=useState(''),[price,setPrice]=useState('')
 const [loc,setLoc]=useState<string[]>([]),[cut,setCut]=useState(false)
 const [note,setNote]=useState(''),[last,setLast]=useState(''),[busy,setBusy]=useState(false),[online,setOnline]=useState(false)
 const guard=useRef(false)
 const can=(k:string)=>manager||grants.includes(k)
 const cache='catalog.'+owner
 async function run(task:()=>Promise<void>){
   if(guard.current)return
   guard.current=true;setBusy(true);setNote('')
   try{await task()}catch(e){setNote(e instanceof Error?e.message:'تعذّر الحفظ')}
   finally{guard.current=false;setBusy(false)}
 }
 async function all<T,>(path:string):Promise<T[]>{
   const data:T[]=[]
   let cursor=''
   do{
     const page=await api.call(path+(cursor?'?cursor='+cursor:''))
     data.push(...page.items);cursor=page.next_cursor
   }while(cursor)
   return data
 }
 async function refresh(){
   setOnline(false)
   const [ps,vs,cs,ls]=await Promise.all([all<Product>('products'),all<Item>('variants'),all<Group>('categories'),all<Group>('locations')])
   setProducts(ps);setVariants(vs);setCats(cs);setPlaces(ls)
   const snapshot=ps.map(x=>({name:x.name,id:x.id,status:x.status,code:x.code,
     items:vs.filter(t=>t.active&&t.product_id===x.id).map(t=>({sku:t.sku,price:t.sale_price,
       details:Object.values(t.attributes).join(' · '),location:ls.filter(l=>t.location_ids.includes(l.id)).map(l=>l.label).join('، ')}))}))
   const stamp=new Date().toISOString()
   setRows(snapshot);setLast(stamp);setOnline(true)
   const value=JSON.stringify({rows:snapshot,stamp})
   const chunks=value.match(/.{1,450}/gu)??[]
   const old=await store.getItemAsync(cache)
   await store.deleteItemAsync(cache)
   for(let j=0;j<chunks.length;j++)await store.setItemAsync(cache+'.'+j,chunks[j])
   for(let j=chunks.length;j<Number(old);j++)await store.deleteItemAsync(cache+'.'+j)
   await store.setItemAsync(cache,String(chunks.length))
 }
 useEffect(()=>{void run(async()=>{
   const n=Number(await store.getItemAsync(cache))
   if(n){
     let data=''
     for(let j=0;j<n;j++)data+=await store.getItemAsync(cache+'.'+j)
     const saved=JSON.parse(data)
     setRows(saved.rows);setLast(saved.stamp)
   }
   await refresh()
 })},[])
 function btn(title:string,act:()=>unknown,selected=false){
   return <Pressable key={title} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled:busy,busy}} disabled={busy} onPress={()=>void run(async()=>{await act()})}
    style={({pressed})=>[s.button,selected&&s.highlight,pressed&&{backgroundColor:selected?theme.colors.pressed:palette.rose},busy&&{opacity:0.65}]}><Text style={[s.label,{color:selected?palette.surface:palette.primary,textAlign:'center'}]}>{title}</Text></Pressable>
 }
 function field(title:string,value:string,set:(x:string)=>void,numeric=false){
   return <View><Text style={s.label}>{title}</Text><TextInput style={s.input} accessibilityLabel={title} editable={!busy} value={value}
    onChangeText={set} keyboardType={numeric?'number-pad':'default'}/></View>
 }
 function open(x?:Product){
   setP(x);setMode('بطاقة');setParent(x?.category_id??'');setName(x?.name??'');setDescription(x?.description??'')
 }
 function item(t?:Item){
   setV(t);setColor(t?.attributes.color??'');setSize(t?.attributes.size??'');setFabric(t?.attributes.fabric??'')
   setLoc(t?.location_ids??[]);setPrice(t?.sale_price??'');setMode('متغير')
 }
 function groups(m:Mode,g?:Group){
   setMode(m);setGroup(g);setParent('');setName(g?.name??g?.label??'');setDescription('')
 }
 async function reload(id?:string){
   await refresh()
   if(id)open((await api.call('products/'+id)).product)
   else setMode('بحث')
 }
 async function saveProduct(status?:string){
   const data=status?{status}:{name,description,category_id:parent}
   const x=p?await api.call('products/'+p.id,{...data,expected_version:p.version},'PATCH'):await api.call('products',data)
   await reload(x.product.id)
 }
 async function upload(){
   if(!p)return
   const result=await getDocumentAsync({type:['image/jpeg','image/png','image/webp'],copyToCacheDirectory:true})
   if(result.canceled)return
   const file=result.assets[0]
   const body=new FormData()
   body.append('file',{uri:file.uri,name:file.name,type:file.mimeType??'image/jpeg'} as any)
   body.append('position',String(Array.from({length:8},(_,i)=>i).find(i=>!p.media.some(m=>m.position===i))))
   body.append('remove_background',String(cut))
   const x=await api.call('products/'+p.id+'/media',body)
   await reload(p.id)
   if(cut&&x.media.status!=='cutout')setNote('لم تكن الخلفية موحّدة بما يكفي، حُفظت الصورة دون قص')
 }
 const category=mode==='تصنيفات'
 const endpoint=category?'categories':'locations'
 return <View style={s.stack}>
   {!!last&&<Text style={s.label}>{online?'آخر تحديث':'نسخة محلية للقراءة'} · {new Date(last).toLocaleString('ar-SY')}</Text>}
   {mode!=='بحث'&&btn('العودة إلى البحث',()=>setMode('بحث'))}
   {mode==='بحث'&&<>
     {field('ابحث بالاسم أو الرمز أو اللون أو المقاس أو الرف',query,setQuery)}
     {btn('تحديث الكتالوج',refresh)}
     {online&&can('catalog')&&btn('إضافة منتج',()=>open(),true)}
     {online&&can('catalog')&&btn('التصنيفات',()=>groups('تصنيفات'))}
     {online&&can('inventory')&&btn('المحل والمستودع والرفوف',()=>groups('مواقع'))}
     {!busy&&!lookup(rows,query).length&&<Text style={s.label}>لا توجد نتائج مطابقة</Text>}
     {lookup(rows,query).map(x=><View key={x.id} style={s.card}>
       <Text selectable style={s.title}>{x.name} · {x.code}</Text><Text style={s.label}>{states[x.status]}</Text>
       {x.items.map(t=><Text selectable key={t.sku} style={s.label}>{t.sku} · {t.details}{'\n'}{t.price} ل.س · {t.location}</Text>)}
       {online&&btn('فتح البطاقة',()=>open(products.find(a=>a.id===x.id)))}
     </View>)}
   </>}
   {mode==='بطاقة'&&<>
     <Text selectable style={s.title}>{p?.code??'رمز تلقائي بعد الحفظ'}</Text>
     {field('اسم المنتج',name,setName)}{field('الوصف',description,setDescription)}
     <Text style={s.label}>التصنيف</Text>
     {cats.filter(c=>c.active).map(c=>btn(c.name,()=>setParent(c.id),parent===c.id))}
     {!cats.length&&btn('أنشئ تصنيفاً أولاً',()=>groups('تصنيفات'))}
     {can('catalog')&&btn('حفظ البطاقة',()=>saveProduct(),true)}
     {p&&<>
       {variants.filter(t=>t.product_id===p.id).map(t=>btn(t.sku+' · '+Object.values(t.attributes).join(' / ')+' · '+t.sale_price+' ل.س',()=>item(t)))}
       {can('catalog')&&can('price')&&btn('إضافة لون ومقاس',()=>item())}
       {p.media.map(m=><View key={m.id}><Image source={api.image(m.url)} style={{height:210}} resizeMode="contain"/>
         {can('catalog')&&btn('إزالة الصورة من البطاقة',async()=>{await api.call('products/'+p.id+'/media/'+m.id,undefined,'DELETE');await reload(p.id)})}</View>)}
       {can('catalog')&&p.media.length<8&&<>
         {btn((cut?'✓ ':'')+'إزالة الخلفية الموحّدة',()=>setCut(!cut),cut)}
         {btn('اختيار صورة من الهاتف',upload)}
       </>}
       {can('publish')&&can('catalog')&&Object.keys(states).filter(k=>k!==p.status).map(k=>btn('تغيير الحالة إلى '+states[k],()=>saveProduct(k)))}
     </>}
   </>}
   {mode==='متغير'&&p&&<>
     <Text style={s.title}>{v?.sku??'رمز متغيّر تلقائي'}</Text>
     {field('اللون',color,setColor)}{field('المقاس',size,setSize)}{field('القماش',fabric,setFabric)}
     {field('سعر البيع بالليرة السورية',price,setPrice,true)}
     {places.filter(l=>l.active).map(l=>btn(l.label+' · '+l.code,()=>setLoc(loc.includes(l.id)?loc.filter(a=>a!==l.id):[...loc,l.id]),loc.includes(l.id)))}
     {can('catalog')&&btn('حفظ المتغيّر',async()=>{
       const data={attributes:{...v?.attributes,color,size,fabric},location_ids:loc,...(can('price')?{sale_price:price}:{})}
       if(v)await api.call('variants/'+v.id,{...data,expected_version:v.version},'PATCH')
       else await api.call('products/'+p.id+'/variants',data)
       await reload(p.id)
     },true)}
     {v&&can('history')&&btn('تاريخ السعر',async()=>{
       const a=await all<{old_price:string,new_price:string,at:string}>('variants/'+v.id+'/price-history')
       setNote(a.map(x=>new Date(x.at).toLocaleDateString('ar-SY')+' · '+x.old_price+' ← '+x.new_price).join('\n')||'لا تغييرات')
     })}
   </>}
   {(category||mode==='مواقع')&&<>
     {field(category?'اسم التصنيف':'اسم الموقع',name,setName)}
     {!category&&!group&&field('رمز الرف',description,setDescription)}
     {!group&&<Text style={s.label}>{category?'اختر تصنيفاً أباً عند الحاجة':'اختر الموقع الأب'}</Text>}
     {(category?cats:places).map(g=><View key={g.id} style={s.card}>
       {!group&&g.active&&btn(g.name??g.label,()=>setParent(parent===g.id?'':g.id),parent===g.id)}
       {btn('تعديل '+(g.name??g.label),()=>groups(mode,g))}
     </View>)}
     {btn(group?'حفظ التعديل':'إضافة',async()=>{
        const data=category?{name}:{label:name}
        if(group)await api.call(endpoint+'/'+group.id,{...data,expected_version:group.version},'PATCH')
        else await api.call(endpoint,{...data,...(parent?{parent_id:parent}:{}),...(!category?{code:description,kind:places.find(l=>l.id===parent)?.kind}:{})})
        await refresh();groups(mode)
     },true)}
     {group&&btn(group.active?'تعطيل':'تفعيل',async()=>{
       await api.call(endpoint+'/'+group.id,{active:!group.active,expected_version:group.version},'PATCH')
       await refresh();groups(mode)
     })}
   </>}
   {(busy||note)&&<Text style={s.label} accessibilityLiveRegion="polite">{busy?'جارٍ التنفيذ…':note}</Text>}
 </View>
}
const s=StyleSheet.create({
 stack:{gap:12},card:{padding:12,borderRadius:theme.radius.card,backgroundColor:palette.customerBackground,gap:8},
 label:{fontSize:16,lineHeight:26,color:palette.ink,textAlign:'right'},title:{fontSize:20,fontWeight:'700',color:palette.ink,textAlign:'right'},
 button:{maxWidth:'100%',minWidth:theme.touchMin,backgroundColor:palette.surface,borderRadius:theme.radius.input,borderWidth:1,borderColor:palette.primary,minHeight:theme.buttonMinHeight,justifyContent:'center',padding:10},
 highlight:{backgroundColor:palette.primary},input:{borderColor:theme.colors.outline,borderWidth:1,borderRadius:theme.radius.input,minHeight:theme.buttonMinHeight,color:palette.ink,textAlign:'right',fontSize:16,padding:10}
})
