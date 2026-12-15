import {createServer} from 'node:http'
import {Readable} from 'node:stream'
import {pathToFileURL} from 'node:url'
import api from './api.mjs'

export function createEditor(env){
  if(!env.CLIENT_ID||!env.CLIENT_SECRET||!env.SESSION_KEY||Buffer.from(env.SESSION_KEY,'base64').length!==32)
    throw Error('Missing GitHub App settings or invalid SESSION_KEY')
  return createServer({requestTimeout:20000,headersTimeout:10000},async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    if(req.url==='/health'&&req.method==='GET'){
      res.writeHead(200,{'Content-Type':'text/plain'}).end('erwebsite-auth')
      return
    }
    if(!['/editor','/login','/exchange','/logout'].includes(req.url)||!['OPTIONS','POST'].includes(req.method)){
      res.writeHead(404).end()
      return
    }
    try{
      const request=new Request('http://localhost'+req.url,{method:req.method,headers:req.headers,
        ...(req.method==='POST'?{body:Readable.toWeb(req),duplex:'half'}:{})})
      const response=await api.fetch(request,env)
      res.writeHead(response.status,Object.fromEntries(response.headers))
      res.end(Buffer.from(await response.arrayBuffer()))
    }catch{res.writeHead(500).end()}
  })
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  createEditor(process.env).listen(4187,'127.0.0.1',()=>console.log('ERwebsite editor listening on loopback'))
}
