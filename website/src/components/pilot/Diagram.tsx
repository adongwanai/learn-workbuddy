import type {Chapter,Frame,Lane} from './model'

type Props={data:Chapter; f:Frame; prev?:Frame; lane:Lane; select:(lane:Lane)=>void; detail:boolean}
const states=['截断','去重','修剪','摘要']
const sessionPath=['创建','就绪','对话','移除','关闭','查表','读取','换代','启动','登记','再查']
const keys=['create','ready','turn','pop','closed','check','load','generation','bind','register','again']
export function Diagram({data:d,f,prev,lane,select,detail}:Props){
 const pos=keys.indexOf(f.at)
 return <div className={'rails '+(f.failed?'rejected':'')} aria-label="本步状态">
   {f.layers?<div className="pipeline">{f.layers.map((v,i)=>
    <div className={v==='已计入'?'saved':v==='未节省'?'attempted':''} key={i}
      aria-current={f.at===('layer'+i)||(i===3&&['summarize','summary'].includes(f.at))?'step':undefined}>
     <b>L{i+1} · {states[i]}</b><small>{v}</small></div>)}</div>
    :<div className="timeline" aria-label="生命周期">{sessionPath.map((v,i)=>
      <span className={i<=pos?'done':''} aria-current={i===pos?'step':undefined} key={v}>{v}</span>)}</div>}
   <div className="rail-grid">
     <div className="wire" aria-hidden="true" style={{left:(12.5+25*f.focus)+'%'}}/>
     {f.values.map((v,i)=>
       <button className="station" aria-pressed={lane===i} data-active={f.focus===i} onClick={()=>select(i as Lane)} key={i}>
        <span>{d.labels[i]}</span><strong>{v}</strong>
        {detail&&<small>{!prev?'起始状态':prev.values[i]===v?'保持不变':'原为 '+prev.values[i]}</small>}
       </button>)}
   </div>
   {f.size!==undefined&&<div className="gauge">
     <div><span style={{width:Math.min(100,f.size/1200)+'%'}}/><i/></div>
     <div className="scale"><span>0</span><span>软限 80,000</span><span>硬限 120,000</span></div>
   </div>}
   <div className="delta" aria-live="polite">
     <b>{d.labels[lane]}</b>　{prev&&prev.values[lane]!==f.values[lane]?prev.values[lane]+' → ':''}{f.values[lane]}
   </div>
 </div>
}
