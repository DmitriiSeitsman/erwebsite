import {build} from 'esbuild'
import {mkdirSync,writeFileSync,readFileSync,readdirSync} from 'node:fs'
import {createRequire} from 'node:module'
const dir='auth/dist/'
mkdirSync(dir,{recursive:true})
const opts={bundle:true,jsx:'automatic',minify:true,define:{'process.env.NODE_ENV':'"production"'}}
await build({...opts,entryPoints:['auth/panel.tsx'],outfile:dir+'panel.js'})
const art=await build({...opts,entryPoints:['auth/login.tsx'],platform:'node',format:'cjs',packages:'external',write:false})
const mod={exports:{}}
new Function('module','exports','require',art.outputFiles[0].text)(mod,mod.exports,createRequire(import.meta.url))
const font=['cyrillic','latin'].map(lang=>{
  const bytes=readFileSync('node_modules/@fontsource-variable/manrope/files/manrope-'+lang+'-wght-normal.woff2')
  return '@font-face{font-family:"Manrope Variable";font-weight:200 800;src:url(data:font/woff2;base64,'+bytes.toString('base64')+') format("woff2");unicode-range:'+(lang==='latin'?'U+0000-024F,U+2000-206F':'U+0400-052F')+'}'
}).join('')
const head='<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Редакция · Женское движение Санкт-Петербурга</title>'
const css=readFileSync('auth/login.css','utf8')
writeFileSync(dir+'login.html',head+'<style>'+font+css+'</style><body><main>'+mod.exports.art+
  '<p>Женское движение<br><b>Санкт-Петербург</b></p><h1>Вход в редакцию</h1><div>Доступ для редакторов сайта</div><a class="enter" href="/login">Войти через GitHub <span>→</span></a><a href="https://dmitriiseitsman.github.io/erwebsite/">Вернуться на сайт</a></main></body></html>')
writeFileSync(dir+'panel.css',font+readFileSync(dir+'panel.css','utf8'))
const prefix=process.argv.includes('--local')?'/erwebsite/admin/':'/admin/'
writeFileSync(dir+'panel.html',head+'<link rel="stylesheet" href="'+prefix+'panel.css"><body><main id="panel" style="text-align:inherit">Загружаем редакцию…</main><script src="'+prefix+'panel.js" defer></script></body></html>')
if(process.argv.includes('--local')){
  const published=readdirSync('content').flatMap(group=>readdirSync('content/'+group).filter(f=>f.endsWith('.json')).map(f=>({group,data:JSON.parse(readFileSync('content/'+group+'/'+f))})))
  writeFileSync(dir+'records.json',JSON.stringify({published,photos:[]}))
}
