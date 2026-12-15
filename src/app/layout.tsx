import {settings} from '../records'
import Link from 'next/link'
import { Mark } from './art'
import { Navigation } from './navigation'
import { getNews } from '../news'
import '@fontsource-variable/manrope'
import './styles.css'
export const metadata = { title: 'Женское движение «Единой России» · Санкт-Петербург', robots: { index: false, follow: false } }
export default function Layout({ children }: { children: React.ReactNode }) {
  const contacts=settings('contacts')
  const items=getNews().map(n=>({title:n.title,text:n.summary+' '+n.body,url:'/news/'+n.slug+'/'}))
  return <html lang="ru"><body>
    <header><div className="wrap row">
      <Link href="/" className="brand"><Mark/><span>Женское движение<br/>«Единой России»<strong>{contacts.title}</strong></span></Link>
      <Navigation items={items}/>
    </div></header>
    <main>{children}</main>
    <footer id="contacts"><div className="wrap">
      <h2>Контакты</h2><p style={{whiteSpace:"pre-line"}}>{contacts.body}</p>
      <div className="row"><a href={contacts.regional}>Региональное отделение ↗</a>
      <a href={contacts.federal}>Федеральный сайт ↗</a>
      <Link href="/">На главную ↑</Link></div>
      <small>Демонстрационная версия. Тексты и даты приведены для примера. Иллюстрации созданы с помощью ИИ.</small>
    </div></footer>
  </body></html>
}
