import {sourceText,explain} from '../../loader.js'
import {UnitFlow} from './UnitFlow'
import {Compute} from './Compute'
import {TraceDiagram} from './S24Flow'
import {Compare,savedPair,restorePair} from './S24Compare'
import {useCheckpoint,useResume,type Update} from '../../records/link'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Original} from './Original'
import {Diagram} from './Diagram'
import {Reader} from './Reader'
import {Challenge} from './Challenge'
import {Icon} from './Icon'
import {initial,locator,parse,validate,views,type Chapter,type Place,type View} from './model'

export default function Playground({data:d,integrated,compute,events,total,excerpts,children,fingerprint}:{integrated:boolean;compute:boolean;fingerprint:string;events:[string,string,string,string,number,number][];data:Chapter;total:number;excerpts:Record<number,string>;children:ReactNode}){
 validate(d,total)
 const [p,put]=useState<Place>(()=>initial(d)),[running,play]=useState(false)
 const [continuous,through]=useState(true),[speed,rate]=useState(1),[detail,expand]=useState(false)
 const [side,pin]=useState(false),[other,pair]=useState(''),[ready,start]=useState(false)
 const [ref,inspect]=useState<{title:string;text:string;refs:[number,number][]}|null>(null)
 const [event,pickEvent]=useState(0),[opened,openEvents]=useState(false)
 const [source,storeSource]=useState(''),[failure,fail]=useState(''),[attempt,retry]=useState(0)
 const wantsSource=side||p.view==='source'
 const [paragraph,returnTo]=useState<HTMLAnchorElement|null>(null)
 const origin=useRef<HTMLElement|null>(null)
 const returnSelector=useRef('')
 const cap=d.key==='s24',unit=!!d.sheet||d.key==='s01'||d.key==='s03',linked=unit||cap
 const [last,setLast]=useState<View>('learn')
 const saved=useRef(new Map<string,Place>()), offset=useRef(0)
 const trial=d.trials.find(t=>t.id===p.id)!,steps=trial.frames
 const f=steps[p.step],prev=steps[p.step-1],end=p.step===steps.length-1
 const eventIndex=linked?events.findIndex(row=>row[0]===f.at):event
 const record=events[eventIndex]
 const comparison=d.trials.find(t=>t.id===other&&t.id!==p.id)
 const counterpart=comparison?.frames.find(item=>unit?item.phase===f.phase:item.at===f.at)
 // Compare branch decisions separately from different input sizes.
 const diverge=comparison?steps.findIndex((item,i)=>{
   const b=comparison.frames[i]
   return !b||(unit?item.phase!==b.phase||item.values.some((v,j)=>v!==b.values[j]):item.at!==b.at||item.decision!==b.decision)||!!item.failed!==!!b.failed
 }): -1
 const extra=comparison&&diverge<0&&comparison.frames.length>steps.length?comparison.frames[steps.length]:null
 function change(next:Place){
   put(next)
   if(!integrated)history.replaceState(null,'',locator(next,d))
   else {
     // Opening a shared locator is passive. Gestures write only through the records switch.
     const direct=!!location.hash
     if(direct)history.replaceState(null,'',location.pathname+location.search)
     if(direct||next.view!==p.view)window.dispatchEvent(new CustomEvent(d.key+':view',{detail:next.view}))
   }
 }
 function step(n:number,manual=true){
   const next=steps[n]
   if(!next)return
   inspect(null)
   if(manual||n===steps.length-1||(!continuous&&next.stop))play(false)
   change({...p,step:n,lane:next.focus,line:next.refs[0][0]})
 }
 function seekEvent(id:string,view:View=p.view){
   const target=d.trials.find(t=>t.id===id[0])
   const n=target?.frames.findIndex(f=>f.at===id)??-1
   if(!target||n<0)return
   const frame=target.frames[n]
   if(p.id!==target.id)saved.current.set(p.id,p)
   inspect(null);play(false)
   change({id:target.id,step:n,lane:frame.focus,line:frame.refs[0][0],view})
 }
 function chooseEvent(index:number){
   if(linked)seekEvent(events[index][0])
   else pickEvent(index)
 }
 function switchCase(id:string){
   const next=d.trials.find(t=>t.id===id)
   if(!next||id===p.id)return
   saved.current.set(p.id,p)
   inspect(null);play(false);pair('')
   const first=next.frames[0]
   change({...saved.current.get(id)??{id,step:0,lane:first.focus,line:first.refs[0][0]},view:p.view})
 }
 // Keep the actual link when possible. Simulation controls remount on return.
 function rememberEntry(el:HTMLElement|null){
   offset.current=window.scrollY
   origin.current=el
   returnSelector.current=el?.closest('.events')?'.events .event-source':
     el?.closest('.cap-origin')?'.cap-origin button:last-child':
     el?.closest('#simulate')?'#simulate .panel .tools button':'.views a[aria-current]'
 }
 function focusReader(){
   window.requestAnimationFrame(()=>document.querySelector<HTMLElement>('.reader .return')?.focus())
 }
 function switchView(view:View,line?:number,range?:[number,number],label?:string){
   inspect(range?{title:label??'正文引用',text:'查看本章固定版行段。返回后可以从原处继续。',refs:[range]}:null)
   if(view==='source'||view==='explore'||(cap&&p.view==='source'))play(false)
   if(p.view!=='source'&&view==='source'){setLast(p.view);rememberEntry(document.activeElement as HTMLElement|null)}
   pin(false)
   change({...p,view,line:line??p.line})
   window.requestAnimationFrame(()=>document.getElementById('choices')?.scrollIntoView({block:'start'}))
   if(view==='source')focusReader()
 }
 function back(){
   inspect(null)
   if(returnSelector.current==='.events .event-source')openEvents(true)
   if(side)pin(false)
   else change({...p,view:last})
   window.requestAnimationFrame(()=>{
     const entry=origin.current
     const target=entry?.isConnected&&entry.getClientRects().length?entry:
       document.querySelector<HTMLElement>(returnSelector.current||'.views a[aria-current]')
     window.scrollTo(0,offset.current)
     target?.focus({preventScroll:true})
     if(!entry&&target)target.scrollIntoView({block:'center'})
     origin.current=null
   })
 }
 // Only this page's verified source is cached, for the lifetime of the island.
 useEffect(()=>{
   if(!wantsSource||source)return
   const request=new AbortController()
   const leave=()=>request.abort()
   window.addEventListener('pagehide',leave)
   const limit=setTimeout(()=>request.abort('timeout'),12000)
   fail('')
   async function loadSource(){
     try{
       const text=await sourceText('/'+d.key+'/code.py',request.signal)
       if(!request.signal.aborted)storeSource(text)
     }catch(error){
       if(!request.signal.aborted||request.signal.reason==='timeout')
         fail(explain(error))
     }finally{clearTimeout(limit)}
   }
   void loadSource()
   return ()=>{clearTimeout(limit);leave();window.removeEventListener('pagehide',leave)}
 },[wantsSource,source,attempt,d.key,fingerprint])
 useEffect(()=>{
   function load(){
     play(false);pin(false);inspect(null)
     const h=window.location.hash,q=parse(h,d,total)
     if(q)put(q)
     else if(h==='#opening'||h==='#learn')put(old=>({...old,view:'learn'}))
     else if(!['#map','#diagram','#main','#catalog'].includes(h))put(initial(d))
     window.requestAnimationFrame(()=>{
       if(q&&q.view!=='learn')document.getElementById('choices')?.scrollIntoView()
       else if(h==='#opening')document.getElementById('opening')?.scrollIntoView()
     })
   }
   const stop=()=>play(false)
   load();start(true)
   window.addEventListener('hashchange',load)
   window.addEventListener('pagehide',stop)
   document.addEventListener('visibilitychange',stop)
   return ()=>{window.removeEventListener('hashchange',load);window.removeEventListener('pagehide',stop);document.removeEventListener('visibilitychange',stop)}
 },[d,total])
 useEffect(()=>{
   if(!running)return
   const timer=window.setTimeout(()=>step(p.step+1,false),3300/speed)
   return ()=>window.clearTimeout(timer)
 },[p,continuous,speed,running])
 useResume(rows=>{
   if(!integrated||location.hash||!rows.length)return
   const byKind=(kind:string)=>rows.find(r=>r.kind===kind)?.data
   const t=rows.find(r=>r.kind==='trial'&&r.data.branch==='pilot')?.data
   const pref=byKind('preference'),cmp=byKind('compare'),reading=byKind('reading')
   const tr=d.trials.find(x=>x.id===t?.example)
   const frame=tr?.frames[Number(t?.step)-1]
   const savedLine=rows.find(r=>r.kind==='source'&&!r.data.text&&r.data.fingerprint===fingerprint)?.data.first
   const view=(reading?.view??'learn') as View
   const restored=tr&&frame&&t?{id:tr.id,step:Number(t.step)-1,lane:Number(t.call) as Place['lane'],
     line:frame.refs[0][0]}:initial(d)
   put({...restored,view,line:view==='source'&&savedLine?Number(savedLine):restored.line})
   play(false)
   if(pref){rate(Number(pref.speed)/100);expand(pref.expanded==='detail')}
   pair(cap?restorePair(cmp):cmp?.left===restored.id&&cmp.right!==restored.id?String(cmp.right):'')
 })
 useEffect(()=>{
   if(!integrated)return
   const open=(e:Event)=>switchView('source',Number((e as CustomEvent).detail.first))
   window.addEventListener(d.key+':line',open)
   return ()=>window.removeEventListener(d.key+':line',open)
 })
 function position():Update[]{
   const right=counterpart&&comparison?comparison.frames.indexOf(counterpart)+1:1
   const changes:Update[]=[
    {kind:'trial',data:{example:p.id,turn:1,call:String(p.lane),step:p.step+1,input:p.id,branch:'pilot',
      parentStep:0,origin:'example',state:'idle',summary:f.title,star:false}},
    {kind:'preference',data:{focus:'diagram',speed:speed*100,width:768,expanded:detail?'detail':'overview'}},
    {kind:'compare',data:{left:p.id,right:comparison?.id??p.id,selected:'left',scale:'event',
        leftStep:p.step+1,rightStep:comparison?right:p.step+1,...(cap?savedPair(other):null)}},
   ]
   if(side||p.view==='source')changes.push({kind:'source',data:{file:d.path+'/code.py',
     symbol:'module',first:p.line,last:p.line,fingerprint,follow:false,text:''}})
   return changes
 }
 useCheckpoint(()=>integrated&&!running&&ready?position():[],[p,running,other,detail,speed,ready,side],'.pilot')
 function toggle(){
   if(end){step(0);play(true)}
   else play(!running)
 }
 const reader=wantsSource&&<section className="reader" aria-label="源码阅读器">
   <div className="tools"><b>{d.key} / code.py</b><span>8f74e678</span>
    <button className="return" onClick={back}>返回原位</button></div>
   {source?<Reader data={d} f={ref?{...f,...ref}:f} source={source} line={p.line} onLine={n=>change({...p,line:n})}/>:
     failure?<div className="tools"><span role="alert">{failure}</span>
      <button onClick={()=>{retry(n=>n+1);focusReader()}}>重试</button>
      <a href={'/'+d.key+'/code.py'}>另开原文件（未校验）</a></div>:
     <p role="status">正在核对本章源码…</p>}
 </section>
 const select=<label>案例 <select value={p.id} onChange={e=>switchCase(e.target.value)}>{d.trials.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label>
 const playback=<div className="commands" role="group" aria-label="推演播放控制">
   <div className="transport">
    <button aria-label="回到开头" onClick={()=>step(0)}><Icon name="reset"/></button>
    <button aria-label="上一步" disabled={!p.step} onClick={()=>step(p.step-1)}><Icon name="previous"/></button>
    <button aria-label={running?'暂停':end?'重播':'播放'} onClick={toggle}><Icon name={running?'pause':'play'}/></button>
    <button aria-label="下一步" disabled={end} onClick={()=>step(p.step+1)}><Icon name="next"/></button>
    <select value={speed} aria-label="播放速度" onChange={e=>rate(+e.target.value)}>{[0.5,1,2,4].map(s=><option key={s} value={s}>{s}×</option>)}</select>
    <label><input type="checkbox" checked={continuous} onChange={e=>through(e.target.checked)}/>连续播放</label>
   </div>
   <div className="progress">{steps.map((x,i)=><button key={x.at} className={i<=p.step?'past':''} aria-current={i===p.step?'step':undefined} aria-label={'第 '+(i+1)+' 步 '+x.title} title={x.title} onClick={()=>step(i)}/>)}
    <output>{p.step+1}/{steps.length}</output></div>
 </div>
 return <div className="pilot" data-live={ready} data-chapter={cap?d.key:undefined}>
  <section className="demo dispatch" aria-labelledby="diagram">
   <h2 id="diagram">{d.diagram}</h2>
   <div className="panel">
    <div className="diagram-bar">{select}<span className="status-note">{unit?'固定输入 · 分步推演':cap?'按源码推演 · 本机样本':'离线实测 · 分步回放'}</span>
     <a href="#map">原图</a><div className="modes">{['概览','细节'].map((v,i)=><button key={v} aria-pressed={detail===!!i} onClick={()=>expand(!!i)}>{v}</button>)}</div>
    </div>
    {unit?<UnitFlow data={d} f={f} prev={prev} lane={p.lane} select={lane=>{play(false);change({...p,lane})}}/>:cap?<TraceDiagram labels={trial.labels!} f={f} prev={prev} lane={p.lane} detail={detail} select={lane=>{play(false);change({...p,lane})}}/>:
     <Diagram data={d} f={f} prev={prev} lane={p.lane} select={lane=>{play(false);change({...p,lane})}} detail={detail}/>}
    {linked&&paragraph&&<button className="cap-back" onClick={()=>{
      play(false);pin(false);change({...p,view:'learn'})
      requestAnimationFrame(()=>{paragraph.scrollIntoView({block:'center'});paragraph.focus({preventScroll:true});returnTo(null)})
    }}>↙ 回到刚才的段落</button>}
    {detail&&<Original data={d} f={f}/>}
    <div className="trace-line"><code>{excerpts[f.refs[0][0]]}</code>
     <button className="to-code" onClick={()=>switchView('source',f.refs[0][0])}>源码 L{f.refs[0][0]} ↗</button>
    </div>
    <div className={'annotation '+(f.failed?'failed':'')}><b>{f.title}</b><p>{f.text}</p></div>
   </div>
   {ready&&playback}
  </section>
  <nav id="choices" className="views" aria-label="学习入口">
   {(Object.keys(views) as View[]).map(v=><a key={v} href={'#'+v} aria-current={p.view===v?'page':undefined} onClick={e=>{e.preventDefault();switchView(v)}}>{views[v]}</a>)}
  </nav>
  <div className={'workspace '+(side?'with-reader':'')}>
   <article id="learn" onClick={e=>{
     if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!(e.target instanceof Element))return
     const link=e.target.closest('a')
     if(linked&&link?.dataset.jump){
       e.preventDefault();returnTo(link);pin(false);pair('');seekEvent(link.dataset.jump,'learn')
       requestAnimationFrame(()=>document.getElementById('diagram')?.scrollIntoView())
       return
     }
     const m=link?.hash.match(/^#L(\d+)-L(\d+)$/)
     if(!m||!link?.href.includes('/'+d.path+'/code.py#'))return
     e.preventDefault()
     const a=+m[1],b=+m[2]
     if(side){rememberEntry(link!);focusReader();inspect({title:'正文引用',text:'本章 code.py',refs:[[a,b]]});change({...p,line:a})}
     else {switchView('source',a,[a,b]);origin.current=link!}
   }} hidden={p.view!=='learn'}>
    {ready&&<button className="parallel" onClick={e=>{play(false);if(!side){rememberEntry(e.currentTarget);focusReader()}pin(!side);inspect(null)}}>{side?'收起源码':'并排读源码'}</button>}
    {children}
   </article>
   {p.view==='simulate'&&<section className="dispatch simulation" id="simulate">
    <h2>{d.mechanism}模拟器</h2>
    <div className="diagram-bar">{select}<span>{trial.input}</span></div>
    <div className="panel">
     {playback}
     <p className="trace-tag">{linked&&f.at+' · '}第 {p.step+1} 步 · {unit?'固定输入推演':f.trace?.reset?'独立对照，重新取样':'预制回放'}</p>
     {cap&&<div className="cap-event"><span>{record[1]}</span><i>→</i><b>{record[2]}</b><i>→</i><span>{record[3]}</span></div>}
     <h3>{f.title}</h3><p>{f.text}</p>
     {linked&&<dl className="cap-stats">{(trial.labels??d.labels).map((label,i)=>
       <div key={label} data-active={i===f.focus}><dt>{label}</dt><dd>{f.values[i]}</dd></div>)}</dl>}
     <div className="tools"><button onClick={()=>switchView('source',f.refs[0][0])}>查源码 · L{f.refs[0][0]}</button><a href="#diagram">回到图中</a></div>
    </div>
    {compute&&cap&&!['C','E'].includes(p.id)&&<div className="boundary">
     本章有两组 Python 核对。先选案例，再决定是否运行。
     <div className="tools"><button onClick={()=>switchCase('C')}>C · 回放依据</button>
      <button onClick={()=>switchCase('E')}>E · 再次批准</button></div>
    </div>}
    {compute&&(!cap||p.id==='C'||p.id==='E')&&<Compute key={linked?p.id:d.key} position={linked?position:undefined} data={d} place={p} stop={()=>{play(false);change({...p})}}/>}
    {cap?<Compare chapter={d} current={f} pick={other} select={key=>{play(false);pair(key);if(integrated&&location.hash)change({...p})}} jump={seekEvent}/>:<>
    <h3>哪一步开始不同？</h3>
    <div className="tools"><label>对照 <select value={other} onChange={e=>{play(false);pair(e.target.value)}}>
      <option value="">选择另一种条件</option>{d.trials.filter(t=>t.id!==p.id).map(t=><option value={t.id} key={t.id}>{t.name}</option>)}
    </select></label>
    {comparison&&diverge>=0&&<button onClick={()=>step(diverge)}>看分支变化 · 第 {diverge+1} 步</button>}
    </div>
    {comparison&&<p>{comparison.input} {extra&&'本例结束后，对照例还会继续。'+extra.title+'。'+extra.text}</p>}
    <div className="side-by-side">
     {[trial,...(comparison?[comparison]:[])].map((t,i)=>{
       const pick=i?counterpart:f
       return <section key={t.id}><strong>{t.name}</strong>
        {pick?<><dl>{d.labels.map((l,j)=><div key={l}><dt>{l}</dt><dd className={pick.values[j]!==f.values[j]?'diff':''}>{pick.values[j]}</dd></div>)}</dl>
        {i===1&&<p>{pick.text}</p>}</>:<p>本路径没有对应步骤。终点为{t.frames.at(-1)?.title}。</p>}</section>
     })}
    </div>
    </>}
    <details className="events" open={opened} onToggle={e=>{openEvents(e.currentTarget.open);play(false)}}>
     <summary>逐项核对 {events.length} 个事件和分支</summary>
     <div className="tools">
      <select aria-label="核对事件" value={eventIndex} onChange={e=>chooseEvent(+e.target.value)}>
       {events.map(([id,,action],i)=><option value={i} key={i}>{id} · {action}</option>)}
      </select>
      <button disabled={!eventIndex} onClick={()=>chooseEvent(eventIndex-1)}>上一项</button>
      <button disabled={eventIndex===events.length-1} onClick={()=>chooseEvent(eventIndex+1)}>下一项</button>
     </div>
     <p>{record[1]} → <strong>{record[2]}</strong> → {record[3]}</p>
     <div className="tools"><button className="event-source" onClick={()=>switchView('source',record[4],[record[4],record[5]],record[2])}>查看 L{record[4]}–{record[5]}</button></div>
    </details>
    <p className="boundary">{cap&&compute?'图中逐步回放本机样本。只有点击 Python 核对按钮，浏览器才会用固定输入运行部分原码。写入由计数器代替。':d.boundary} <a href={'/'+d.key+'/observed.txt'}>{unit?'查看逐步证据':'核对原始输出'}</a></p>
   </section>}
   {reader}
   <div hidden={p.view!=='explore'}>
    {linked&&<div className="tools cap-origin"><b>{f.at} · {f.title}</b>
     <button onClick={()=>switchView('simulate')}>回到这一步</button>
     <button onClick={()=>switchView('source',f.refs[0][0])}>查源码 · L{f.refs[0][0]}</button>
    </div>}
    <Challenge data={d} integrated={integrated}/></div>
  </div>
 </div>
}
