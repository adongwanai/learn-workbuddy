import {persist,useCheckpoint,useResume} from '../../records/link'
import {useState} from 'react'
import type {Chapter} from './model'

export function Challenge({data:d,integrated}:{data:Chapter;integrated:boolean}){
 const [number,set]=useState(0),[answer,choose]=useState(-1)
 const [answerHelp,used]=useState(0)
 const [draft,write]=useState(''),[reveal,show]=useState(false)
 const [answers,keep]=useState<Record<number,{option:number;help:number;tries:number}>>({})
 const [assistance,remember]=useState<Record<number,number>>({})
 const help=assistance[number]??0
 const q=d.questions[number],first=answers[number]
 useResume(rows=>{
   if(!integrated)return
   const saved:typeof answers={},helped:typeof assistance={}
   for(const row of rows){
     if(row.kind!=='challenge')continue
     const data=row.data
     if(data.task==='construct'){write(String(data.draft));show(!!data.solution);continue}
     const i=d.questions.findIndex((_,n)=>data.variant===String(n))
     if(i<0||data.task!=='choice')continue
     const index=d.questions[i].options.findIndex(x=>x===data.first)
     if(index>=0)saved[i]={option:index,help:Number(data.evidence)||0,tries:1}
     helped[i]=data.solution?2:data.hint?1:0
   }
   keep(saved);remember(helped)
 })
 useCheckpoint(()=>!integrated?[]:[{kind:'challenge',data:{task:'construct',variant:'main',draft,
     first:'',hint:false,solution:reveal,evidence:''}}],[draft,reveal],'.practice',400)
 // Queue each discrete action under its own variant. Switching questions must
 // never cancel a pending first answer or a hint. Drafts still debounce above.
 function record(event:React.MouseEvent,answer:typeof first|undefined,level:number){
   if(!integrated||!event.isTrusted)return
   void persist({kind:'challenge',data:{task:'choice',variant:String(number),draft:'',
     first:answer?q.options[answer.option]:'',hint:level>0,solution:level===2,evidence:String(answer?.help??0)}})
 }
 function hint(event:React.MouseEvent,stage:number){
   const level=Math.max(help,stage)
   remember({...assistance,[number]:level})
   record(event,first,level)
 }
 function respond(event:React.MouseEvent,i:number){
   const next=first?{...first,tries:first.tries+1}:{option:i,help,tries:1}
   choose(i);used(help)
   keep({...answers,[number]:next})
   record(event,next,help)
 }
 return <section className="practice lesson">
   <h2>先做一次独立判断</h2>
   <p>{q.prompt}</p>
   <div className="tools">{q.options.map((x,i)=><button key={i} aria-pressed={answer===i} onClick={e=>respond(e,i)}>{x}</button>)}</div>
   <div className="tools">
     <button onClick={e=>hint(e,1)}>给我提示</button>
     <button onClick={e=>hint(e,2)}>查看解答</button>
     <button onClick={()=>{set(1-number);choose(-1)}}>换个条件再试</button>
   </div>
   {first&&<p className="trace-tag">本页首答「{q.options[first.option]}」 · {first.help===2?'已看解答':first.help?'使用过提示':'首答前未看提示'} · 已回答 {first.tries} 次</p>}
   <div role="status">{answer>=0&&(answer===q.correct?(answerHelp===2?'查看解答后答对。':answerHelp?'提示后答对。':'判断正确。'):'再检查分支的先后顺序。')}
    {help===1&&answer!==q.correct&&q.hint}
    {(help===2||answer===q.correct)&&<p>{q.options[q.correct]}。{q.why}</p>}
   </div>
   <h2>构造一条能推翻猜想的测试</h2><p>{d.task}</p>
   <label>你的输入和预期结果{integrated?'（按本机记录开关保存，请勿填入私人内容）':'（仅此页，刷新即清空）'}<textarea maxLength={8000} value={draft} onChange={e=>write(e.target.value)} rows={4}/></label>
   <div className="tools"><button onClick={()=>show(!reveal)}>{reveal?'收起':'查看核对方法'}</button></div>
   {reveal&&<p>{d.check}</p>}
   <p>{d.next}</p>
 </section>
}
