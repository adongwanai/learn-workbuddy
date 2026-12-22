import {item,titles,errors,ENTER,MOVE,type Phase,type Demo,type Frame,type Id} from './trace';
import type {ReactNode} from 'react';

const ink='#475569', blue='#1d4ed8', teal='#047857', red='#b42335';
type Paint='idle'|'active'|'good'|'bad'|'skip'|'input';
const colors:Record<Paint,string[]>={
  idle:['#f8fafc','#cbd5e1','#64748b'], active:['#eff6ff','#60a5fa',blue],
  good:['#ecfdf5','#6ee7b7',teal], bad:['#fff1f2','#fda4af',red],
  skip:['#fafafa','#d4d4d8','#71717a'],input:['#e2e8f0','#cbd5e1',ink],
};
function Box({x,y,w,h=48,paint,children}:{x:number;y:number;w:number;h?:number;paint:Paint;children:ReactNode}){
  const [fill,stroke,text]=colors[paint];
  return <g transform={`translate(${x} ${y})`} fill={text}>
    <rect x={-w/2} y={-h/2} width={w} height={h} rx="8" fill={fill} stroke={stroke}
      strokeDasharray={paint==='skip'?'4 3':undefined} strokeWidth={paint==='active'?1.8:1.3}/>
    {children}
  </g>;
}
function mix(a:number,b:number,t:number){return a+(b-a)*t}
function ease(t:number){return t*t*(3-2*t)}
function shift<T extends string>(a:T,b:T,t:number,paint:(s:T)=>ReactNode){
  if(a===b)return paint(a);
  // Crossfade only shapes. A single label layer stays legible at every stop.
  return <>
    <g aria-hidden="true" className="shape-layer" opacity={1-t}>{paint(a)}</g>
    <g aria-hidden="true" className="shape-layer" opacity={t}>{paint(b)}</g>
    <g className="word-layer">{paint(t===1?b:a)}</g>
  </>
}
function Arrow({d,lit=false,err=false,dash=false}:{d:string;lit?:boolean;err?:boolean;dash?:boolean}){
  const c=lit?(err?red:blue):'#cbd5e1';
  return <path d={d} fill="none" stroke={c} strokeWidth={lit?2:1.4} strokeDasharray={dash?'4 4':undefined}
    markerEnd={'url(#flow-'+(lit?(err?'error':'on'):'off')+')'}/>;
}
const locations:Record<Phase,number>={input:32,call:102,ready:180,waiting:180,lookup:260,checked:370,
  reading:475,ok:627,invalid_arguments:627,unknown_tool:627,execution_error:627};
const via:Partial<Record<Phase,number>>={unknown_tool:260,invalid_arguments:370,execution_error:475};
const stations=[260,370,475];
function route(phase:Phase){return via[phase]??locations[phase]}
function failures(phase:Phase){return errors.has(phase)}
function station(s:Phase,x:number):[Paint,string]{
  if(s==='waiting')return ['idle','等待'];
  if(failures(s) && x>route(s))return ['skip','已跳过'];
  if(failures(s) && x===route(s))return ['bad',x===260?'未登记':x===370?'缺 path':'抛异常'];
  if(route(s)<x)return ['idle','待处理'];
  if(s==='reading'&&x===475)return ['active','读取中'];
  return ['good',x===260?'已找到':x===370?'已通过':'已返回'];
}
function Lane({id,d,prev,next,t,detail,focus}:{id:Id;d:Demo;prev:Frame;next:Frame;t:number;detail:boolean;focus:Id}){
  const before=item(d,prev,id),after=item(d,next,id);
  const {state:s}=before, end=after.state;
  const y=id==='A'?151:242;
  const line=(x:number,w:number)=>'M'+x+' 0h'+w;
  const exceptional=failures(end)?end:failures(s)?s:null;
  const origin=exceptional?route(exceptional):0;
  const f=exceptional && s!==end ? (failures(end)?t:1-t):0;
  const bend=exceptional && s!==end && f>.32;
  const from=locations[s], to=locations[end];
  const x=exceptional && s!==end ? (bend?mix(origin,627,(f-.32)/.68):mix(failures(end)?from:to,origin,f/.32)):mix(from,to,t);
  const dy=bend?Math.min(1,(f-.32)*10,(1-f)*10)*(origin===370?46:origin===260?53:39):-35;
  const tracks=(state:Phase)=>{
    const it=state===s?before:after;
    return <>
      <Arrow d={line(197,20)} lit={route(state)>=260}/>
      <Arrow d={line(301,24)} lit={route(state)>=370}/>
      <Arrow d={line(413,20)} lit={route(state)>=475}/>
      <Arrow d={line(517,20)} lit={state==='ok'}/>
      {id==='B'&&stations.map((sx,i)=><Arrow key={sx} d={`M${sx} 24V${53-i*7}H${583+i*42}V30`}
        lit={failures(state)&&route(state)===sx} dash err/>)}
      <Box x={106} y={0} w={182} h={62} paint={focus===id?'active':'input'}>
        <circle cx="-71" cy="-11" r="10" fill={focus===id?blue:ink}/>
        <text x="-71" y="-7" fill="white" fontWeight="700">{id}</text>
        <text y="-6" x="7" className="technical" fontWeight="650">{it.name}</text>
        {it.path.startsWith('s01')?<text className="small"><tspan x="0" y="9">s01_agent_loop/</tspan><tspan x="0" y="23">README.md</tspan></text>:
          <text className="small" y="15">{it.path}</text>}
      </Box>
      {stations.map((sx,i)=>{
        const [kind,sub]=station(state,sx);
        return <Box key={sx} x={sx} y={0} w={i===1?86:82} paint={kind}>
          <text fontWeight="600" y="-4">{(detail?['get','validate','handler']:['查名称','验参数','执行'])[i]}</text>
          <text className="small" y="14">{sub}</text>
        </Box>
      })}
      <Box x={627} y={0} w={176} h={58} paint={it.error?'bad':it.complete?'good':'idle'}>
        <text className={it.error?'technical':''} fontSize="13" y="-5" fontWeight="600">{it.result||titles[state]}</text>
        <text className="small" y="15">{detail?'handler × '+it.count+'  ·  ID '+id:it.error?'执行 '+it.count+' 次 · '+titles[state]:it.complete?'已就绪 · ID '+id:state==='waiting'?'尚未分发':'尚无结果'}</text>
      </Box>
    </>
  };
  return <g transform={'translate(0 '+y+')'} data-lane={id} data-state={s} data-calls={before.count}>
    {shift(s,end,t,tracks)}
    {s!==end&&<g data-token={id} transform={`translate(${x} ${dy})`} opacity={Math.min(1,Math.sin(Math.PI*t)*2.5)}>
      <circle r="12" fill={bend?red:blue} stroke="white" strokeWidth="2"/>
      <text fill="#fff" y="4" fontWeight="700">{id}</text>
    </g>}
  </g>
}
function collect(i:number,t:number){
  const y=i?242:151;
  const u=Math.max(0,Math.min(1,(t-i*.09)/.91));
  const x=u<.3?719:u>.94?358:mix(719,358,(u-.3)/.64);
  const height=u<.3?mix(y,307,u/.3):u>.94?mix(307,324,(u-.94)/.06):307;
  return 'translate('+x+' '+height+')';
}
const tools=['bash','read_file','write_file','edit_file','glob'];
export function Flow({demo:d,from,to,progress,detail,focus}:{demo:Demo;from:Frame;to:Frame;progress:number;detail:boolean;focus:Id}){
  const t=ease(progress), u=ease(Math.min(1,progress*MOVE/ENTER));
  const stage=(s:Frame['stage'])=>{
    const started=s!=='input', decided=started&&s!=='call';
    const collected=s==='collect'||s==='message', sent=s==='message';
    return <>
      <Box x={102} y={48} w={174} h={64} paint={started?'active':'input'}>
        <text className="technical" fontWeight="650" y="-6">{started?'ToolCall × 2':'tool_use × 2'}</text>
        <text y="15">{started?'保留原 ID · A 和 B':'一轮响应 · 两项请求'}</text>
      </Box>
      <Arrow d="M189 48h30" lit={started}/>
      <Box x={356} y={48} w={268} h={70} paint={started?'active':'input'}>
        <text className="technical" fontWeight="650" y="-12">ToolRegistry</text>
        {tools.map((tool,i)=><text key={tool} className="tag" x={[-91,-16,75,-49,39][i]} y={i<3?6:23} fontWeight={tool==='read_file'||d.tool===tool?'700':'400'} fill={started&&(tool==='read_file'||d.tool===tool)?blue:ink}>{tool}</text>)}
      </Box>
      <Arrow d="M490 48h30" lit={decided}/>
      <Box x={619} y={48} w={192} h={64} paint={decided?'active':'input'}>
        <text y="-6" fontWeight="650" className="technical">dispatch_many</text>
        <text y="15">{!decided?'这一批怎么安排？':d.parallel?'并发 · 线程上限 2':'串行 · 先 A 后 B'}</text>
      </Box>
      <path d="M619 80V99H106V116" fill="none" stroke={decided?blue:'#cbd5e1'} strokeWidth="1.6" markerEnd={decided?'url(#flow-on)':'url(#flow-off)'}/>
      <path d="M106 99H6V242H14" fill="none" stroke={decided?blue:'#cbd5e1'} strokeWidth="1.5" markerEnd={decided?'url(#flow-on)':'url(#flow-off)'}/>
      <path d="M715 242H725" stroke={collected?teal:'#cbd5e1'} strokeWidth="1.5" fill="none"/>
      <path d="M715 151H725V307H358V323" stroke={collected?teal:'#cbd5e1'} strokeWidth="1.5" fill="none" markerEnd={collected?'url(#flow-collected)':'url(#flow-off)'}/>
      <text x="99" y="310" fontSize="11.5" fill="#64748b">虚线 · 错误返回</text>
      <Box x={114} y={350} h={52} w={198} paint={started?'good':'idle'}>
        <text className="technical" y="-3" fontWeight="600">assistant</text>
        <text y="16" className="small">{started?'已追加 · 请求 A、B':'等待整理响应'}</text>
      </Box>
      <Arrow d="M214 350H246" lit={collected}/>
      <Box x={358} y={350} h={52} w={218} paint={collected?'good':'idle'}>
        <text y="-3" className="technical" fontWeight="600">{collected?'[ A , B ]':'[ · , · ]'}</text>
        <text y="16" className="small">{collected?'按序收齐 · 工具计数 +2':'等待整批返回'}</text>
      </Box>
      <Arrow d="M467 350H500" lit={sent}/>
      <Box x={609} y={350} w={213} h={52} paint={sent?'good':'idle'}>
        <text className="technical" y="-3" fontWeight="600">{sent?'user · tool_result × 2':'user'}</text>
        <text y="16" className="small">{sent?(d.key==='reverse'||d.key==='normal'?'两份内容 · A 后接 B':'A 正常 · B 带 is_error'):'尚未写回'}</text>
      </Box>
    </>
  };
  return <svg className="flow" viewBox="0 0 732 390" role="img" aria-label={from.label+'。A '+titles[from.a]+'，B '+titles[from.b]+'。'+from.note}>
    <defs>{[blue,'#cbd5e1',red,teal].map((color,i)=><marker key={color} id={'flow-'+['on','off','error','collected'][i]} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0L8 4L0 8Z" fill={color}/></marker>)}</defs>
    <g textAnchor="middle" data-entry={u.toFixed(4)}>{shift(from.stage,to.stage,from.stage==='input'?u:t,stage)}
      {(['A','B'] as Id[]).map(id=><Lane key={id} id={id} d={d} prev={from} next={to} t={t} detail={detail} focus={focus}/>)}
      {from.stage!==to.stage&&(to.stage==='collect'||to.stage==='message'||to.stage==='batch')&&
       <g opacity={Math.min(1,Math.sin(t*Math.PI)*2)}>
         {to.stage==='collect'?(['A','B'] as Id[]).map((id,i)=><g key={id} transform={collect(i,t)}>
           <circle r="11" fill={teal}/><text fill="white" y="4" fontWeight="600">{id}</text>
         </g>):<circle r="6" fill={blue} cy={to.stage==='batch'?48:350} cx={to.stage==='batch'?mix(490,524,t):mix(467,504,t)}/>}
       </g>}
    </g>
  </svg>
}
