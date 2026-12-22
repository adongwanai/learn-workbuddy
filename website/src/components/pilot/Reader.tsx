import {useEffect,useMemo,useRef,useState} from 'react'
import type {Chapter,Frame} from './model'

export function Reader({data,source,f,line,onLine}:{data:Chapter;source:string;f:Frame;line:number;onLine:(n:number)=>void}){
 const rows=useMemo(()=>source.replace(/\n$/,'').split('\n'),[source])
 const [term,search]=useState(''),[folded,fold]=useState(false),[status,tell]=useState('')
 const index=useMemo(()=>rows.flatMap((s,i)=>/^\s*(?:async )?(?:class|def) /.test(s)?[i+1]:[]),[rows])
 const results=term?rows.flatMap((s,i)=>s.toLowerCase().includes(term.toLowerCase())?[i+1]:[]):[]
 const range=f.refs.find(([a,b])=>line>=a&&line<=b)??[line,line]
 const scroller=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const box=scroller.current,target=box?.querySelector<HTMLElement>('[aria-current]')
  if(box&&target){ box.scrollTop=target.offsetTop-70;box.scrollLeft=0 }
 },[line,folded])
 async function copy(text:string){
   try{await navigator.clipboard.writeText(text);tell('已复制')}catch{tell('请选择源码手动复制')}
 }
 const [a,b]=range
 return <>
   <span className="pilot-sr" role="status">第 {line} 行，{rows[line-1]}</span>
   <p>{f.title} · {f.text}</p>
   <div className="tools">{f.refs.map(([from,to])=><button key={from} aria-pressed={a===from} onClick={()=>onLine(from)}>L{from}–{to}</button>)}
    <a href={'https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/'+data.path+'/code.py#L'+a+'-L'+b}>上游源码 ↗</a></div>
   <div className="tools">
    <select aria-label="类与函数" value="" onChange={e=>onLine(+e.target.value)}><option disabled value="">类与函数</option>
    {index.map(n=><option key={n} value={n}>{n} · {rows[n-1].trim().split('(')[0]}</option>)}</select>
    <input type="search" aria-label="查找源码" placeholder="查找源码" value={term} onChange={e=>search(e.target.value)}/>
    <button disabled={!results.length} onClick={()=>onLine(results.find(n=>n>line)??results[0])}>下一处 {term&&'· '+results.length}</button>
    <button onClick={()=>fold(!folded)}>{folded?'展开全文':'只看片段'}</button>
   </div>
   <div className="code-lines" ref={scroller} tabIndex={0} role="region" aria-label={'原始 Python，当前第 '+line+' 行'}>
    {rows.map((row,i)=>{const active=i+1>=a&&i+1<=b
      if(folded&&!active)return null
      return <div key={i} aria-current={i+1===line?'location':undefined} className={active?'selected':''}><span>{i+1}</span><code>{row}</code></div>})}
   </div>
   <div className="tools"><button onClick={()=>copy(rows.slice(a-1,b).join('\n'))}>复制片段</button><button onClick={()=>copy(source)}>复制全文</button><small role="status">{status}</small></div>
 </>
}
