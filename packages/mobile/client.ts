import * as store from 'expo-secure-store'
import {uuid} from 'expo-modules-core'
import {errors,phone} from './core'

type Session={access_token:string,refresh_token:string,device_id:string}
export function client(app:'staff'|'customer',expired:()=>void){
  const key='session.'+app
  const biometric=store.canUseBiometricAuthentication()
  const options={requireAuthentication:biometric,authenticationPrompt:'تحقق لفتح حسابك'}
  let active:Session|null=null
  let rotating:Promise<void>|undefined
  const base=(process.env.EXPO_PUBLIC_API_URL??'').replace(/\/$/,'')
  async function clear(){
    active=null
    expired()
    await store.deleteItemAsync(key)
  }
  async function save(s:Session){
    await store.setItemAsync(key,JSON.stringify(s),options)
    active=s
  }
  async function call(path:string,body?:object,method=body?'POST':'GET',auth=true,retry=true,key=uuid.v4()):Promise<any>{
    if(!/^https:\/\/[^/]+/.test(base))throw Error('لم تُضبط بيئة الاختبار الآمنة')
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),15000)
    let r:Response
    try{
      r=await fetch(base+'/api/v1/'+path,{method,signal:controller.signal,
        headers:{...(method!=='GET'?{'Idempotency-Key':key}:{}),...(body instanceof FormData?{}:{'Content-Type':'application/json'}),...(auth&&active?{Authorization:'Bearer '+active.access_token}:{})},
        body:body instanceof FormData?body:body?JSON.stringify(body):undefined})
    }catch{throw Error('تعذر الاتصال، تحقق من الشبكة وأعد المحاولة')}
    finally{clearTimeout(timer)}
    const data=await r.json().catch(()=>null)
    if(r.status===401&&auth&&active&&retry){
      const current=active
      if(!rotating)rotating=call('auth/refresh',{device_id:current.device_id,refresh_token:current.refresh_token},'POST',false)
        .then(x=>save({...current,...x})).finally(()=>{rotating=undefined})
      await rotating
      return call(path,path==='auth/logout'?{refresh_token:active.refresh_token}:body,method,true,false,key)
    }
    if(!r.ok||!data){
      if(r.status===401&&(auth||path==='auth/refresh'))await clear()
      throw Error(errors[data?.code]??'تعذر إتمام العملية، راجع المدخلات')
    }
    return data
  }
  async function login(raw:string,password:string){
    const identifier=phone(raw)
    const deviceKey='device.'+app+'.'+identifier.slice(1)
    let device_id=await store.getItemAsync(deviceKey)
    if(!device_id){device_id=uuid.v4();await store.setItemAsync(deviceKey,device_id)}
    const result=await call('auth/login',{identifier,password,device_id,app,platform:'android'},'POST',false)
    await save({access_token:result.access_token,refresh_token:result.refresh_token,device_id})
  }
  async function restore(){
    const saved=await store.getItemAsync(key,options)
    if(!saved)return null
    active=JSON.parse(saved)
    return call('auth/me')
  }
  async function logout(){
    try{if(active)await call('auth/logout',{refresh_token:active.refresh_token})}
    finally{await clear()}
  }
  function image(url:string){
    if(!/^\/api\/v1\/media\/[a-f0-9-]+$/.test(url))return undefined
    return {uri:base+url,headers:{Authorization:'Bearer '+active?.access_token}}
  }
  function attachment(id:string){
    return {uri:base+'/api/v1/purchases/'+id+'/attachment',headers:{Authorization:'Bearer '+active?.access_token}}
  }
  return {login,logout,call,restore,clear,image,attachment,device:()=>active?.device_id}
}
