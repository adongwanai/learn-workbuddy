import {useEffect,useId,useRef} from 'react'
import type {Frame,Four,Lane} from './model'
import './s24.css'

type Layout = {nodes:Record<string,[number,number,string]>; edges:Record<string,string>; height:number}

// Keep the 17 directed edges of original.mmd. The two return routes run
// outside the retrieval chain, so they cannot be mistaken for a tool request.
const memory:Layout={
 height:252,
 nodes:{
  M1:[74,27,'项目日志'], M2:[206,27,'事实库'], M3:[602,27,'重新打开'],
  Q:[74,90,'用户提问'], R1:[206,90,'召回'], R2:[338,90,'候选记录'],
  R3:[470,90,'筛选'], R4:[602,90,'检索文字'], R5:[470,145,'取证'], R6:[602,145,'选择依据'],
  H1:[602,211,'组装提示'], H2:[470,211,'调用工具'], H3:[338,211,'写记录'], H4:[206,211,'回放']
 },
 edges:{
  'M1-M2':'M127 27 H149','M2-M3':'M259 27 H545','Q-R1':'M127 90 H149',
  'M2-R1':'M206 43 V70','R1-R2':'M259 90 H281','R2-R3':'M391 90 H413',
  'R3-R4':'M523 90 H545','R3-R5':'M470 106 V125','R5-R6':'M523 145 H545',
  'Q-H1':'M74 106 V172 Q74 180 82 180 H565 Q573 180 573 188 V191',
  'R4-H1':'M655 90 H666 Q674 90 674 98 V203 Q674 211 666 211 H659',
  'R6-H1':'M602 161 V191','H1-H2':'M549 211 H527','H2-H3':'M417 211 H395',
  'H3-H4':'M285 211 H263','H3-M1':'M308 227 V229 Q308 235 302 235 H174 M160 235 H15 Q8 235 8 228 V35 Q8 27 16 27 H17',
  'M3-H4':'M655 27 H686 Q694 27 694 35 V239 Q694 247 686 247 H175 Q167 247 167 239 V231'
 }
}
const tools:Layout={
 height:184,
 nodes:{
  call:[73,85,'工具请求'], ask:[245,85,'本次审批'], deny:[414,29,'拒绝'],
  work:[414,139,'处理器'],log:[606,29,'记录结果'],reply:[606,139,'返回结果'],done:[245,139,'结束']
 },
 edges:{
  'call-ask':'M126 85 H188','call-deny':'M73 69 V37 Q73 29 81 29 H357',
  'call-work':'M73 101 V134 Q73 140 79 140 H160 Q168 140 168 132 V117 Q168 111 174 111 H339 Q347 111 347 119 V139 H357',
  'ask-deny':'M298 85 H320 V29 H357','ask-work':'M298 85 H320 V131 Q320 139 328 139 H357',
  'work-reply':'M467 139 H549','deny-log':'M467 29 H549','log-reply':'M606 45 V119',
  'reply-done':'M578 155 V162 Q578 170 570 170 H253 Q245 170 245 162 V159'
 }
}

type Props={f:Frame;prev?:Frame;lane:Lane;select:(n:Lane)=>void;labels:Four;detail:boolean}
export function TraceDiagram({f,prev,lane,select,labels,detail}:Props){
 const mark=useId()
 const {id,node,paths,reset}=f.trace!
 const map=Object.hasOwn(memory.nodes,node)?memory:tools
 if(!map.nodes[node]||paths.some(edge=>!(edge in map.edges)))throw Error('unknown s24 path '+id)
 const scroll=useRef<HTMLDivElement>(null)
 useEffect(()=>{
   const container=scroll.current
   const target=container?.querySelector('[data-current=true]')
   if(!container||!target)return
   const follow=()=>{
     const box=container.getBoundingClientRect(),spot=target.getBoundingClientRect()
     if(spot.left<box.left||spot.right>box.right)
       container.scrollLeft+=(spot.left+spot.right-box.left-box.right)/2
   }
   follow()
   const observer=new ResizeObserver(follow)
   observer.observe(container)
   return ()=>observer.disconnect()
 },[id])
 const active=new Set(paths.flatMap(path=>path.split('-')))
 const before=prev&&!reset?prev.values:null
 return <div className={'rails cap-flow'+(f.failed?' rejected':'')} data-event={id}>
  <div className="cap-heading"><b>{id} · {map===memory?'记忆与回放':'工具分发'}</b>
   <span>{reset?'独立对照 · 重新取样':f.failed?'本次请求被拒绝':'当前步骤'}　<strong>{map.nodes[node][2]}</strong></span></div>
  <div ref={scroll} className="cap-scroll" tabIndex={0} role="region" aria-label="本步流程图，窄屏可横向滚动">
   <svg viewBox={'0 0 706 '+map.height} aria-label={id+' '+f.title} role="img">
    <defs>{['idle','route'].map(state=><marker key={state} id={mark+state} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto">
     <path d="M0 0L8 4L0 8Z" fill={state==='idle'?'#a1a1aa':f.failed?'#be123c':'#2563eb'}/>
    </marker>)}</defs>
    {Object.entries(map.edges).map(([key,d])=><path key={key} d={d} fill="none" stroke="#d4d4d8" strokeWidth="1.35" data-edge={key} markerEnd={'url(#'+mark+'idle)'}/>)}
    <g key={id}>{paths.map((key,i)=><path key={key} d={map.edges[key]} pathLength="1" className="cap-route" style={{animationDelay:(i*85)+'ms'}} markerEnd={'url(#'+mark+'route)'}/>)}</g>
    {Object.entries(map.nodes).map(([key,[x,y,text]])=>
     <g key={key} transform={'translate('+x+' '+y+')'} className="cap-node" data-kind={map===memory?key[0]:'tool'} data-current={key===node} data-reached={active.has(key)}>
      <rect x="-53" y="-16" width="106" height="32" rx="7"/>
      <text y="4.5" textAnchor="middle">{map===memory&&<tspan>{key}　</tspan>}{text}</text>
     </g>)}
   </svg>
  </div>
  <div className="cap-grid">
   {labels.map((label,i)=><button key={label} className="station" aria-pressed={i===lane} data-active={i===f.focus} onClick={()=>select(i as Lane)}>
     <span>{label}</span><strong>{f.values[i]}</strong>
     {detail&&<small>{before?before[i]===f.values[i]?'保持不变':'原为 '+before[i]:reset?'单独核对':'起始状态'}</small>}
   </button>)}
  </div>
  <div className="delta" aria-live="polite"><b>{labels[lane]}</b>　{before&&before[lane]!==f.values[lane]?before[lane]+' → ':''}{f.values[lane]}</div>
 </div>
}
