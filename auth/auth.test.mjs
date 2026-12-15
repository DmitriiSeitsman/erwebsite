import test from 'node:test'
import assert from 'node:assert/strict'
import apiHandler from './api.mjs'
import {editorial,repo,repoId} from './editor.mjs'
import {createHash,randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'

const origin='https://dmitriiseitsman.github.io'
const env={CLIENT_ID:'demo',CLIENT_SECRET:'dummy',SESSION_KEY:randomBytes(32).toString('base64')}
const post=(path,data={},session='',site=origin)=>apiHandler.fetch(new Request('https://example.org/'+path,{
  method:'POST',headers:{Origin:site,Authorization:'Bearer '+session,'Content-Type':'application/json'},body:JSON.stringify(data)
}),env)
const info={id:repoId,permissions:{push:true}}

test('Require the Pages origin, matching state, PKCE and a sealed session',async t=>{
  assert.equal((await post('login',{},'','https://other.invalid')).status,403)
  assert.equal((await post('editor')).status,401)
  const {url,ticket,state}=await (await post('login')).json()
  const params=new URL(url).searchParams
  assert.equal(params.get('state'),state)
  assert.equal(params.get('code_challenge_method'),'S256')
  assert.equal((await post('exchange',{ticket,state:'bad',code:'code'})).status,401)
  assert.equal((await post('editor',{},ticket)).status,401)
  let revoked=false
  t.mock.method(globalThis,'fetch',async(address,options)=>{
    if(address==='https://github.com/login/oauth/access_token'){
      const data=JSON.parse(options.body)
      assert.equal(data.repository_id,repoId)
      assert.equal(createHash('sha256').update(data.code_verifier).digest('base64url'),params.get('code_challenge'))
      return Response.json({access_token:'private-token',expires_in:36000})
    }
    if(address==='https://api.github.com/applications/demo/token'){
      assert.equal(options.method,'DELETE')
      revoked=true
      return new Response(null,{status:204})
    }
    assert.equal(options.headers.Authorization,'Bearer private-token')
    return Response.json(address.endsWith('/user')?{login:'author'}:info)
  })
  const response=await (await post('exchange',{state,ticket,code:'code'})).json()
  assert.equal(response.login,'author')
  assert.equal(response.ttl,3600)
  assert.ok(!JSON.stringify(response).includes('private-token'))
  assert.equal((await post('editor',{},'x'+response.session)).status,401)
  assert.equal((await post('logout',{},response.session)).status,200)
  assert.ok(revoked)
})
test('Only writers can commit, only to editorial, without force or stale overwrite',async()=>{
  await assert.rejects(editorial(async()=>({...info,permissions:{push:false}})),{status:403})
  const writes=[]
  const api=async(path,method,body)=>{
    if(path===repo)return info
    if(path.endsWith('ref/heads/editorial'))return {object:{sha:'head'}}
    if(path.endsWith('commits/head'))return {tree:{sha:'base'}}
    if(path.endsWith('trees/base?recursive=1'))return {tree:[],sha:'base'}
    writes.push({path,method,body})
    return {sha:'new'}
  }
  const photo='data:image/webp;base64,'+readFileSync('public/images/photo0.webp').toString('base64')
  const cover='media-'+createHash('sha256').update(photo).digest('hex').slice(0,24)
  const data={title:'Пример',body:'Текст',summary:'Описание',slug:'test',cover}
  const save={data,photo,group:'news'}
  await assert.rejects(editorial(api,{...save,base:data}),{status:409})
  await assert.rejects(editorial(api,{...save,data:{...data,slug:'../x'}}),{status:400})
  await assert.rejects(editorial(api,{...save,photo:'x'}),{status:400})
  assert.equal(writes.length,0)
  assert.ok((await editorial(api,save)).saved)
  assert.deepEqual(writes[2].body.tree.map(f=>f.path),['public/images/'+cover+'.webp','content/news/test.json'])
  assert.deepEqual(writes[3].body.parents,['head'])
  assert.deepEqual(writes[4],{path:repo+'/git/refs/heads/editorial',method:'PATCH',body:{sha:'new',force:false}})
})

import {createEditor} from './server.mjs'
import {once} from 'node:events'
test('Node HTTP server binds locally and validates browser requests',async t=>{
  assert.throws(()=>createEditor({}))
  const server=createEditor(env).listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const url='http://127.0.0.1:'+server.address().port
  const headers={Origin:origin,'Content-Type':'application/json'}
  assert.equal(await (await fetch(url+'/health')).text(),'erwebsite-auth')
  assert.equal((await fetch(url+'/.env')).status,404)
  assert.equal((await fetch(url+'/login',{method:'OPTIONS',headers})).status,204)
  const login=await fetch(url+'/login',{method:'POST',headers,body:'{}'})
  assert.equal(login.headers.get('access-control-allow-origin'),origin)
  assert.equal(new URL((await login.json()).url).hostname,'github.com')
  assert.equal((await fetch(url+'/editor',{method:'POST',headers,body:'{}'})).status,401)
})
