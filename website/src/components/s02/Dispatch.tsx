import {useResume,useCheckpoint,progress,type Update} from '../../records/link';
import {bInput} from './compare';
import {createPortal} from 'react-dom';
import {lazy,Suspense} from 'react';
import {useNavigation} from './navigation';
import {begin,type Saved,type Controls} from './compare';
// A failed optional download must not unmount the diagram or the other views.
// WebKit can reuse a failed module even after reload while this tab stays open.
const retryAdvice='网络恢复后，如需重试，请先保存草稿，再关闭并重新打开本页。';
const Simulator=lazy(()=>import('./Simulator').catch(()=>({
  default:({controls}:{controls:React.ReactNode})=><>
    <div className="simbar">{controls}</div>
    <p role="alert">模拟器未能加载。你可以继续操作上方的推演图，或<a href="#batch">按步骤阅读</a>。{retryAdvice}</p>
  </>
})));
const CodeReader=lazy(()=>import('./CodeReader').catch(()=>({
  default:()=><p role="alert">源码阅读器未能加载。你可以<a href="/zh/s02/source/" target="_blank" rel="noreferrer">在新标签页查看完整源码</a>，或<a href="#dispatch">回到正文</a>。{retryAdvice}</p>
})));
const Explore=lazy(()=>import('./Explore').catch(()=>({
  default:()=><p role="alert">深入探索未能加载。你可以先<a href="#practice">试做本章的四道原题</a>。{retryAdvice}</p>
})));
import '../../styles/workshop.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { advance, example, focusLine, item, MOVE, scenarios, start, titles, type Case, type Id, type Position } from './trace';
import { Flow } from './Flow';
import SourcePanel from './SourcePanel';
import '../../styles/dispatch.css';

// Five static Lucide 0.564.0 icons. See notices.txt.
const shapes={
  reset:<><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></>,
  previous:<><path d="M17.971 4.285A2 2 0 0 1 21 6v12a2 2 0 0 1-3.029 1.715l-9.997-5.998a2 2 0 0 1-.003-3.432z"/><path d="M3 20V4"/></>,
  next:<><path d="M21 4v16"/><path d="M6.029 4.285A2 2 0 0 0 3 6v12a2 2 0 0 0 3.029 1.715l9.997-5.998a2 2 0 0 0 .003-3.432z"/></>,
  play:<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>,
  pause:<><rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/></>,
};
function Icon({name}:{name:keyof typeof shapes}){
  return <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">{shapes[name]}</svg>
}
type Session={position:Position;focus:Id};
export default function Dispatch(){
  const [key,setKey]=useState<Case>('reverse');
  const [pos,setPos]=useState<Position>(start);
  const [running,run]=useState(false);
  const nav=useNavigation(()=>run(false));
  const [saved,save]=useState<Saved[]>([]);
  const [visited,remember]=useState<string[]>([]);
  useEffect(()=>{if(!visited.includes(nav.view))remember([...visited,nav.view])},[nav.view]);
  const [command,renew]=useState(0);
  const [speed,setSpeed]=useState(1);
  const [detail,setDetail]=useState(false);
  const [source,setSource]=useState(false);
  const [continuous,setContinuous]=useState(true);
  const [focus,setFocus]=useState<Id>('B');
  const [ready,setReady]=useState(false);
  const [reduce,setReduce]=useState(false);
  const trigger=useRef<HTMLButtonElement>(null);
  const previous=useRef<Partial<Record<Case,Session>>>({});
  const demo=useMemo(()=>example(key),[key]);
  const {frames}=demo;
  const frame=frames[pos.at], goal=frames[pos.target], last=frames.length-1;
  const moving=pos.at!==pos.target;
  const ratio=moving?pos.ms/MOVE:0;
  const call=item(demo,frame,focus);
  const line=focusLine(frame,focus);
  const playText=running?'暂停':moving||pos.dwell?'继续':pos.at===last?'重播':'播放';
  const transition=reduce?'none':moving?'moving':'still';
  useEffect(()=>{
    setReady(true);
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const changed=()=>{setReduce(media.matches);run(false)};
    changed();media.addEventListener('change',changed);
    const pause=()=>{if(document.hidden)run(false)};
    document.addEventListener('visibilitychange',pause);
    return ()=>{media.removeEventListener('change',changed);document.removeEventListener('visibilitychange',pause)};
  },[]);
  useEffect(()=>{
    if(!running)return;
    let id=0,previousTime=performance.now(), position=pos;
    function tick(time:number){
      const dt=Math.max(0,time-previousTime)*speed;
      previousTime=time;
      const needsMove=position.at!==position.target || (position.auto && position.dwell<=dt);
      if(reduce && needsMove){
        const at=position.at===position.target?position.at+1:position.target;
        const auto=position.auto && at<last && (continuous || !frames[at].stop);
        position={...start(at),auto,dwell:auto?2500:0};
      } else position=advance(position,frames,dt,continuous);
      setPos(position);
      if(position.at===position.target&&!position.auto)run(false);
      else id=requestAnimationFrame(tick);
    }
    id=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(id);
  },[running,speed,continuous,frames,reduce,last,command]);
  function choose(value:Case){
    if(value===key)return;
    run(false);
    previous.current[key]={position:pos,focus};
    setKey(value);setPos(previous.current[value]?.position??start());setFocus(previous.current[value]?.focus??'B');
  }
  function jump(n:number){
    run(false);
    setPos(start(n));
  }
  function step(direction:number){
    if(moving){jump(direction>0?Math.max(pos.at,pos.target):Math.min(pos.at,pos.target));return}
    const n=pos.at+direction;
    if(n<0||n>last)return;
    if(reduce){jump(n);return}
    renew(previous=>previous+1);setPos({...start(pos.at),target:n});run(true);
  }
  function toggle(){
    if(running){run(false);return}
    if(!moving&&pos.at===last)setPos({...start(),auto:true});
    else if(!moving||continuous)setPos({...pos,auto:true});
    run(true);
  }
  function open(){run(false);setSource(true)}
  function close(){
    setSource(false);
    requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  }
  function edit(k:Case,fresh:boolean){
    run(false);save(old=>[...old,{key,pos,focus}]);
    previous.current[key]={position:pos,focus};
    setKey(k);setFocus('B');
    setPos(start(fresh?0:Math.min(pos.at,begin(key,k))));
  }
  function restore(){
    const earlier=saved.at(-1);
    if(!earlier)return;
    run(false);setKey(earlier.key);setPos(earlier.pos);setFocus(earlier.focus);
    save(old=>old.slice(0,-1));
  }
  const shared:Controls={key,pos,focus,demo,speed,running,playText,play:toggle,pause:()=>run(false),
    next:()=>step(1),rate:setSpeed,jump,follow:setFocus,open:(n,button)=>nav.show('source',n,button),
    choose,edit,original:saved.at(-1),restore,learn:()=>nav.show('learn'),simulate:action=>nav.show('simulate',0,action)};
  useResume(rows=>{
    const trial=(branch:string):Saved|undefined=>{
      const d=rows.find(r=>r.kind==='trial'&&r.data.branch===branch)?.data;
      if(!d||d.turn!==1)return;
      const key=d.example as Case;
      if(d.input!==JSON.stringify(bInput(example(key))))return;
      return {key,focus:d.call as Id,pos:start(Number(d.step)-1)};
    };
    const active=trial('current');
    if(!active)return;
    run(false);setKey(active.key);setFocus(active.focus);setPos(active.pos);
    const prefs=rows.find(r=>r.kind==='preference'&&r.data.focus==='diagram')?.data;
    if(prefs){
      setSpeed(Number(prefs.speed)/100);
      const flags=String(prefs.expanded).split(',');
      setDetail(flags.includes('detail'));setContinuous(!flags.includes('pause'));
      const stack:Saved[]=[];
      const count=Number(flags.find(k=>k.startsWith('parents-'))?.slice(8));
      for(let i=0;i<Math.min(rows.length,count);i++){
        const s=trial('parent-'+i);if(!s)break;stack.push(s);
      }
      save(stack);
    }
  });
  useCheckpoint(()=>{
    const trial=(s:Saved,branch:string):Update=>({kind:'trial',data:{
      example:s.key,turn:1,call:s.focus,step:s.pos.at+1,input:JSON.stringify(bInput(example(s.key))),
      branch,parentStep:0,origin:'example',state:'idle',summary:example(s.key).frames[s.pos.at].label,star:false}});
    const width=Math.max(200,Math.min(4096,Math.round(document.querySelector('.dispatch')!.clientWidth)));
    return [trial(shared,'current'),...saved.map((s,i)=>trial(s,'parent-'+i)),
      {kind:'preference',data:{focus:'diagram',width,speed:Math.round(speed*100),
        expanded:[detail?'detail':'overview',continuous?'continuous':'pause','parents-'+saved.length].join(',')}},
      progress('trial','batch',key+' · 第 '+(pos.at+1)+' 步',focus)];
  },[key,focus,pos.at,saved,speed,continuous,detail,nav.view],'.dispatch,.sim,.views,.browser');
  const controls=<div className="commands">
      <div className="transport">
        <button disabled={!ready} aria-label="重置" title="重置" onClick={()=>jump(0)}><Icon name="reset"/></button>
        <button disabled={!ready||(!moving&&pos.at===0)} aria-label="上一步" title="上一步" onClick={()=>step(-1)}><Icon name="previous"/></button>
        <button disabled={!ready} className="play-button" aria-label={playText} title={playText} onClick={toggle}><Icon name={running?'pause':'play'}/></button>
        <button disabled={!ready||(!moving&&pos.at===last)} aria-label="下一步" title="下一步" onClick={()=>step(1)}><Icon name="next"/></button>
        <select disabled={!ready} value={speed} aria-label="播放速度" onChange={e=>setSpeed(Number(e.target.value))}>
          {[.5,1,1.5,2,4].map(x=><option key={x} value={x}>{x}×</option>)}
        </select>
        <label><input type="checkbox" disabled={!ready} checked={!continuous} onChange={e=>setContinuous(!e.target.checked)}/>关键处暂停</label>
      </div>
      <div className="progress">{frames.map((f,i)=>
        <button key={i} disabled={!ready} onClick={()=>jump(i)} aria-current={i===pos.at?'step':undefined}
          className={pos.at>=i?'past':''} aria-label={'第 '+(i+1)+' 步'} title={'第 '+(i+1)+' 步'}/>)}
        <output>{pos.at+1}/{frames.length}</output>
      </div>
    </div>;
  const summary=frame.stage==='input'?'response.content   →   tool_use × 2':
    frame.stage==='call'?'turn = AgentTurn.from_response(response)':
    frame.stage==='batch'?(demo.parallel?'ThreadPoolExecutor(max_workers=2)':'[self.dispatch(call) for call in calls]'):
    frame.stage==='collect'?'tool_call_count += len(dispatch_results)':
    frame.stage==='message'?'user.content = [ tool_result(A), tool_result(B) ]':
    call.state==='waiting'?'B 等待 · A 正在分发或返回':
    call.result?focus+' → '+call.result:call.state==='lookup'?'spec = self.get(call.name)':
    call.state==='checked'?'_validate_arguments(spec.input_schema, call.arguments)':'output = spec.handler(**arguments)';
  return <div className="dispatch" data-case={key} data-index={pos.at} data-phase={transition}
    data-progress={ratio.toFixed(4)} data-running={running} data-stage={frame.stage}
    data-ready={ready} data-step-target={pos.target}>
    <div className="panel">
      <div className="diagram-bar">
        <label>案例<select aria-label="选择案例" value={key} disabled={!ready} onChange={e=>choose(e.target.value as Case)}>
          {scenarios.map(([id,label])=><option value={id} key={id}>{label}</option>)}
        </select></label>
        <span className="status-note">第 1 轮 · 规则示意</span>
        <a href="#map" onClick={()=>run(false)}>原图对照</a>
        <div className="modes">
          <button disabled={!ready} aria-pressed={!detail} onClick={()=>setDetail(false)}>概览</button>
          <button disabled={!ready} aria-pressed={detail} onClick={()=>setDetail(true)}>细节</button>
        </div>
      </div>
      <div className="stage" tabIndex={0} aria-label="双请求图，窄屏可左右滚动">
        <Flow demo={demo} from={frame} to={goal} progress={ratio} detail={detail} focus={focus}/>
      </div>
      <div className="trace-line">
        <div className="modes">{(['A','B'] as Id[]).map(id=>
          <button disabled={!ready} key={id} aria-label={'跟踪 '+id} aria-pressed={focus===id} onClick={()=>setFocus(id)}>{id}</button>)}</div>
        <code title={summary}>{summary}</code>
        <button className="to-code" disabled={!ready} ref={trigger} onClick={open} title="暂停并查阅当前调用源码">源码 L{line} ↗</button>
      </div>
    </div>
    <div className="annotation" aria-live={running?'off':'polite'} aria-atomic="true">
      <strong>{frame.label}</strong>
      <p>{frame.note}</p>
    </div>
    {nav.view==='simulate'?<div className="relocated">
      <button onClick={()=>document.querySelector('.simbar')?.scrollIntoView({block:'center'})}>前往模拟器控制栏 ↓</button>
    </div>:controls}
    {detail&&<div className="detail">
      <p>调用 {focus} · {titles[call.state]} · 处理函数已进入 {call.count} 次</p>
      <code>{JSON.stringify({id:focus,name:call.name,input:call.args})}</code>
      <p>{call.block?'已写回 user 消息。内容只展示摘要。':call.complete?'本地结果已就绪，尚未发回模型。':'此项还没有返回结果。'}</p>
      {call.complete&&<code>{JSON.stringify(call.block??{call:focus,ok:!call.error,error_code:call.error?call.state:null,summary:call.result})}</code>}
      <p>蓝色表示当前请求，绿框表示已通过，红框指出失败位置。虚线框内的步骤已跳过。
      <a href="#batch" onClick={()=>run(false)}> 对照静态分步</a></p>
    </div>}
    {!ready&&<p className="fallback">可直接阅读 <a href="#batch">静态分步</a> 和 <a href="/zh/s02/source/">完整源码</a>。</p>}
    {nav.mount&&createPortal(<Suspense fallback={<p role="status">正在打开本章内容…</p>}>
      {(nav.view==='simulate'||visited.includes('simulate'))&&<div hidden={nav.view!=='simulate'}><Simulator c={shared} controls={nav.view==='simulate'?controls:null}/></div>}
      {nav.view==='source'&&<CodeReader c={shared} line={nav.line}/>}
      {(nav.view==='explore'||visited.includes('explore'))&&<div hidden={nav.view!=='explore'}><Explore c={shared}/></div>}
    </Suspense>,nav.mount)}
    {source&&<SourcePanel detail={detail} demo={demo} position={pos} focus={focus} onClose={close} onJump={n=>{jump(n);close()}}/>}
  </div>
}
