// Only the static export is served. Never expose the checkout or Git credentials.
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {readFileSync,realpathSync} from 'node:fs'
import {extname,sep} from 'node:path'
import {load,publish,Invalid} from './editor-git.mjs'
const root=realpathSync('out')
const token=randomBytes(32).toString('hex')
const host='127.0.0.1:4186'
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain','.json':'application/json'}
createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cache-Control','no-store')
  const fail=(status,error)=>res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify({error}))
  if(req.headers.host!==host)return fail(403,'Host')
  if(req.method==='POST'&&req.url==='/editor-api'){
    if(req.headers.origin!=='http://'+host||req.headers.authorization!=='Bearer '+token||
      req.headers['content-type']!=='application/json')return fail(403,'Откройте свежую ссылку из терминала.')
    try{
      const data=[]
      let size=0
      for await(const buf of req){size+=buf.length;if(size>1500000)return fail(413,'Материал слишком большой');data.push(buf)}
      const {save}=JSON.parse(Buffer.concat(data))
      const state=load()
      if(save)await publish(state,save)
      res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(state))
    }catch(err){
      fail(409,err instanceof Invalid?err.message:'Ошибка Git или изображения. Проверьте подключение, доступ к editorial и обновите данные.')
    }
    return
  }
  try{
    const path=decodeURIComponent(new URL(req.url,'http://'+host).pathname)
    if(req.method!=='GET'||!path.startsWith('/erwebsite/'))return fail(404,'Not found')
    const asset={'/erwebsite/admin/':'panel.html','/erwebsite/admin/panel.js':'panel.js','/erwebsite/admin/panel.css':'panel.css','/erwebsite/admin/records.json':'records.json'}[path]
    if(asset)return res.writeHead(200,{'Content-Type':types[extname(asset)]}).end(readFileSync('auth/dist/'+asset))
    const file=realpathSync(root+path.slice('/erwebsite'.length)+(path.endsWith('/')?'index.html':''))
    if(!file.startsWith(root+sep)||!Object.hasOwn(types,extname(file)))return fail(404,'Not found')
    const bytes=readFileSync(file)
    res.writeHead(200,{'Content-Type':types[extname(file)]}).end(bytes)
  }catch{fail(404,'Not found')}
}).listen(4186,'127.0.0.1',()=>console.log('Личная ссылка на время работы редактора. Не пересылайте её.\nhttp://'+host+'/erwebsite/admin/#'+token))
