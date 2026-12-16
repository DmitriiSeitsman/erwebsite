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
  assert.equal((await post('/publish')).status,401)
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
  assert.equal((await post('/publish',cookie,'https://other.invalid')).status,403)
  const view=await (await post('/editor',cookie)).json()
  assert.equal(view.login,'author')
  assert.ok(!JSON.stringify(view).includes('private-token'))
  revoked=false
  assert.equal((await post('/logout',cookie)).status,200)
  assert.ok(revoked)
  assert.equal((await post('/editor',cookie)).status,401)
  assert.equal((await get('/admin/panel.js',cookie)).status,401)
})

import {publish,start} from './publish.mjs'
const article={group:'news',data:{slug:'test',title:'Пример',summary:'Анонс',body:'Текст'}}
function scenario(mode='ok'){
  let head=mode==='extra'?'other':'base'
  const writes=[]
  const file={mode:'100644',type:'blob',path:'content/news/test.json',sha:'item'}
  async function api(url,method='GET',body){
    const path=url.slice(repo.length)
    if(method!=='GET')writes.push({path,body})
    if(path==='')return info
    if(path==='/actions/workflows/pages.yml')return {}
    if(path.startsWith('/pulls?'))return []
    if(path==='/git/ref/heads/main')return {object:{sha:'base'}}
    if(path==='/git/ref/heads/editorial')return {object:{sha:head}}
    if(path==='/compare/base...other')return {status:'ahead'}
    if(path==='/git/trees/other?recursive=1')return {tree:[{...file,path:'content/news/hidden.json'}]}
    if(path==='/git/commits/base')return {tree:{sha:'base'}}
    if(path==='/git/trees/base?recursive=1')return {tree:[]}
    if(path==='/git/blobs')return {sha:'item'}
    if(path==='/git/trees')return {sha:'tree'}
    if(path==='/git/commits')return {sha:'checked'}
    if(path==='/git/refs/heads/editorial'){assert.equal(body.force,false);head=body.sha;return {}}
    if(path==='/git/trees/checked?recursive=1')return {tree:[file]}
    if(path==='/pulls')return {number:42}
    if(path.startsWith('/actions/workflows/pages.yml/runs?')){
      const push=path.includes('event=push')
      const sha=push?'release':'checked'
      assert.ok(path.endsWith('head_sha='+sha))
      return {workflow_runs:[{event:push?'push':'pull_request',status:'completed',head_sha:sha,
        head_branch:push?'main':'editorial',head_repository:info,conclusion:mode===(push?'deploy':'build')?'failure':'success'}]}
    }
    if(path==='/pulls/42')return {state:'open',head:{repo:info,ref:'editorial',sha:mode==='race'?'changed':head},
      base:{repo:info,ref:'main',sha:'base'}}
    if(path==='/pulls/42/merge')return {merged:true,sha:'release'}
    throw Error(path)
  }
  return {api,writes}
}
test('Publish pins the tested commit, syncs editorial and waits for Pages',async()=>{
  const {api,writes}=scenario()
  const job={}
  await publish(api,article,job)
  assert.equal(job.success,true)
  assert.deepEqual(writes.at(-2),{path:'/pulls/42/merge',body:{sha:'checked',merge_method:'merge'}})
  assert.deepEqual(writes.at(-1),{path:'/git/refs/heads/editorial',body:{sha:'release',force:false}})
})
for(const mode of ['extra','build','race','deploy'])test('Publish stops safely on '+mode,async()=>{
  const {api,writes}=scenario(mode)
  const job={}
  await assert.rejects(publish(api,article,job),{status:409})
  assert.equal(Boolean(job.success),false)
  if(mode==='extra')assert.equal(writes.length,0)
  assert.equal(writes.some(w=>w.path.endsWith('/merge')),mode==='deploy')
  assert.equal(!!job.merged,mode==='deploy')
})
test('Double click cannot start a second release',async()=>{
  const {api}=scenario()
  const {job}=start(api,article,{})
  assert.throws(()=>start(api,article,{}),{status:409})
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(job.success,true)
  assert.equal(job.active,false)
})

for(const overlap of [false,true])test('Diverged editorial and main, same file changed on main = '+overlap,async()=>{
  const mock=scenario()
  const file={mode:'100644',type:'blob',path:'content/news/test.json',sha:'item'}
  const old={...file,sha:'old'}
  const code={...file,path:'auth/server.mjs',sha:'updated'}
  let head='pending'
  const writes=[]
  async function api(url,method='GET',body){
    const path=url.slice(repo.length)
    if(method!=='GET')writes.push({path,body})
    if(path==='/git/ref/heads/editorial')return {object:{sha:head}}
    if(path==='/compare/base...pending')return {status:'diverged',merge_base_commit:{sha:'common'}}
    if(path==='/git/trees/common?recursive=1')return {tree:[old]}
    if(path==='/git/trees/pending?recursive=1')return {tree:[file]}
    if(path==='/git/trees/base?recursive=1')return {tree:[code,overlap?{...old,sha:'someone-else'}:old]}
    if(path==='/git/trees'){
      assert.deepEqual(body,{base_tree:'base',tree:[file]})
      return {sha:'combined'}
    }
    if(path==='/git/commits'){
      assert.deepEqual(body.parents,['pending','base'])
      assert.equal(body.tree,'combined')
      return {sha:'checked'}
    }
    if(path==='/git/refs/heads/editorial')head=body.sha
    if(path==='/git/commits/checked')return {tree:{sha:'combined'}}
    if(['/git/trees/combined?recursive=1','/git/trees/checked?recursive=1'].includes(path))return {tree:[code,file]}
    if(path==='/git/blobs/item')return {content:Buffer.from(JSON.stringify(article.data)).toString('base64')}
    return mock.api(url,method,body)
  }
  const job={}
  if(overlap){
    await assert.rejects(publish(api,article,job),/Один файл изменён/)
    assert.equal(writes.length,0)
  }else{
    await publish(api,article,job)
    assert.equal(job.success,true)
    assert.equal(head,'release')
    assert.equal(writes.filter(w=>w.path==='/git/commits').length,1)
  }
})

test('Denied request identifies the operation privately and retains the draft',async t=>{
  const {github}=await import('./editor.mjs')
  const {api}=scenario()
  const logs=[]
  t.mock.method(console,'error',(...args)=>logs.push(args.join(' ')))
  t.mock.method(globalThis,'fetch',async()=>new Response('denied',{status:403,headers:{'x-accepted-github-permissions':'pull_requests=write'}}))
  const {job}=start((path,method,body)=>path===repo+'/pulls'&&method==='POST'?github('test-only')(path,method,body):api(path,method,body),article,{})
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(job.active,false)
  assert.equal(job.step,3)
  assert.match(job.message,/Черновик сохранён/)
  assert.doesNotMatch(job.message,/GitHub|PR|ветк/)
  assert.ok(logs[0].includes(job.code)&&logs[0].includes('POST /pulls')&&logs[0].includes('pull_requests=write'))
  assert.ok(!logs[0].includes('test-only'))
})

test('Lost PR response and transient status errors recover without a second write',async()=>{
  const mock=scenario()
  let creates=0,reads=0
  const job={}
  await publish(async(path,method,body)=>{
    if(path===repo+'/pulls'&&method==='POST'){creates++;throw new Error('timeout')}
    if(creates&&path.includes('/pulls?'))return [{number:42,title:'ERwebsite · news/test',head:{sha:'checked',repo:info},base:{sha:'base'}}]
    if(path.includes('/runs?')&&++reads===1)throw new Error('temporary error')
    return mock.api(path,method,body)
  },article,job,async()=>{})
  assert.equal(creates,1)
  assert.equal(reads,3)
  assert.equal(job.success,true)
})

const meeting={group:'events',data:{slug:'meet',title:'Встреча',body:'Описание',date:'2027-01-15',time:'12:00',venue:'Зал'}}
function removalScenario(row,mode='ok'){
  const mock=scenario(mode)
  const file={path:'content/'+row.group+'/'+row.data.slug+'.json',mode:'100644',type:'blob',sha:'item'}
  const image={...file,path:'public/images/photo0.webp',sha:'keep'}
  const api=async(url,method='GET',body)=>{
    const path=url.slice(repo.length)
    if(path==='/git/trees/base?recursive=1')return {tree:[file,image]}
    if(path==='/git/blobs/item')return {content:Buffer.from(JSON.stringify(row.data)).toString('base64')}
    if(path==='/git/trees/checked?recursive=1')return {tree:mode==='extraDeletion'?[]:[image]}
    if(mode==='retry'){
      if(path==='/git/ref/heads/editorial')return {object:{sha:'checked'}}
      if(path==='/compare/base...checked')return {status:'ahead'}
      if(path.startsWith('/pulls?'))return [{number:42,title:'ERwebsite · Удаление · news/test',head:{sha:'checked'}}]
      if(path==='/pulls/42')return {state:'open',head:{repo:info,ref:'editorial',sha:'checked'},base:{repo:info,ref:'main',sha:'base'}}
    }
    return mock.api(url,method,body)
  }
  return {api,writes:mock.writes,file}
}
for(const row of [article,meeting])test('Delete only the selected published '+row.group+' record after checks',async()=>{
  const {api,writes,file}=removalScenario(row)
  const {job}=start(api,row,{},true)
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(job.success,true)
  assert.match(job.message,/удалён/)
  assert.deepEqual(writes[0],{path:'/git/trees',body:{base_tree:'base',tree:[{...file,sha:null}]}})
  assert.equal(writes.at(-2).path,'/pulls/42/merge')
})
test('Removal rejects stale content, other sections and non-writers',async()=>{
  const {api,writes}=removalScenario(article)
  await assert.rejects(publish(api,{...article,data:{...article.data,title:'old'}},{removing:true}),/изменился/)
  assert.throws(()=>start(api,{...article,group:'team'},{},true),{status:400})
  await assert.rejects(publish(async()=>({...info,permissions:{push:false}}),article,{removing:true}),{status:403})
  assert.equal(writes.length,0)
})
for(const mode of ['extraDeletion','race','build'])test('Removal blocks merge on '+mode,async()=>{
  const {api,writes}=removalScenario(article,mode)
  await assert.rejects(publish(api,article,{removing:true}),{status:409})
  assert.ok(!writes.some(w=>w.path.endsWith('/merge')))
})
test('Interrupted deletion resumes without duplicate commits or PRs',async()=>{
  const {api,writes}=removalScenario(article,'retry')
  const job={removing:true}
  await publish(api,article,job)
  assert.ok(job.success)
  assert.deepEqual(writes.map(w=>w.path),['/pulls/42/merge','/git/refs/heads/editorial'])
})
