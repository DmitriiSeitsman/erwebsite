'use client'
import {useRef,type ReactNode} from 'react'
import {X} from 'lucide-react'
import {dateLabel,type Entry} from '../model'
export function Detail({item,children,id,className}:{item:Entry;children:ReactNode;id?:string;className:string}){
  const dialog=useRef<HTMLDialogElement>(null)
  return <>
    <button id={id} className={className} aria-haspopup="dialog" onClick={()=>dialog.current?.showModal()}>{children}</button>
    <dialog ref={dialog} aria-label={item.title}>
      <button className="close" aria-label="Закрыть" onClick={()=>dialog.current?.close()}><X/></button>
      <h3>{item.title}</h3>
      {item.date&&<p>{dateLabel(item.date)} · {item.time} МСК</p>}
      {item.venue&&<p>{item.venue}</p>}
      <p>{item.body}</p>
      {item.url&&<a className="resource" href={item.url}>Подробнее ↗</a>}
    </dialog>
  </>
}
