import {useResume,useCheckpoint,persist} from '../../records/link';
import {useEffect,useMemo,useState,useRef} from 'react';
import {scenarios,focusLine,titles,example,item,type Case,type Demo,type Frame} from './trace';
import {bInput,readInput,event,parallelSummary,type Controls} from './compare';

function Snapshot({title,d,f}:{title:string;d:Demo;f?:Frame}){
  return <section><small>{title} · {d.name}</small>
    {!f?<p>这个案例没有对应事件。</p>:<>
      <h4>{f.label}</h4>
      {(['A','B'] as const).map(id=>{
        const c=item(d,f,id);
        return <p key={id}><b>{id}</b>　{titles[c.state]} · 进入函数 {c.count} 次</p>
      })}
    </>}
  </section>
}
export default function Simulator({c,controls}:{c:Controls;controls:React.ReactNode}){
  const {demo:d,pos,focus,original}=c,frame=d.frames[pos.at];
  const before=useMemo(()=>original&&example(original.key),[original]);
  const [choice,pick]=useState<Case>(c.key);
  const [raw,setRaw]=useState('');
  const [bad,message]=useState('');
  const [sync,compare]=useState(false);
  const [reveal,setReveal]=useState(false);
  function change(k:Case){
    pick(k);setRaw(JSON.stringify(bInput(example(k)),null,2));message('');
  }
  const pending=useRef<import('../../records/schema').Row[]|undefined>(undefined);
  const [restored,arrive]=useState(0);
  const [starred,star]=useState('');
  useResume(rows=>{pending.current=rows;arrive(r=>r+1)});
  useEffect(()=>{
    change(c.key);setReveal(false);compare(false);star('');
    const rows=pending.current;
    if(!rows||!restored)return;
    const saved=rows.find(r=>r.kind==='trial'&&r.data.branch==='current');
    if(saved?.data.example!==c.key)return;
    const draft=rows.find(r=>r.kind==='trial'&&r.data.branch==='pending');
    if(draft)change(draft.data.example as Case);
    const pair=rows.find(r=>r.kind==='compare')?.data;
    if(pair&&original&&pair.left===original.key&&pair.right===c.key){
      compare(pair.scale==='event');
      setReveal(rows.some(r=>r.kind==='preference'&&r.data.focus==='comparison'&&r.data.expanded==='answer'));
    }
    pending.current=undefined;
  },[c.key,original,restored]);
  const activeInput=readValid();
  function readValid(){try{return readInput(raw,choice)}catch{return undefined}}
  useCheckpoint(()=>{
    const updates:import('../../records/link').Update[]=[];
    if(activeInput)updates.push({kind:'trial',data:{example:activeInput,input:JSON.stringify(bInput(example(activeInput))),
      branch:'pending',parentStep:0,state:'idle',summary:'待比较的输入',call:'B',step:1,turn:1,origin:'example',star:false}});
    if(original)updates.push({kind:'compare',data:{left:original.key,right:c.key,selected:'right',scale:sync?'event':'step',
      leftStep:original.pos.at+1,rightStep:pos.at+1}},
      {kind:'preference',data:{focus:'comparison',expanded:reveal?'answer':'closed',speed:Math.round(c.speed*100),
        width:Math.max(200,Math.min(4096,document.querySelector('.sim')!.clientWidth))}});
    return updates;
  },[activeInput,original,c.key,pos.at,sync,reveal],'.sim');
  async function favorite(){
    const ok=await persist({kind:'trial',append:true,data:{example:c.key,turn:1,step:pos.at+1,call:focus,
      input:JSON.stringify(bInput(d)),branch:'favorite',parentStep:0,state:'idle',summary:frame.label,star:true,origin:'example'}});
    star(ok?'已收藏这个步骤。':'未保存，请查看本机记录。');
  }
  function submit(fresh:boolean){
    let k;
    try{k=readInput(raw,choice)}catch{}
    if(!k){message('请使用所列六组条件之一。这里不运行任意工具，也不读取你电脑上的文件。');return}
    if(k===c.key&&!fresh){message('条件没有变化。可以另起一次实验。');return}
    c.edit(k,fresh);
  }
  const matched=before?.frames.find(f=>event(f)===event(frame));
  return <section className="study sim">
    <h2>Agent 循环模拟器</h2>
    <p className="dim">第一轮 · {d.name}。按规则推演，沿用上方图中的 A 和 B。</p>
    <div className="window">
      <div className="simbar">{controls}</div>
      <div className="tracebody">
        <small>{pos.at===pos.target?'第 '+(pos.at+1)+' 步':'第 '+(pos.at+1)+' → '+(pos.target+1)+' 步 · '+Math.round(pos.ms/4)+'%'}</small>
        <h3>{frame.label}</h3>
        <p>{frame.note}</p>
        <div className="pair">{(['A','B'] as const).map(id=>{
          const call=item(d,frame,id);
          return <button key={id} aria-pressed={focus===id} onClick={()=>c.follow(id)}>
            <b>{id}　{call.name}</b><code>{JSON.stringify(call.args)}</code>
            {titles[call.state]} · 进入函数 {call.count} 次
          </button>
        })}</div>
        <div className="row">
          <label>当前实验　<select aria-label="当前实验" value={c.key} onChange={e=>c.choose(e.target.value as Case)}>
            {scenarios.map(([k,name])=><option key={k} value={k}>{name}</option>)}
          </select></label><button onClick={e=>c.open(focusLine(frame,focus),e.currentTarget)}>查调用 {focus} · L{focusLine(frame,focus)}</button>
          </div>
        {frame.stage==='message'&&<pre>{JSON.stringify(item(d,frame,focus).block,null,2)}</pre>}
      </div>
    </div>
    <div className="row"><button onClick={favorite}>收藏当前步骤</button><small>{starred}</small></div>
    <h3>只改 B，哪一步最先受影响？</h3>
    <p>保留 A 对 README.md 的读取。选一组条件，或者改下面的 JSON。可选范围与图中六例相同。保留原实验后，可以回到当时的进度。</p>
    <div className="row"><label>B 的条件　<select aria-label="B 的条件" value={choice} onChange={e=>change(e.target.value as Case)}>
      {scenarios.map(([k,label])=><option value={k} key={k}>{label}</option>)}</select></label>
      <button onClick={()=>change('missing-read')}>去掉读取路径</button>
      <button onClick={()=>change('missing-write')}>换成缺路径的写入</button></div>
    <textarea rows={5} maxLength={480} aria-label="请求 B 的 JSON" spellCheck={false} value={raw}
      onChange={e=>{setRaw(e.target.value);message('')}}/>
    <div className="row"><button className="dark" onClick={()=>submit(false)}>保留原实验并修改</button>
      <button onClick={()=>submit(true)}>另起实验</button></div>
    {bad&&<p role="alert">{bad}</p>}
    {before&&original&&<section className="comparison">
      <h3>变化摘要</h3>
      <p>{before.name} → {d.name}。原实验停在第 {original.pos.at+1} 步，跟踪 {original.focus}。{before.tool===d.tool?'登记的工具不变。':'工具变了，需要重新决定整批的调度。'}</p>
      <div className="row"><button onClick={c.restore}>返回原实验</button>
        <button onClick={()=>compare(!sync)} aria-expanded={sync}>{sync?'收起对照':'按事件同步对照'}</button>
        <button onClick={()=>setReveal(!reveal)}>{reveal?'隐藏结果':'揭晓结果与原因'}</button></div>
      {sync&&<>
        <div className="row"><button onClick={()=>c.jump(Math.max(0,pos.at-1))} disabled={!pos.at}>上一事件</button>
          <button onClick={c.next} disabled={pos.at===d.frames.length-1}>下一事件</button>
          <small>只跟随右侧的 {focus}，左侧按相同事件定位。</small></div>
        <div className="pair"><Snapshot title="原实验" d={before} f={matched}/><Snapshot title="当前" d={d} f={frame}/></div>
      </>}
      {reveal&&<>
        <table><thead><tr><th>对照项</th><th>原实验</th><th>当前实验</th></tr></thead>
          <tbody>{parallelSummary(before,d).map(([title,x,y])=><tr key={title}><th>{title}</th><td>{x}</td><td>{y}</td></tr>)}</tbody></table>
        <p>{d.frames[2].note} {d.frames.at(-3)!.note} {d.frames.at(-2)!.note}</p>
      </>}
    </section>}
    <p className="dim">上面的推演按规则展示，没有启动线程、读写文件或调用模型。</p>
    <div id="lab-slot" data-example={c.key}/>
  </section>
}
