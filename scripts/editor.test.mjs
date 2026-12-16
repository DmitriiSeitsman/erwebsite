import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {load,publish,Invalid} from './editor-git.mjs'
import {validate,byOrder} from '../src/model.ts'
test('Reject unsafe paths, protocols and invalid dates',()=>{
  const data={title:'Документ',body:'Документ',slug:'doc',url:'https://example.org'}
  assert.equal(validate({group:'documents',data}),'')
  for(const patch of [{slug:'../settings/home'},{url:'javascript:alert(1)'},{date:'2026-02-31'}]){
    assert.ok(validate({group:'documents',data:{...data,...patch}}))
  }
})
test('Isolated editorial push, cover, stale edits and main protection',async()=>{
  const start=process.cwd()
  const photo='data:image/webp;base64,'+readFileSync('public/images/photo0.webp').toString('base64')
  const tmp=mkdtempSync(join(tmpdir(),'er-test-'))
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
  try{
    process.chdir(tmp)
    git('init','-q','--bare','remote.git')
    git('init','-q','-b','main','work')
    process.chdir('work')
    git('remote','add','origin',join(tmp,'remote.git'))
    git('-c','user.name=Test','-c','user.email=test@example.org','commit','--allow-empty','-qm','Initial')
    git('push','-q','origin','main','main:editorial')
    const row={group:'news',data:{slug:'test',title:'Тест',summary:'Анонс',body:'Текст',cover:'media-'+createHash('sha256').update(photo).digest('hex').slice(0,24)}}
    await publish(load(),{...row,photo})
    assert.deepEqual(load().rows,[row])
    assert.ok(load().images[row.data.cover])
    await assert.rejects(publish(load(),row),Invalid)
    await publish(load(),{...row,base:row.data,data:{...row.data,title:'Обновление'}})
    await assert.rejects(publish(load(),{...row,base:row.data}),Invalid)
    assert.equal(load().rows[0].data.title,'Обновление')
    assert.equal(git('rev-parse','main'),git('rev-parse','origin/main'))
    assert.equal(git('status','--porcelain'),'')
  }finally{process.chdir(start);rmSync(tmp,{recursive:true,force:true})}
})

test('Leadership requires a role, position and uploaded portrait, with numeric ordering',()=>{
  const data={title:'Фамилия Имя Отчество',slug:'profile',summary:'Руководитель',body:'Должность',cover:'media-'+'a'.repeat(24),order:'2'}
  assert.equal(validate({group:'team',data}),'')
  for(const patch of [{summary:' '},{body:''},{cover:'neva'},{cover:'media-invalid'},{order:'0'},{order:'1000'}]){
    assert.ok(validate({group:'team',data:{...data,...patch}}))
  }
  assert.deepEqual([{...data,order:''},{...data,order:'10'},data].sort(byOrder).map(d=>d.order),['2','10',''])
})
