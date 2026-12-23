import type {Chapter,Frame,Lane} from './model'
import './unit.css'

type Node=[string,number,number,string,string]
type Edge=[string,string,string]
// The highlighted route belongs to the current event, including non-happy paths.
function layout(loop:boolean,f:Frame):[Node[],Edge[],string]{
 const phase=f.phase!, code=f.at[0]
 if(loop){
   const active:Record<string,string>={again:'ask',reply:'save',second:'tool',limit:'end',finish:'end'}
   const nodes:Node[]=[
    ['ask',92,42,'问模型','剩 '+(Number(f.values[0].slice(-1))-Number(f.values[0][0]))+' 轮'],
    ['save',312,42,'存完整回复','assistant'],
    ['check',532,42,'有调用吗？','tool_calls'],
    ['tool',532,160,'依次处理',phase==='second'?'B · 第二份':'bash 替身'],
    ['feedback',312,160,'合成一条消息','user'],
    ['end',92,160,'停止',phase==='finish'||phase==='limit'?f.values[3]:'返回原因']]
   const edges:Edge[]=[
    ['ask','M2 42 H16',''],['save reply','M164 42 H235',''],['check finish','M384 42 H455',''],
    ['tool','M532 69 V128','有'],['feedback','M460 160 H389',''],
    ['again','M312 133 V101 H92 V74','还有轮次'],
    ['limit','M240 160 H169','耗尽'],['finish','M604 42 H636 V218 H92 V192','没有调用'],
    ['second','M604 146 H622 V174 H609','']]
   return [nodes,edges,active[phase]||phase]
 }
 const plain=code==='E', skip=code==='B', denied=skip||code==='C'
 const nodes:Node[]=[
   ['init',92,42,'登记工具','目录 8 项'],
   ['search',312,42,'搜索说明','ToolSearch'],
   ['cache',532,42,'已加载说明',f.values[2]],
   ['gate',532,160,'检查名单','延迟入口'],
   ['handler',312,160,'画图函数',f.values[3]],
   ['done',92,160,'回填结果','assistant']]
 const edges:Edge[]=[
   ['init','M2 42 H16',''],['search','M164 42 H235',''],['cache','M384 42 H455',''],
   ['gate','M532 69 V128','调用'],['handler','M460 160 H389','通过'],
   ['done','M240 160 H169',''],
   ['direct request','M92 69 V100 H'+(plain?'312 V128':'495 V128'),plain?'直接查函数':'跳过搜索'],
   ['reject','M532 187 V218 H92 V192','拒绝'],['invalid','M312 69 V100 H92 V128','名单格式错误']]
 if(plain)edges[6][0]='direct handler'
 if(skip)edges[6][0]='request gate'
 const route=phase==='done'?(denied?'reject':code==='D'?'invalid':'done'):phase
 return [nodes,edges.filter(([id])=>{
   if(id==='direct request')return false
   if(id==='invalid')return code==='D'
   if(plain)return !['gate','handler','reject'].includes(id)
   return !skip||id!=='gate'
 }),route]
}

export function UnitFlow({data:d,f,prev,lane,select}:{data:Chapter;f:Frame;prev?:Frame;lane:Lane;select:(v:Lane)=>void}){
 const loop=d.key==='s01'
 const [nodes,edges,route]=f.flow?[f.flow.nodes,f.flow.edges,f.phase!]:layout(loop,f)
 const ink=f.failed?'#be123c':'#1d4ed8'
 const focus=f.flow||loop?route:({request:'gate',direct:'init',invalid:'done',reject:'done'} as Record<string,string>)[route]||route
 return <div className={'rails unit-flow '+(f.failed?'rejected':'')}>
   <svg viewBox="0 0 656 238" role="img" aria-label={f.at+' · '+f.title+'。'+f.text}>
    <defs>{['idle','now'].map(name=><marker key={name} id={'tip-'+name} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
      <path d="M0 0L6 3L0 6Z" fill={name==='idle'?'#a1a1aa':ink}/></marker>)}</defs>
    {edges.map(([id,path,label],i)=>{
      const active=loop?id.split(' ').includes(f.phase!):id.split(' ').includes(route)
      const color=active?ink:'#c4c4cd'
      const [x,y]=loop?[[0,0],[0,0],[0,0],[555,104],[0,0],[202,94],[202,153],[360,212],[0,0]][i]:
        label==='调用'?[557,105]:label==='通过'?[421,153]:label==='拒绝'?[306,212]:[202,93]
      return <g key={path}>
       <path d={path} fill="none" stroke={color} strokeWidth={active?2.4:1.4} markerEnd={'url(#tip-'+(active?'now':'idle')+')'}/>
       {active&&<circle key={f.at} className="traveller" r="4" fill={ink}>
         <animateMotion dur=".6s" path={path} fill="freeze"/></circle>}
       {label&&<text x={x} y={y} fontSize="13" fill={active?ink:'#71717a'}>{label}</text>}
      </g>
    })}
    {nodes.map(([id,x,y,label,value])=>{
      const live=id===focus
      return <g key={id} transform={'translate('+x+' '+y+')'}>
       <rect x="-72" y="-27" width="144" height="54" rx="8" fill={!live?'white':f.failed?'#fff1f2':'#eff6ff'} stroke={live?ink:'#d4d4d8'} strokeWidth={live?1.8:1}/>
       <text y="-4" fill={live?ink:'#27272a'} fontSize="15" fontWeight="600">{label}</text>
       <text y="16" fill={live?ink:'#52525b'} fontSize="13">{value}</text>
      </g>
    })}
   </svg>
   <div className="rail-grid">
    <div className="wire" aria-hidden="true" style={{left:(12.5+25*f.focus)+'%'}}/>
    {f.values.map((v,i)=><button className="station" key={i} aria-pressed={lane===i} data-active={f.focus===i} onClick={()=>select(i as Lane)}>
     <span>{d.labels[i]}</span><strong>{v}</strong></button>)}
   </div>
   <p className="delta">{f.at} · {d.labels[lane]}　{prev&&!(loop&&lane===1)&&prev.values[lane]!==f.values[lane]?prev.values[lane]+' → ':''}{f.values[lane]}</p>
 </div>
}
