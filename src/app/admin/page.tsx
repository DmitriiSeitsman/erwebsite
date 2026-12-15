'use client'
import {useEffect} from 'react'

const api=process.env.NEXT_PUBLIC_EDITOR_API||'https://auth-er.seitsman.com'
export default function Entry(){
  useEffect(()=>{
    // This is the existing registered GitHub callback. Only relay known
    // parameters to the fixed editor origin. PKCE and state live on the VDS.
    const query=new URLSearchParams(location.search)
    const returning=query.has('code')||query.has('error')
    const target=new URL(returning?'/callback':'/admin/',api)
    if(returning){
      for(const field of ['code','state','error'])if(query.has(field))target.searchParams.set(field,query.get(field)!)
      history.replaceState(null,'',location.pathname)
    }
    location.replace(target.href)
  },[])
  return <section className="wrap" style={{paddingBlock:'12vh'}}>
    <h1>Вход в редакцию</h1>
    <div className="actions"><a href={api+'/admin/'}>Перейти к авторизации</a></div>
  </section>
}
