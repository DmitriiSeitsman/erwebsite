import test from 'node:test'
import assert from 'node:assert/strict'
import {editorial,repo,repoId} from './editor.mjs'
import {createHash,randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'

const origin='https://auth-er.seitsman.com'
const env={CLIENT_ID:'demo',CLIENT_SECRET:'dummy',SESSION_KEY:randomBytes(32).toString('base64')}
const info={id:repoId,permissions:{push:true}}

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
test('Guest, PKCE callback, denied user, protected assets and logout',async t=>{
  const server=createEditor(env).listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const url='http://127.0.0.1:'+server.address().port
  const http=globalThis.fetch
  const get=(path,Cookie='')=>http(url+path,{redirect:'manual',headers:{Cookie}})
  const post=(path,Cookie='',Origin=origin)=>http(url+path,{method:'POST',headers:{Origin,Cookie,'Content-Type':'application/json'},body:'{}'})
  const guest=await (await get('/admin/')).text()
  assert.match(guest,/Войти через GitHub/)
  assert.doesNotMatch(guest,/Последние материалы|panel.js/)
  for(const path of ['/admin/panel.js','/admin/panel.css'])assert.equal((await get(path)).status,401)
  assert.equal((await post('/editor')).status,401)
  assert.equal((await post('/exchange')).status,404)
  let writer=false,challenge,revoked=false
  t.mock.method(globalThis,'fetch',async(address,options)=>{
    if(address==='https://github.com/login/oauth/access_token'){
      const data=JSON.parse(options.body)
      assert.equal(data.repository_id,repoId)
      assert.equal(createHash('sha256').update(data.code_verifier).digest('base64url'),challenge)
      return Response.json({access_token:'private-token',expires_in:36000})
    }
    if(address.endsWith('/demo/token')){revoked=true;return new Response(null,{status:204})}
    assert.equal(options.headers.Authorization,'Bearer private-token')
    if(address.endsWith('/user'))return Response.json({login:'author',id:111})
    if(address.endsWith(repo))return Response.json({...info,permissions:{push:writer}})
    if(address.includes('/ref/heads/'))return Response.json({object:{sha:'head'}})
    if(address.endsWith('/commits/head'))return Response.json({tree:{sha:'base'}})
    return Response.json({tree:[],sha:'base'})
  })
  async function login(){
    const start=await get('/login')
    const cookie=start.headers.get('set-cookie').split(';')[0]
    const redirect=new URL(start.headers.get('location'))
    assert.equal(redirect.hostname,'github.com')
    const params=redirect.searchParams
    assert.equal(params.get('code_challenge_method'),'S256')
    challenge=params.get('code_challenge')
    const path='/callback?code=test&state='+params.get('state')
    assert.equal((await get(path)).status,401)
    assert.equal((await get(path+'bad',cookie)).status,401)
    const result=await get(path,cookie)
    assert.equal((await get(path,cookie)).status,401)
    return result
  }
  assert.equal((await login()).status,403)
  writer=true
  const response=await login()
  assert.equal(response.status,303)
  const header=response.headers.getSetCookie().find(s=>s.startsWith('__Host-er='))
  assert.match(header,/Secure; HttpOnly; SameSite=Lax/)
  const cookie=header.split(';')[0]
  for(const path of ['/admin/','/admin/panel.js','/admin/panel.css']){
    const asset=await get(path,cookie)
    assert.equal(asset.status,200)
    assert.match(asset.headers.get('cache-control'),/no-store/)
  }
  assert.equal((await post('/editor',cookie,'https://other.invalid')).status,403)
  const view=await (await post('/editor',cookie)).json()
  assert.equal(view.login,'author')
  assert.ok(!JSON.stringify(view).includes('private-token'))
  revoked=false
  assert.equal((await post('/logout',cookie)).status,200)
  assert.ok(revoked)
  assert.equal((await post('/editor',cookie)).status,401)
  assert.equal((await get('/admin/panel.js',cookie)).status,401)
})
