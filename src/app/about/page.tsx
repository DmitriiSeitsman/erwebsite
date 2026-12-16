import Link from 'next/link'
import {Clubs} from '../clubs'
import {imageUrl} from '../cards'

export const metadata={title:'О проекте · Женское движение «Единой России» · Санкт-Петербург'}

export default function About(){
  return <>
    <section className="wrap project-banner">
      <img src={imageUrl('petersburg')} alt="" fetchPriority="high"/>
      <small>Санкт-Петербург · Региональная площадка</small>
      <h1>Женское движение<br/>Единой России</h1>
      <p>Объединяем женщин Петербурга, поддерживаем семьи, раскрываем возможности и помогаем общественным инициативам становиться реальными делами.</p>
      <div className="project-actions">
        <a href="#directions">Познакомиться с клубами</a>
        <Link href="/contest/">Участвовать в конкурсе</Link>
      </div>
    </section>
    <Clubs/>
  </>
}
