import Link from 'next/link'
import './styles.css'
export const metadata = { title: 'Женское движение «Единой России» · Санкт-Петербург', robots: { index: false, follow: false } }
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ru"><body>
    <header><Link href="/">Женское движение «Единой России»</Link><span>Санкт-Петербург</span></header>
    <main><small>Демонстрационная версия</small>{children}</main>
  </body></html>
}
