import {readdirSync} from 'node:fs'
import {getRecords} from '../../records'
import {sections,type Group} from '../../model'
import Dashboard from './dashboard'
import './admin.css'

export const metadata={title:'Редакция · Женское движение Санкт-Петербурга'}
export default function Admin(){
  const records=(Object.keys(sections) as Group[]).flatMap(group=>getRecords(group).map(data=>({group,data})))
  const photos=readdirSync('public/images').filter(n=>/^media-[a-f0-9]{24}\.webp$/.test(n)).map(n=>n.slice(0,-5))
  return <Dashboard published={records} photos={photos}/>
}
