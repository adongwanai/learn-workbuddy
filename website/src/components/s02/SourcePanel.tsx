import {useEffect,useRef,useState} from 'react';
import {MOVE,item,focusLine,titles,type Demo,type Id,type Position} from './trace';

type Props={detail:boolean;demo:Demo;position:Position;focus:Id;onClose:()=>void;onJump:(n:number)=>void};
import {sourceText,explain} from '../../loader.js';
export function useSource(){
  const [lines,setLines]=useState<string[]>([]),[failure,fail]=useState('');
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    const cancel=()=>controller.abort();
    window.addEventListener('pagehide',cancel);
    fail('');
    sourceText('/s02/code.py',controller.signal).then(raw=>{
      const text=raw.trimEnd().split('\n');
      if (text.length!==607 || !text[230].includes('dispatch_many')) throw new Error('source mismatch');
      if(!controller.signal.aborted)setLines(text);
    }).catch(error=>{if(!controller.signal.aborted)fail(explain(error))});
    return ()=>{cancel();window.removeEventListener('pagehide',cancel)};
  },[attempt]);
  return {lines,problem:failure&&<p role="alert">{failure}<button onClick={()=>retry(n=>n+1)}>重试源码</button></p>};
}
export default function SourcePanel({detail,demo,position,focus,onClose,onJump}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const viewport=useRef<HTMLPreElement>(null);
  const intended=useRef(0);
  const {lines,problem}=useSource();
  const [following,setFollowing]=useState(true);
  const [manual,setManual]=useState<number>();
  const frame=demo.frames[position.at], call=item(demo,frame,focus);
  const current=focusLine(frame,focus);
  const active=manual??current;
  const locations=demo.frames.map((f,i)=>({line:focusLine(f,focus),label:f.label,index:i}));
  function locate(n:number){
    const box=viewport.current;
    if(!box)return;
    const line=box.querySelector<HTMLElement>('[data-line="'+n+'"]');
    if(!line)return;
    box.scrollTop=line.offsetTop-box.clientHeight*.38;
    intended.current=box.scrollTop;
  }
  function move(n:number){
    setFollowing(n===current);setManual(n===current?undefined:n);locate(n);
  }
  useEffect(()=>{
    const node=dialog.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  useEffect(()=>{if(lines.length)locate(current)},[lines,current]);
  return <dialog ref={dialog} className="listing" aria-label="当前调用源码" onCancel={e=>{e.preventDefault();onClose()}}>
    <div className="filebar"><strong>code.py <small>· 8f74e678</small></strong>
      <button onClick={onClose} autoFocus>返回推演</button>
    </div>
    <div className="split">
      <section>
        <p className="trace-tag">第 1 轮 · {demo.name} · 调用 {focus}</p>
        <p className="paused-step">{detail?'细节':'概览'} · 第 {position.at+1} 步
          {position.at!==position.target&&' → 第 '+(position.target+1)+' 步 · '+Math.round(position.ms/MOVE*100)+'%'} · 已暂停</p>
        <h3>{frame.label}</h3>
        <p>{frame.note}</p>
        <code>{call.name}({JSON.stringify(call.args)})</code>
        <p>{titles[call.state]} · 处理函数进入 {call.count} 次</p>
        {call.block&&<code>{JSON.stringify(call.block)}</code>}
        <div className="filelinks">
          <button onClick={()=>move(current)}>{following?'跟随中':'恢复跟随'} · L{current}</button>
          <button onClick={()=>move(231)}>批次定义</button>
          <button onClick={()=>move(208)}>单次定义</button>
          <button onClick={()=>move(259)}>参数检查</button>
        </div>
        {manual&&<small>正在查阅定义，此处未必经过。可恢复到原调用。</small>}
        <p>浅蓝行可点回对应步骤。关闭后推演仍暂停。</p>
        <a href={'/zh/s02/source/#L'+active} target="_blank" rel="noopener">另开完整源码 ↗</a>
      </section>
      {problem||(!lines.length?
        <p role="status">正在读取本章源码…</p>:
        <pre tabIndex={0} ref={viewport} aria-label="可滚动源码" onScroll={e=>{
          if(Math.abs(e.currentTarget.scrollTop-intended.current)>1)setFollowing(false);
        }}><code>{lines.map((line,i)=>{
          const n=i+1,match=locations.find(l=>l.line===n);
          const className=n===active?'line current':match?'line traceable':'line';
          const part=<><i>{n}</i>{line||' '}</>;
          return match?<button data-line={n} key={n} className={className}
            title={'回看 · '+match.label} onClick={()=>n===current?onClose():onJump(match.index)}>{part}</button>:
            <span className={className} key={n} data-line={n}>{part}</span>
        })}</code></pre>)}
    </div>
  </dialog>
}
