import {canCalculate,explain,loadEntry} from '../../loader.js'
import {unitResult} from './unitResult'
import {useEffect,useRef,useState} from 'react'
import {persist,useResume,type Update} from '../../records/link'
import type {Chapter,Place} from './model'

type Compact={before:number;after:number;calls:number;layers:string[];returned:number|null;untouched:boolean}
const layers:Record<string,string>={
 tool_result_truncation:'① 截断工具结果',file_read_deduplication:'② 去掉重复读取',
 message_pruning:'③ 修剪消息',conversation_summary:'④ 生成摘要'
}
function describe(key:string,name:string,raw:unknown):string{
 if(key==='s01'||key==='s03')return unitResult(key==='s01',name,raw)
 if(key==='s24'){
   if(name==='E'){
     const {totals,entered,identical}=raw as {totals:number[];entered:boolean[];identical:boolean}
     if(!identical||totals.join(',')!=='0,1,2,2'||entered.join(',')!=='false,true,true,false')throw Error('mismatch')
     return ['审批中断','首次允许','再次允许','没有审批函数'].map((label,i)=>
       'E0'+(i+1)+'　'+label+'　'+(entered[i]?'进入处理器':'未进入处理器')+'，累计 '+totals[i]+' 次').join('\n')
   }
   const r=raw as {noSelection:number;legacy:number;last:string[];same:boolean;original:string[];rejects:string[];key:string}
   if(r.noSelection!==0||r.legacy!==0||!r.same||r.last.join()!=='W'||r.original.join()!=='W'||
     r.key!=='demo.other'||new Set(r.rejects).size!==13||!['rank','candidate'].every(x=>r.rejects.includes(x)))throw Error('mismatch')
   const verdict=(field:string)=>r.rejects.includes(field)?'拒绝恢复':'接受'
   return [
     'C01–02　只有召回时找到 '+r.noSelection+' 条依据，旧版选择记录有 '+r.legacy+' 条。',
     'C03–04　新问题还没选中记忆，读回的是上次的 '+r.last.join('、')+'。原记录读两遍，'+(r.same?'结果相同':'结果不同')+'。',
     'C05–06　排名加一，'+verdict('rank')+'。删掉命中，'+verdict('candidate')+'。',
     'C07　连同上面两项，共有 '+r.rejects.length+' 个独立样本抛出 ValueError。',
     'C08　只换冲突键，读回 '+r.key+'。这个键没有参与六字段比对。'
   ].join('\n')
 }
 if(key==='s07'){
   const s=raw as {stored:string;changed:string;sid:string;error:string|null;generation:number|null;count:number;status:string|null;active:boolean;port:number|null;loads:number;saves:number;attempts:number}
   if(name==='copy')return '把副本的标题改成 '+s.changed+'，再查原记录，标题仍是 '+s.stored+'。'
   return (s.error??'恢复成功')+' · '+s.sid+(s.error==='SessionNotFoundError'?' · 当前库无此记录':' · 第 '+s.generation+' 代 · '+s.status+' · '+s.count+' 条消息')+'。\n本次恢复查库 '+s.loads+' 次，保存 '+s.saves+' 次，尝试启动 '+s.attempts+' 次。\n活动表'+(s.active?'有记录':'无记录')+'，'+(s.port?'替身端口 '+s.port:'无监听')+'。'
 }
 const values=(Array.isArray(raw)?raw:[raw]) as Compact[]
 if(!values.every(x=>x.untouched))throw Error('input changed')
 return values.map(x=>'估算 token 数 '+x.before.toLocaleString('en-US')+' → '+x.after.toLocaleString('en-US')+
   ' · 调用摘要器 '+x.calls+' 次 · '+(x.returned===null?'抛出 MessageViewLimitExceeded，未交付':'返回 '+x.returned+' 条')+
   '\n计入节省的步骤　'+(x.layers.map(k=>layers[k]??k).join(' → ')||'无')).join('\n')+'\n原消息及空持久状态保持不变。'
}
export function Compute({data:d,place:p,stop,position}:{position?:()=>Update[];data:Chapter;place:Place;stop:()=>void}){
 const session=d.key==='s07', cap=d.key==='s24', replay=p.id==='C'
 const unit=d.key==='s01'||d.key==='s03', fixed=unit||cap
 const span=replay?'C01–08':'E01–04'
 const [allowed,allow]=useState(false),[busy,working]=useState(false),[locked,lock]=useState(false)
 const [label,say]=useState(''),[result,show]=useState(''),[previous,prior]=useState('')
 const [batch,setBatch]=useState(false)
 const op=useRef<AbortController|null>(null),count=useRef(0)
 const test=session?'copy':'empty'
 useResume(rows=>{
   const saved=rows.find(r=>r.kind==='trial'&&r.data.branch==='web')
   if(saved&&(!fixed||saved.data.input===p.id))prior((saved.data.origin==='import'?'导入记录，未经本机核对 · ':'上次记录 · ')+saved.data.input+' · '+(['unknown','running'].includes(String(saved.data.state))?'结果未知，未重跑':String(saved.data.summary)))
 })
 useEffect(()=>{
   allow(canCalculate())
 },[])
 useEffect(()=>{
   show('');say('');working(false)
   const cancel=()=>{op.current?.abort()}
   const reset=()=>{cancel();prior('')}
   window.addEventListener('pagehide',cancel)
   window.addEventListener(d.key+':reset',reset)
   return ()=>{cancel();op.current=null;window.removeEventListener('pagehide',cancel);window.removeEventListener(d.key+':reset',reset)}
 },[p.id,d.key])
 async function run(name:string){
   if(!allowed||op.current||locked||(unit&&name!==p.id)||(cap&&(!['C','E'].includes(name)||name!==p.id)))return
   stop()
   const c=new AbortController()
   op.current=c
   // Start cancellation before navigation detaches the child message port.
   // Keep pagehide as a fallback. Never prevent navigation or ask to stay.
   const leave=()=>c.abort()
   window.addEventListener('beforeunload',leave)
   setBatch(name==='empty');working(true);show('');say('正在核对运行资源…');prior('')
   let started=false,recorded=false
   // A refresh can precede the normal position debounce. Commit the paused
   // frame and pending observation together, never move it on completion.
   const report=(state:string,summary:string)=>persist({kind:'trial',data:{example:p.id,call:String(p.lane),turn:1,step:p.step+1,
       input:name,branch:'web',parentStep:0,origin:'web',state,summary,star:false}},
       ...(state==='running'&&position?position():[]))
   const prefix=cap?span:name===test?(session?'副本隔离':'四组空摘要'):'案例 '+name
   try{
     recorded=await report('running',prefix+' · 已请求，结果未知')
     if(c.signal.aborted)throw Error('cancelled')
     say('正在校验资源…'+(recorded?'':' 本次未记录。'))
     const engine=await loadEntry('engine',AbortSignal.any([c.signal,AbortSignal.timeout(12000)]))
     if(c.signal.aborted)throw Error('cancelled')
     if(c.signal.aborted)throw Error('cancelled')
     const response=await engine.execute(d.key,name,c,()=>{
       started=true;count.current++;say('Python 正在隔离环境中计算…')
     })
     if(response.error==='unconfirmed'||(response.started&&!response.terminated)){
       lock(true);throw Error('unconfirmed')
     }
     if(response.error||!response.terminated||!response.result||c.signal.aborted)throw Error(response.error)
     const summary=describe(d.key,name,response.result)
     if(op.current!==c)return
     const ok=recorded&&await report('finished',prefix+' · '+summary)
     if(op.current!==c||c.signal.aborted)return
     show(summary)
     say(prefix+' · Python '+response.python+' · 已回收 · '+(ok?'已保存在本机':'仅本次有效'))
   }catch(error){
     if(op.current!==c)return
     const why=(error as Error).message
     if(why==='mismatch')lock(true)
     const msg=why==='mismatch'?'实算与原章样本不符，已停用本次核对。':why==='unconfirmed'?'未能确认回收，已停用。':why==='timeout'?'计算超过 5 秒，已停止。':
       c.signal.reason==='prepare-timeout'?'准备超过 30 秒，已停止。':c.signal.aborted?'已停止。':explain(error)
     say(msg+(started?'结果未知。':'未开始计算。')+'可以继续阅读和推演。')
     if(recorded)await report(started?'unknown':'failed',prefix+' · '+msg)
   }finally{
     window.removeEventListener('beforeunload',leave)
     if(op.current===c){op.current=null;working(false)}
   }
 }
 return <section className="compute panel" aria-label="本章实算" data-starts={count.current}>
    {unit?<><h3>用 Python 核对案例 {p.id}</h3><p>{d.key==='s01'?
   '运行原章循环。回复预先给定，计数替身接收命令，不启动 Shell，不读文件。先猜猜会留下几条消息。':
   '在新会话中运行原章的工具检索、分发和模拟函数。模型按预设顺序回复，不会真的画图。'}</p></>:cap?<><h3>用 Python 核对 {span}</h3>
    {replay?<p>给回放函数一份合成记录。先把排名加一，再从原记录出发，只换冲突键。哪次会报错？C09 讲首次取证，不在本次核对范围内。</p>
       :<p>把同一份写入请求交给分发器四次，依次模拟中断、允许、再次允许和缺少审批函数。每次点击时计数清零，随后累计四次请求中进入处理器的次数，不写文件。E05、E06 仍可逐步推演。</p>}
   </>:<><h3>用 Python 核对整个案例</h3>
   <p>{session?'从关闭后的会话记录开始，运行原章的恢复方法。案例 B 只统计再次恢复的开销。目录校验和启动由替身模拟，不创建线程，也不打开端口。':'用合成消息和空的持久状态运行原章压缩函数。人工摘要器按案例返回固定文本或抛出异常，不调用模型。'}</p></>}
   <p>首次运行需从本站加载约 12 MB。仅在 Mac 版 Chrome 159 启用核对。<a href="/runtime-notices.txt">运行包许可</a></p>
   {!allowed&&<p>当前环境未启用实算。仍可逐步推演并核对离线结果。</p>}
   <div className="tools">
    <button disabled={!allowed||busy||locked} onClick={e=>{if(!fixed||e.isTrusted)void run(p.id)}}>{cap?'核对 '+span:'运行当前案例 '+p.id}</button>
    {!fixed&&<button disabled={!allowed||busy||locked} onClick={()=>run(test)}>{session?'只验证副本隔离':'另算四组空摘要'}</button>}
    <button disabled={!busy} onClick={()=>op.current?.abort()}>停止</button>
   </div>
   {session&&p.id.startsWith('D')&&<small>{p.id==='D1'?'替身模拟监听被拒绝，运行时仍可登记。':'替身模拟启动失败，写入错误后抛出 OSError。'}</small>}
   {!fixed&&!session&&<small>四组附加实验都使用返回空字符串的摘要器。低于 80,000 时，程序直接返回，不调用摘要器。</small>}
   <div role="status">{label}</div>
   {(busy||result)&&<output className={batch?'batch':''} aria-busy={busy}>
     {busy?(unit?'正在核对固定输入下的分支和调用次数。':cap?(replay?'先猜猜，哪一项能和原召回逐项核对？':'再次批准时，计数会停在 1 吗？'):session?'先判断这次请求会不会查库，再看活动表里有没有这个会话。':
        '先判断哪些步骤能节省空间，再看调用者能否拿到压缩后的消息。'):result}
   </output>}
   {previous&&<p className="boundary">{previous}</p>}
 </section>
}
