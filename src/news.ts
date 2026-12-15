import {getRecords} from './records'
export type {Entry as News} from './model'
export function getNews(){
  return getRecords('news').sort((a,b)=>(b.date||'').localeCompare(a.date||''))
}
