const {getDefaultConfig}=require('expo/metro-config')
const {createHash}=require('node:crypto')
const config=getDefaultConfig(__dirname)
const flavor=process.env.EXPO_PUBLIC_APP
if(!['staff','customer'].includes(flavor)) throw Error('Select application')
config.cacheVersion=createHash('sha256').update(flavor+'|'+(process.env.EXPO_PUBLIC_API_URL||'')).digest('hex')
module.exports=config
