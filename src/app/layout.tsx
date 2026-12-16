import {getRecords,settings} from '../records'
import Link from 'next/link'
import { Mark } from './art'
import { Navigation } from './navigation'
import { getNews } from '../news'
import '@fontsource-variable/manrope'
import './public.css'
import './card-lift.css'
export const metadata = { title: 'Женское движение «Единой России» · Санкт-Петербург', robots: { index: false, follow: false } }
export default function Layout({ children }: { children: React.ReactNode }) {
  const contacts=settings('contacts')
  const items=getNews().map(n=>({title:n.title,text:n.summary+' '+n.body,url:'/news/'+n.slug+'/'}))
  return <html lang="ru"><body>
    <header><div className="wrap row">
      <Link href="/" className="logo"><Mark/><span>Женское движение<br/>«Единой России»<strong>{contacts.title}</strong></span></Link>
      <Navigation items={items} topics={getRecords('directions').map(({slug,title})=>({slug,title}))}/>
    </div></header>
    <main>{children}</main>
    <footer id="contacts"><div className="wrap block">
      <h2>Контакты</h2><p style={{whiteSpace:"pre-line"}}>{contacts.body}</p>
      <div className="links"><a href={contacts.regional}>Региональное отделение ↗</a>
      <a href={contacts.federal}>Федеральный сайт ↗</a>
      <Link href="/">На главную ↑</Link></div>
      <small>Демонстрационная версия. Тексты и даты приведены для примера. Иллюстрации созданы с помощью ИИ.</small>
    </div></footer>
  </body></html>
}
