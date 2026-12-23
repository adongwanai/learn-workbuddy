import type {Chapter,Frame} from './model'

// Compare two named observations, never two steps that merely occupy the same index.
const pairs=[
 ['C05','C08','改排名和换冲突键','从同一份五条事件出发，分别只改一项。回放会对照原召回的排名，没有第二份冲突键可比。'],
 ['I01','I02','最低分 0.35 与 0.349','差别始于最低分检查。W 没有达标时，项目规则的优先级不再起作用。'],
 ['I01','I03','正常预算与零预算','冲突时都先淘汰 U。差别始于装入上下文的那一步，放不下 W 时不会让 U 补位。'],
 ['I01','I04','有无共同的冲突键','差别始于给 U 标注冲突关系。少了这个标记，两条不同的文字都能通过。'],
 ['C04','B03','只读回放与重新提问','两边都能看见 W。重新提问会创建另一个会话并执行列目录，读回依据不会。'],
 ['E02','E03','同一请求连续批准两次','两次都收到批准。第二次仍进入处理器，所以累计数从 1 变成 2。'],
 ['G02','G04','未知工具与未批准的写入','同一轮都被拒绝。u 在查表时就返回，w 到达分发器后才返回，只有 w 计入工具统计。'],
 ['F03','F04','竞争时记录相同与正文冲突','两边都重读同一编号。正文不同就在六字段比对时停止，不能复用。'],
 ['C01','C03','首次中断与已有旧选择','区别在于是否存在上一次完整选择。新召回本身没有决定采用哪条记录。']
]
// Persist the two event addresses, even when the chapter case is the same.
export function savedPair(pick:string){
 const pair=pairs.find(([a,b])=>a+'-'+b===pick)
 if(!pair)return null
 const [a,b]=pair
 return {left:a[0],leftStep:Number(a.slice(1)),right:b[0],rightStep:Number(b.slice(1))}
}
export function restorePair(row?:Record<string,unknown>){
 if(!row||row.scale!=='event')return ''
 const code=(key:string)=>String(row[key])+String(row[key+'Step']).padStart(2,'0')
 const pick=code('left')+'-'+code('right')
 return savedPair(pick)?pick:''
}
export function Compare({chapter,current,pick,select,jump}:{
 chapter:Chapter;current:Frame;pick:string;select:(key:string)=>void;jump:(event:string)=>void
}){
 const chosen=pairs.find(([a,b])=>a+'-'+b===pick)
 const [left,right]=chosen??[]
 const items=[left,right].map(id=>{
  const trial=chapter.trials.find(t=>t.id===id?.[0])
  const frame=trial?.frames.find(f=>f.at===id)
  return {frame,labels:trial?.labels}
 })
 return <div className="cap-compare">
  <h3>哪一步开始不同？</h3>
  <div className="tools"><label>对照　<select value={pick} onChange={e=>select(e.target.value)}>
   <option value="">选择两种条件</option>
   {pairs.map(([a,b,title])=><option key={a+b} value={a+'-'+b}>{title}</option>)}
  </select></label></div>
  {chosen&&<>
   <div className="side-by-side">
    {items.map(({frame,labels},i)=>frame&&labels&&<section key={frame.at}>
     <strong>{frame.at} · {frame.title}</strong>
     <dl>{labels.map((label,j)=><div key={label}><dt>{label}</dt>
      <dd className={items[1-i].labels?.[j]===label&&items[1-i].frame?.values[j]!==frame.values[j]?'diff':''}>{frame.values[j]}</dd>
     </div>)}</dl>
     <div className="tools"><button aria-pressed={current.at===frame.at} onClick={()=>jump(frame.at)}>定位到 {frame.at}</button></div>
    </section>)}
   </div>
   <details><summary>核对最早的分歧</summary><p>{chosen[3]}</p></details>
  </>}
 </div>
}
