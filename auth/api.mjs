import {start} from './publish.mjs'
import {github,editorial,permission,Failure,repoId} from './editor.mjs'

const origin='https://dmitriiseitsman.github.io'
const callback=origin+'/erwebsite/admin/'
const enc=new TextEncoder()
const base64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
const decode=value=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
const expired=()=>new Failure(401,'Сессия истекла. Войдите через GitHub снова.')
async function seal(key,kind,value,seconds){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const payload=enc.encode(JSON.stringify({kind,value,end:Date.now()+seconds*1000}))
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,payload)
  return base64(iv)+'.'+base64(bytes)
}
async function open(key,kind,data){
  try{
    const parts=data.split('.')
    if(parts.length!==2||data.length>4096)throw expired()
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(parts[0])},key,decode(parts[1]))
    const result=JSON.parse(new TextDecoder().decode(bytes))
    if(result.kind!==kind||result.end<=Date.now())throw expired()
    return result.value
  }catch{throw expired()}
}
async function revoke(env,token){
  const response=await fetch('https://api.github.com/applications/'+env.CLIENT_ID+'/token',{
    method:'DELETE',redirect:'error',headers:{'User-Agent':'erwebsite-editor','Content-Type':'application/json',
    Authorization:'Basic '+btoa(env.CLIENT_ID+':'+env.CLIENT_SECRET)},body:JSON.stringify({access_token:token})})
  if(!response.ok)throw new Failure(502,'GitHub не подтвердил отзыв сессии.')
}
export async function route(path,req,env,body,session){
  if(!env.CLIENT_ID||!env.CLIENT_SECRET||!env.SESSION_KEY||decode(env.SESSION_KEY).length!==32)
    throw new Failure(503,'Вход пока не настроен.')
  const key=await crypto.subtle.importKey('raw',decode(env.SESSION_KEY),'AES-GCM',false,['encrypt','decrypt'])
  if(path==='/login'){
    const verifier=base64(crypto.getRandomValues(new Uint8Array(32)))
    const state=base64(crypto.getRandomValues(new Uint8Array(32)))
    const params=new URLSearchParams({client_id:env.CLIENT_ID,redirect_uri:callback,state,
      code_challenge:base64(await crypto.subtle.digest('SHA-256',enc.encode(verifier))),code_challenge_method:'S256',allow_signup:'false'})
    return {url:'https://github.com/login/oauth/authorize?'+params,state,ticket:await seal(key,'login',{verifier,state},600)}
  }
  if(path==='/exchange'){
    const {state,verifier}=await open(key,'login',body.ticket)
    if(state!==body.state||typeof body.code!=='string'||!body.code||body.code.length>256)throw expired()
    const response=await fetch('https://github.com/login/oauth/access_token',{method:'POST',redirect:'error',
      headers:{Accept:'application/json','Content-Type':'application/json','User-Agent':'erwebsite-editor'},
      body:JSON.stringify({client_id:env.CLIENT_ID,client_secret:env.CLIENT_SECRET,code:body.code,
        code_verifier:verifier,redirect_uri:callback,repository_id:repoId})})
    const data=await response.json()
    if(!response.ok||!data.access_token)throw expired()
    const api=github(data.access_token)
    try{
      await permission(api)
      const {login,id}=await api('/user')
      const ttl=Math.min(3600,data.expires_in||3600)
      return {login,id,ttl,session:await seal(key,'session',data.access_token,ttl)}
    }catch(error){await revoke(env,data.access_token).catch(()=>{});throw error}
  }
  const auth=req.headers.get('Authorization')||''
  if(!auth.startsWith('Bearer '))throw expired()
  const token=await open(key,'session',auth.slice(7))
  if(path==='/logout'){await revoke(env,token);return {ok:true}}
  if(path==='/publish'&&body?.remove)return start(github(token),body.remove,session,true)
  if(path==='/publish'&&body?.save)return start(github(token),body.save,session)
  if(path==='/editor')return editorial(github(token),body.save)
  throw new Failure(404,'Неизвестный запрос.')
}
