import {useCheckpoint,useResume,persist,progress} from '../../records/link';
import {useState} from 'react';
import type {Controls} from './compare';

const tasks=[
  ['理解','为什么模型看不到处理函数？','对照规格和发送出去的字段。','ToolSpec.model_schema 只交付名称、说明和参数模式。handler 和策略保留在程序里。',138],
  ['行为预测','两项都是读，B 却没有 path。它占不占调度名额？','先问调度器读了哪个字段。','两项进入并发路径，上限为 2。B 在单次分发的参数检查处返回，处理函数没有进入。',234],
  ['故障诊断','文件存在，但 limit 为 true。错误发生在哪里？','Python 中 bool 是 int 的子类。','校验器对 integer 和 number 额外排除 bool。会得到 invalid_arguments，文件还没打开。',292],
  ['源码追踪','B 的错误如何回到模型？','从错误对象回到它携带的 call。','结果对象保留原调用。to_protocol_block 写回原 ID 和错误标记，循环再把各块装成一条消息。',160],
  ['反例构造','怎样推翻“先返回的就是列表第一项”？','让第二项先返回，第一项暂时等待。','控制 A 等待 B 完成，用两个标记记录完成顺序，再断言列表仍为 A、B。仅看最终列表无法得出完成顺序。',244],
  ['代码修改','加一个只把小写转成大写的工具，要改循环吗？','先确定参数、返回值和是否有副作用。','给字符串参数 text 写入必填模式。把处理函数和并发策略登记为 ToolSpec。模型说明和 dispatch 都从同一注册表取用，循环无需新增分支。',179],
  ['测试设计','怎样证明缺参写入没有副作用？','文件不存在并不足以证明没进过函数。','同时检查 invalid_arguments、原 ID、写入函数进入次数为 0、写入前后的合成文件快照相同。再补一组参数齐全的正例。',221],
  ['架构设计','两次写入不同文件，能直接把写工具标为并发安全吗？','考虑两条路径指向同一个目标。','固定标记会影响所有调用。路径别名、覆盖和顺序依赖都要检查。可以先串行，也可在明确资源集合后加锁，再测冲突和失败恢复。',235],
  ['AI 代码审查','AI 建议删掉 except，把异常交给外层重试。应当采纳吗？','单个处理函数失败时，同批的另一项会怎样？','不能直接删。此边界把异常转成 execution_error，保留调用 ID。整批重试还可能重复已经发生的修改，应先核对副作用。',227],
] as const;
const variants=[
  {title:'读取缺少路径',tool:'read_file',input:'{}',pool:'并发',calls:'0',result:'invalid_arguments',why:'读取有并发安全标记。path 缺失，校验返回错误。'},
  {title:'写入只给内容',tool:'write_file',input:'{"content":"x"}',pool:'串行',calls:'0',result:'invalid_arguments',why:'write_file 会让整批走串行路径。它和上一例一样缺少 path，写入函数也没有执行。'},
  {title:'匹配一个不存在的文件名',tool:'glob',input:'{"pattern":"never-found-*.txt"}',pool:'并发',calls:'1',result:'成功',why:'glob 可以并发。参数合法，处理函数正常返回空匹配提示。没有命中和没有注册工具是两件事。'},
  {title:'调用未登记的名字',tool:'read_notes',input:'{}',pool:'串行',calls:'0',result:'unknown_tool',why:'调度时找不到规格，整批串行。B 的单次分发在名称查找处返回错误。'},
] as const;
type Answer={pool:string;calls:string;result:string;reason:string};
type Attempt={answer:Answer;hint:number;shown:boolean;first?:Answer;submitted?:Answer;helped?:boolean;afterHelp?:boolean};
const empty=():Attempt=>({answer:{pool:'',calls:'',result:'',reason:''},hint:0,shown:false});
function Challenge(){
  const [which,change]=useState(0);
  const [history,record]=useState(()=>variants.map(empty));
  const v=variants[which],s=history[which],a=s.answer;
  function update(patch:Partial<Attempt>){record(history.map((x,i)=>i===which?{...x,...patch}:x))}
  useResume(rows=>{
    const loaded=variants.map((_,i)=>{
      const d=rows.find(r=>r.kind==='challenge'&&r.data.task==='dispatch'&&r.data.variant==='v'+i)?.data;
      if(!d)return empty();
      try{
        const a=JSON.parse(String(d.draft)), f=d.first?JSON.parse(String(d.first)):undefined;
        const valid=(x:Answer)=>x&&['','并发','串行'].includes(x.pool)&&['','0','1'].includes(x.calls)&&
          ['','成功','unknown_tool','invalid_arguments','execution_error'].includes(x.result)&&
          typeof x.reason==='string'&&x.reason.length<=1800;
        if(!valid(a.answer)||![0,1,2].includes(a.hint)||!!a.hint!==d.hint||
          (f&&(!valid(f.answer)||typeof f.helped!=='boolean')))return empty();
        return {answer:a.answer,first:f?.answer,helped:f?.helped,hint:a.hint,shown:!!d.solution,
          submitted:a.checked===true?a.answer:undefined,afterHelp:a.afterHelp===true};
      }catch{return empty()}
    });
    record(loaded);
    const last=rows.find(r=>r.kind==='progress'&&r.data.area==='challenge');
    const i=variants.findIndex((_,i)=>last?.data.evidence==='v'+i);
    if(i>=0)change(i);
  });
  useCheckpoint(()=>[
    ...history.flatMap((item,i)=>i!==which&&!item.first&&!item.shown&&!item.hint&&Object.values(item.answer).every(x=>!x)?[]:[
      {kind:'challenge' as const,data:{task:'dispatch',variant:'v'+i,hint:item.hint>0,solution:item.shown,
        draft:JSON.stringify({answer:item.answer,hint:item.hint,checked:!!item.submitted,afterHelp:item.afterHelp}),
        first:item.first?JSON.stringify({answer:item.first,helped:!!item.helped}):'',
        evidence:item.submitted?(item.afterHelp?'已参考讲解':'提交前未看站内提示'):'未提交'}}]),
    progress('challenge','practice',s.submitted?'已核对选项':'草稿','v'+which)
  ],[history,which],'.challenge',330);
  const valid=!!(a.pool&&a.calls&&a.result&&a.reason.trim());
  const ok=s.submitted&&s.submitted.pool===v.pool&&s.submitted.calls===v.calls&&s.submitted.result===v.result;
  function field(k:keyof Answer,value:string){update({answer:{...a,[k]:value},submitted:undefined})}
  return <section className="challenge">
    <small>独立挑战 · 条件 {which+1} / {variants.length}</small>
    <h3>B 换成这一次调用，会发生什么？</h3>
    <p>A 读取 README.md。B 和 A 在同一轮。假设五个工具按原章登记，匹配目录里没有以 never-found- 开头的文件。</p>
    <pre><code>B　{v.tool}　{v.input}</code></pre>
    <div className="row">{([['pool','整批调度',['并发','串行']],['calls','B 进入函数',['0','1']],['result','B 的结果',['成功','unknown_tool','invalid_arguments','execution_error']]] as const).map(([k,t,opts])=>
      <label key={k}>{t} <select aria-label={t} value={a[k]} onChange={e=>field(k,e.target.value)}><option value="">请选择</option>{opts.map(x=><option key={x}>{x}</option>)}</select></label>)}</div>
    <textarea aria-label="判断依据" rows={3} maxLength={1800} value={a.reason} onChange={e=>field('reason',e.target.value)}
      placeholder="写出你的依据。再构造一个能改变其中一项判断的条件，说明准备检查什么。"/>
    <div className="row">
      <button className="dark" disabled={!valid} onClick={()=>update({submitted:a,afterHelp:s.hint>0||s.shown,first:s.first??a,helped:s.helped??(s.hint>0||s.shown)})}>核对判断</button>
      <button disabled={s.hint===2} onClick={()=>update({hint:s.hint+1})}>再给一条提示</button>
      <button onClick={()=>update({shown:true})}>看完整解答</button>
      <button onClick={()=>change((which+1)%variants.length)}>换个条件</button>
    </div>
    {s.hint>=1&&<p>先看两项的工具名。调度器决定是否并发时，有没有读参数？</p>}
    {s.hint===2&&<p>再沿着查名称、验参数、进入函数这条路径，找出 B 最早会停下来的位置。</p>}
    {s.submitted&&<p role="status">{ok?'三项预测都符合本例。理由和反例仍需你按源码核对。':'至少一项与本例不符。分别检查整批调度和单次分发。'}
      {s.afterHelp&&'本次作答前已参考提示或解答，不计独立完成。请换条件重做。'}</p>}
    {s.first&&<p>首次提交{s.helped?'前已看提示或解答':'前未看本题站内提示或解答'} · {s.first.pool} / {s.first.calls} / {s.first.result}。{s.first.reason}</p>}
    {s.shown&&<p className="answer">{v.title}。{v.why} B 的处理函数执行 {v.calls} 次。结果为 {v.result}。可换条件再试。</p>}
    <small>开启本机记录后，答案会保存在这个浏览器里。系统只核对三项选择，不据此评定独立工程能力。</small>
  </section>
}
export default function Explore({c}:{c:Controls}){
  const [alias,name]=useState(''),[reference,link]=useState(''),[message,say]=useState('');
  async function saveRef(){
    if(!alias.trim()||!reference.trim()||reference.split('/').some(x=>x==='..'||x==='.')){
      say('请填写别名和项目内的相对路径。');return;
    }
    const ok=await persist({kind:'project',append:true,data:{alias,reference,result:'仅记下位置，未验证'}});
    say(ok?'已记住位置，没有读取文件。':'未保存，请检查本机记录与相对路径。');
  }
  return <section className="study explore">
    <h2>执行流程</h2>
    <figure><img src="/s02/dispatch.svg" alt="原章分发与校验。三条错误路径都返回 ToolDispatchResult。"/><figcaption>沿实线看成功路径，再从三个出口分别回到结果对象。</figcaption></figure>
    <div className="row"><a href="#map">读原图与重绘图</a><a href="#next">从 s01 到 s03</a><a href="#practice">回到四道原题</a></div>
    <h3>为什么要把两层判断拆开？</h3>
    <p>整批先决定能不能同时开始。轮到每一项时，它还要单独证明自己能进入处理函数。把这两件事画成一次检查，会漏掉“进入并发路径却没有打开文件”的情况。</p>
    <Challenge/>
    <h3>沿源码核对九个判断</h3>
    {tasks.map(([kind,question,hint,answer,line])=><details key={kind}>
      <summary><small>{kind}</small>　{question}</summary>
      <p>{hint}</p><details><summary>查看推理</summary><p>{answer}</p></details>
      <button onClick={()=>c.open(line)}>查 code.py · L{line}</button>
    </details>)}
    <h3>自愿实践 · 给注册表加一个工具</h3>
    <p>从 <a href="#registry">本章的 ToolSpec</a> 开始，无需先做 s01。设工具名为 upper，唯一必填参数 text 是字符串，处理函数只返回 text.upper()。在纸上或编辑器里写出规格和下面三组断言，再对照注册与分发函数。</p>
    <ol><li>给出 abc，断言返回 ABC，结果块保留调用编号。</li>
      <li>去掉 text，断言返回 invalid_arguments，处理函数调用次数为零。</li>
      <li>再次登记同名工具。观察旧规格是否改变，再检查循环里有没有多出专门的条件分支。</li></ol>
    <div className="row"><button onClick={()=>c.open(179)}>查看注册检查</button><a href="#next">跳过实践，继续阅读</a></div>
    <div className="row">
      <label>实践别名 <input maxLength={80} value={alias} onChange={e=>name(e.target.value)}/></label>
      <label>相对路径 <input value={reference} placeholder="examples/upper.py" onChange={e=>link(e.target.value)}/></label>
      <button onClick={saveRef}>只记位置</button><small>{message}</small>
    </div>
    <p className="dim">以上为设计与自检任务。这里没有运行代码。到 s03 再考虑怎样让模型按需找到这个工具。</p>
  </section>
}
