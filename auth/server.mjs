import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {route} from './api.mjs'
import {Failure} from './editor.mjs'

const assets=new Map([['/admin/',['panel.html','text/html']],['/admin/panel.js',['panel.js','text/javascript']],['/admin/panel.css',['panel.css','text/css']]])
const nonce=()=>randomBytes(32).toString('base64url')
const cookie=(name,value,ttl)=>'__Host-'+name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+ttl
export function createEditor(env){
  if(!env.CLIENT_ID||!env.CLIENT_SECRET||!env.SESSION_KEY||Buffer.from(env.SESSION_KEY,'base64').length!==32)
    throw Error('Missing GitHub App settings or invalid SESSION_KEY')
  const origin=env.EDITOR_ORIGIN||'https://auth-er.seitsman.com'
  const sessions=new Map(),pending=new Map()
  const file=name=>readFileSync(new URL('./dist/'+name,import.meta.url))
  const login=file('login.html').toString()
  const panel=new Map(Array.from(assets,([path,[name,type]])=>[path,{content:file(name),type}]))
  const cleanup=()=>{
    for(const entries of [sessions,pending])for(const [id,item] of entries)if(item.end<=Date.now())entries.delete(id)
  }
  const timer=setInterval(cleanup,60000).unref()
  const server=createServer({requestTimeout:20000,headersTimeout:10000},async(req,res)=>{
    res.setHeader('Cache-Control','private, no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('X-Robots-Tag','noindex')
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src data:; img-src 'self' data: https://dmitriiseitsman.github.io https://raw.githubusercontent.com; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
    const send=(status,body,type='text/plain')=>res.writeHead(status,{'Content-Type':type+'; charset=utf-8'}).end(body)
    const json=(status,obj)=>send(status,JSON.stringify(obj),'application/json')
    const redirect=location=>res.writeHead(303,{Location:location}).end()
    const get=name=>(req.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith('__Host-'+name+'='))?.split('=')[1]
    const sid=get('er'),session=sessions.get(sid)
    const forget=()=>{sessions.delete(sid);res.setHeader('Set-Cookie',cookie('er','',0))}
    const errorPage=(status,text)=>send(status,login.replace('Вход в редакцию',status===403?'Доступ запрещён':'Вход не выполнен').replace('Доступ для редакторов сайта',text),'text/html')
    try{
      const url=new URL(req.url,'http://localhost')
      const path=url.pathname
      if(session?.end<=Date.now())forget()
      const valid=session&&sessions.has(sid)
      if(req.method==='GET'){
        if(path==='/health/publish')return send(200,'erwebsite-publish-v2')
        if(path==='/health')return send(200,'erwebsite-auth')
        if(path==='/'||path==='/admin')return redirect('/admin/')
        if(path==='/login'){
          if(valid)return redirect('/admin/')
          if(pending.size>=2000)return send(429,'Попробуйте позже')
          const start=await route('/login',null,env,{})
          const id=nonce()
          pending.delete(get('attempt'))
          pending.set(id,{...start,end:Date.now()+600000})
          res.setHeader('Set-Cookie',cookie('attempt',id,600))
          return redirect(start.url)
        }
        if(path==='/callback'){
          const id=get('attempt'),attempt=pending.get(id)
          if(!attempt||attempt.end<=Date.now()||attempt.state!==url.searchParams.get('state'))
            return errorPage(401,'Начните вход заново в этой вкладке.')
          pending.delete(id)
          const clear=cookie('attempt','',0)
          res.setHeader('Set-Cookie',clear)
          if(url.searchParams.has('error'))return errorPage(401,'Вы отменили вход.')
          const result=await route('/exchange',null,env,{...attempt,code:url.searchParams.get('code')})
          const next=nonce()
          sessions.delete(sid)
          sessions.set(next,{...result,end:Date.now()+result.ttl*1000})
          res.setHeader('Set-Cookie',[clear,cookie('er',next,result.ttl)])
          return redirect('/admin/')
        }
        if(path==='/admin/'&&!valid)return send(200,login,'text/html')
        const asset=panel.get(path)
        if(!asset)return send(404,'Not found')
        if(!valid)return send(401,'Войдите через GitHub')
        return send(200,asset.content,asset.type)
      }
      if(req.method!=='POST'||!['/editor','/publish','/session','/logout'].includes(path))return send(404,'Not found')
      if(req.headers.origin!==origin||req.headers['content-type']!=='application/json')return json(403,{error:'Запрос отклонён'})
      if(!valid)return json(401,{error:'Войдите через GitHub'})
      const info={job:session.job,login:session.login,id:String(session.id),ttl:Math.max(0,Math.floor((session.end-Date.now())/1000))}
      if(path==='/session')return json(200,info)
      const internal={headers:new Headers({Authorization:'Bearer '+session.session})}
      if(path==='/logout'){
        forget()
        const revoked=await route('/logout',internal,env,{}).then(()=>true,()=>false)
        return json(200,{revoked})
      }
      let size=0
      const chunks=[]
      for await(const part of req){
        size+=part.length
        if(size>1500000)return json(413,{error:'Материал слишком большой'})
        chunks.push(part)
      }
      if(!sessions.has(sid)||session.end<=Date.now())return json(401,{})
      const body=JSON.parse(Buffer.concat(chunks).toString())
      const result=await route(path,internal,env,body,session)
      if(!sessions.has(sid))return json(401,{})
      return json(200,{...info,...result})
    }catch(error){
      const status=error instanceof Failure?error.status:502
      if(req.method==='GET')return errorPage(status,status===403?'Нужны права записи в erwebsite.':'Повторите вход через GitHub.')
      if([401,403].includes(status))forget()
      return json(status,{error:error instanceof Failure?error.message:'Ошибка связи с GitHub.'})
    }
  })
  server.on('close',()=>clearInterval(timer))
  return server
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  createEditor(process.env).listen(4187,'127.0.0.1',()=>console.log('ERwebsite editor listening on loopback'))
