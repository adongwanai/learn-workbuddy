import {useCheckpoint,useResume,persist,progress} from '../../records/link';
import {useEffect,useMemo,useRef,useState} from 'react';
import {useSource} from './SourcePanel';
import {focusLine,item,titles} from './trace';
import type {Controls} from './compare';

const root='https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/';
const code=root+'s02_tool_dispatch/code.py';
const questions=[['怎样保留原编号',120],['什么时候选并发',234],['如何拦住缺参',219],['错误如何回到模型',160],['怎样把结果装进消息',569]] as const;
import index from '../../../.tmp/data/directory.json';
const pathLines=[213,221,226,228,229,240,242];
export default function CodeReader({c,line}:{c:Controls;line:number}){
  const {lines,problem}=useSource();
  const [q,query]=useState(''),[fold,collapse]=useState(0);
  const [status,note]=useState(''),[follows,follow]=useState(!line);
  const [selection,select]=useState(line||1);
  const [layout,size]=useState('inline'),[width,resize]=useState(38);
  const [order,sort]=useState(line?'file':'trace');
  const viewport=useRef<HTMLPreElement>(null);
  const intended=useRef(0);
  const column=useRef<HTMLDivElement>(null);
  const [article,read]=useState(false);
  useEffect(()=>{
    if(layout==='side')document.querySelector('.views')?.scrollIntoView({block:'start'});
    if(!article||layout==='inline'||!column.current)return;
    const lesson=document.getElementById('learn')!;
    const home=lesson.parentElement!,sibling=lesson.nextSibling;
    column.current.append(lesson);
    lesson.hidden=false;
    const link=lesson.querySelector<HTMLAnchorElement>('a[href$="#L'+line+'"]');
    if(link)column.current.scrollTop=link.offsetTop-60;
    return ()=>{
      home.insertBefore(lesson,sibling);
      lesson.hidden=!document.querySelector('.views a:first-child[aria-current]');
    };
  },[article,layout]);
  const frame=c.demo.frames[c.pos.at],here=focusLine(frame,c.focus),call=item(c.demo,frame,c.focus);
  const n=follows?here:selection;
  const [explain,show]=useState(false);
  const current=index.filter(s=>s.first<=n&&s.last>=n).at(-1);
  const matches=useMemo(()=>lines.flatMap((s,i)=>q&&s.toLowerCase().includes(q.toLowerCase())?[i+1]:[]),[q,lines]);
  const all=c.demo.frames.map(f=>focusLine(f,c.focus));
  const passed=all.slice(0,c.pos.at+1);
  const hit=all.indexOf(n);
  const mark=passed.includes(n)?'已到达':hit>=0?'尚未到达':pathLines.includes(n)?'当前调用未触发':'此行没有独立事件，是否经过未知';
  useEffect(()=>{follow(!line);if(line)select(Math.max(1,Math.min(line,607)))},[line]);
  useEffect(()=>{
    const box=viewport.current;
    if(!box)return;
    box.scrollTop=Math.max(0,((fold||n)-1)*22-box.clientHeight*.35);
    intended.current=box.scrollTop;
  },[n,lines,layout,fold]);
  useEffect(()=>{
    function esc(e:KeyboardEvent){if(e.key==='Escape')size('inline')}
    document.addEventListener('keydown',esc);
    return ()=>document.removeEventListener('keydown',esc);
  },[]);
  const [memo,annotate]=useState('');
  const locator={file:'s02_tool_dispatch/code.py',symbol:current?.name??'module',first:n,last:n,
    fingerprint:current?.fingerprint??'d4f476e6ea53622e534e55358e404cc3da65c5ea662e9f0b5056f81028e68251',follow:follows};
  useResume(rows=>{
    if(line)return;
    const s=rows.find(r=>r.kind==='source'&&r.data.text==='')?.data;
    const prefs=rows.find(r=>r.kind==='preference'&&r.data.focus==='reader')?.data;
    if(!s)return;
    const at=Number(s.first);
    const where=index.filter(x=>x.first<=at&&x.last>=at).at(-1);
    if(s.first!==s.last||s.symbol!==(where?.name??'module')||s.fingerprint!==(where?.fingerprint??'d4f476e6ea53622e534e55358e404cc3da65c5ea662e9f0b5056f81028e68251')){
      note('无法确定原来的行，旧记录仍可查看。');return;
    }
    follow(s.follow===true);select(at);
    if(prefs){
      const [mode,by,content,directory,foldAt]=String(prefs.expanded).split(',');
      if(['inline','side','wide'].includes(mode))size(mode);
      if(['trace','file','ask'].includes(by))sort(by);
      read(content==='lesson');show(directory==='directory');
      if(/^\d+$/.test(foldAt)&&Number(foldAt)<=607)collapse(Number(foldAt));
      const w=document.getElementById('workshop')!.clientWidth;
      resize(Math.max(28,Math.min(55,Math.round(100*Number(prefs.width)/Math.max(1,w)))));
    }
  });
  useCheckpoint(()=>[
    {kind:'source',data:{...locator,text:''}},
    {kind:'preference',data:{focus:'reader',speed:Math.round(c.speed*100),
      expanded:[layout,order,article?'lesson':'trace',explain?'directory':'closed',fold].join(','),
      width:Math.max(200,Math.min(4096,Math.round(document.getElementById('workshop')!.clientWidth*width/100)))}},
    progress('source','dispatch',locator.symbol,'L'+n)
  ],[n,layout,order,follows,article,explain,width,fold],'.browser');
  async function addNote(){
    if(!memo.trim())return;
    if(await persist({kind:'source',data:{...locator,text:memo},append:true})){annotate('');note('批注已保存在本机。')}
    else note('批注尚未保存，请查看本机记录。');
  }
  function visit(i:number){c.pause();follow(false);select(i);collapse(0);note('')}
  function back(){if(viewport.current){viewport.current.scrollTop=Math.max(0,(here-1)*22-viewport.current.clientHeight*.35);intended.current=viewport.current.scrollTop}follow(true);collapse(0);note('')}
  function search(){
    if(!matches.length)return;
    visit(matches.find(x=>x>n)??matches[0]);
  }
  async function copy(part:boolean){
    const text=part&&current?lines.slice(current.first-1,current.last).join('\n'):lines.join('\n')+'\n';
    try{await navigator.clipboard.writeText(text);note(part?'已复制当前定义。':'已复制整份文件。')}
    catch{note('浏览器不允许复制。可选择原文后手动复制。')}
  }
  const codeRows=useMemo(()=>lines.map((s,i)=>{
    const a=i+1;
    return <button key={a} className={'code-line'+(a===n?' selected':'')} data-n={a} onClick={()=>{visit(a);show(true)}}
      aria-label={'第 '+a+' 行 '+s} tabIndex={a===n?0:-1}><i>{a}</i>{s}</button>
  }),[lines,n]);
  if(problem)return problem;
  if(!lines.length)return <p role="status">正在载入本章源码…</p>;
  const extra=layout!=='inline';
  const vars=extra?{gridTemplateColumns:width+'% minmax(0,1fr)'}:{};
  return <section className={'study browser '+layout}>
    <div className="file-title"><i/><i/><i/><code>s02_tool_dispatch/code.py</code><a href={code+'#L'+n} target="_blank" rel="noreferrer">8f74e678 · L{n} ↗</a></div>
    <div className="row">
      <button onClick={c.learn}>返回正文</button>
      {!extra&&<button aria-expanded={explain} onClick={()=>show(!explain)}>{explain?'收起目录':'目录与搜索'}</button>}
      {['原位','并排','全屏'].map((x,i)=><button key={x} aria-pressed={layout===['inline','side','wide'][i]} onClick={()=>size(['inline','side','wide'][i])}>{x}</button>)}
      {extra&&<input type="range" min="28" max="55" aria-label="解释栏宽度" value={width} onChange={e=>resize(+e.target.value)}/>}
      {extra&&<button onClick={()=>read(!article)}>{article?'查看调用':'对照正文'}</button>}
      <button onClick={()=>copy(false)}>复制全文</button>
      <button disabled={!current} onClick={()=>copy(true)}>复制定义</button>
    </div>
    <div><details><summary>给 L{n} 写批注</summary>
      <textarea aria-label="源码批注" maxLength={8000} value={memo} onChange={e=>annotate(e.target.value)}/>
      <button onClick={addNote}>保存 L{n} 批注</button>
    </details></div>
    {status&&<p role="status">{status}</p>}
    <div className="readergrid" style={vars}>
      {extra&&article&&<div ref={column} className="text-column" tabIndex={0} aria-label="对照正文"/>}
      <div className="explain" hidden={extra?article:!explain}>
        <div className="row">
          <select aria-label="阅读顺序" value={order} onChange={e=>sort(e.target.value)}>
            <option value="file">按文件</option><option value="trace">按执行顺序</option><option value="ask">按问题</option>
          </select>
          <select aria-label="定位代码" value="" onChange={e=>visit(+e.target.value)}>
            <option value="" disabled>跳到…</option>
            {order==='file'?index.map(s=><option key={s.first} value={s.first}>L{s.first} {s.name}</option>):
              order==='ask'?questions.map(([s,i])=><option key={i} value={i}>{s}</option>):
              c.demo.frames.map((f,i)=><option key={i} value={all[i]}>{i+1}　{f.label}</option>)}
          </select>
          <button disabled={!current} onClick={()=>{c.pause();collapse(fold?0:current?.first??0)}}>{fold?'展开定义':'折叠定义'}</button>
          {fold&&current&&<small>已折叠 {current.last-current.first} 行</small>}
        </div>
        <div className="row">
          <input type="search" placeholder="查函数、类或文本" aria-label="搜索源码" value={q} onChange={e=>query(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')search()}}/>
          <button disabled={!matches.length} onClick={search}>下一处</button>
          {q&&<small>共 {matches.length} 处</small>}
        </div>
        <p><b>第 1 轮 · {c.demo.name} · 跟踪 {c.focus}</b>　{titles[call.state]}<br/><code>{call.name} {JSON.stringify(call.args)}</code></p>
        <p>{frame.note}</p>
        <div className="row">
          {(['A','B'] as const).map(id=><button key={id} aria-pressed={id===c.focus} onClick={()=>{c.follow(id);back()}}>调用 {id}</button>)}
          <button onClick={back}>{follows?'跟随中':'恢复跟随'} · L{here}</button>
          {layout==='wide'?<button onClick={()=>{back();c.play()}}>{c.playText}</button>:<a href="#diagram" onClick={c.pause}>回到播放栏</a>}
          <button onClick={()=>visit(208)}>进入 dispatch</button>
        </div>
        <p>所选 L{n} · {mark}。{n>=231&&n<=245?'先看并发标记，再把每一项交给 dispatch。':n>=208&&n<=229?'调用 handler 以前，登记和校验两关都要通过。':''}</p>
        {hit>=0&&<button onClick={()=>{size('inline');c.jump(n===here?c.pos.at:hit);c.simulate(n===here?'resume':undefined)}}>回看对应步骤</button>}
        {hit<0&&pathLines.includes(n)&&<button onClick={()=>{
          const k=n===213?'unknown':n===221?'missing-read':n===228?'handler':n===240?'missing-write':'reverse';
          c.edit(k,true);c.follow('B');size('inline');c.simulate();
        }}>打开可观察的案例</button>}

      </div>
      <pre className="code-pane" ref={viewport} tabIndex={0} aria-label="607 行教学源码"
        onScroll={e=>{if(Math.abs(e.currentTarget.scrollTop-intended.current)>1&&follows){select(n);follow(false)}}}>
        <code>{fold&&current?codeRows.filter((_,i)=>i+1<=current.first||i+1>current.last):codeRows}</code>
      </pre>
    </div>
    <details><summary>对照原始代码、测试与另一个注册表</summary>
      <h3>从 s01 到 s02，哪一行决定走哪条路？</h3>
      <p><a href={root+'s01_agent_loop/code.py#L232-L267'}>s01 原文件 · 304 行</a>　<a href={code+'#L530-L578'}>s02 原文件 · 607 行</a></p>
      <div className="pair">
        <section><b>s01 · 第 265 行</b><pre>results = [execute_bash_call(call) for call in turn.tool_calls]</pre>
          <a href={root+'s01_agent_loop/code.py#L201-L216'}>execute_bash_call</a> 在函数内部检查 command，直接组装 tool_result。</section>
        <section><b>s02 · 第 568 行</b><pre>dispatch_results = registry.dispatch_many(list(turn.tool_calls))</pre>
          <button onClick={()=>{show(true);visit(231)}}>定位 dispatch_many</button> 先决定批次策略，单次分发给出结果对象，最后才转换成协议块。</section>
      </div>
      <p>取同一个 bash 请求，保留编号 B，参数设为 {'{}'}。沿两份代码推演，两边都不会执行命令。s01 把错误写在 content 里，未设置 is_error。s02 缺少必填 command，返回 invalid_arguments，结果块带 is_error。这里只对照可以从代码判断的分支。</p>
      <p>read_file、write_file、edit_file 和 glob 在 s01 没有对等的独立工具，不把它们列成同一条件下的行为差异。</p>
      <p>本页保留 <a href="/zh/s02/source/" target="_blank" rel="noreferrer">607 行静态原文</a>。可查 <a href={root+'tests/test_s02_tool_dispatch.py'}>分发测试</a> 和 <a href={root+'tests/test_s02_handler_error_strings.py'}>错误字符串测试</a>、<a href={root+'tests/test_s02_s04_glob_metachar_adversarial.py'}>glob 元字符测试</a>，确认失败时有没有进入处理函数。</p>
      <p><a href={root+'mini_workbuddy/tools.py#L84-L124'}>mini_workbuddy 的 ToolRegistry</a> 构造时接收配置和存储，还会预留调用编号。本章从已有请求保留编号。二者的初始化条件和编号来源不同。模拟器只展示 s02。这里对照两个类的职责，没有运行另一套实现。</p>
    </details>
  </section>
}
