import type {Chapter,Four} from './model'
import {trials,type Script} from './unit'

function loop(id:string):Script{
 const short=id==='C', absent=id==='B'||id==='D', clipped=id==='D', two=id==='E'
 const name=({A:'读一份说明',B:'去掉工具请求',C:'只给一轮',D:'无调用且被截断',E:'同一轮读两份'} as Record<string,string>)[id]
 const tag=clipped?'max_tokens':'end_turn'
 const input='上限 '+(short?1:2)+' 轮 · '+tag+' · '+(absent?'没有调用':two?'调用 A 和 B':'调用 A')
 const ask=short?'1 / 1':'1 / 2', ids=two?'A、B':'A'
 const state=(count:number,tools:string,decision:string,round=ask):Four=>[round,['','用户','用户 → 助手','用户 → 助手 → 结果','用户 → 助手 → 结果 → 助手'][count],tools,decision]
 const steps:Script[3]=[
   ['ask',0,state(1,'尚未收到','等待回复'),'工具说明和问题一起传过去。只有问题记在历史里。'],
   ['save',1,state(2,absent?'无请求':'请求 '+ids,tag),'整条回复只存一次。'+(absent?'这句话后面没有工具块。':'文字后面还有工具块。')],
 ]
 if(absent){
   steps.push(['finish',3,state(2,'无请求',clipped?'max_tokens':'final_answer'),clipped?
     '没有工具请求，才轮到截断标记决定结果。':'程序停了，但项目名还没有找到。停止原因不能替你判断答案好坏。',clipped])
 }else{
   steps.push(['check',3,state(2,'请求 '+ids,'继续处理'),'end_turn 只表示这次回复结束。先处理回复里的请求。'],
     ['tool',2,state(2,'A 已返回',two?'还有 B':'等待回填'),two?'B 还没开始。暂存区和消息历史是两处地方。':'固定替身给出文本。历史暂时仍是两条。'])
   if(two)steps.push(['second',2,state(2,'A、B 已返回','等待回填'),'第二条命令在第一条之后执行，两份结果各带自己的调用编号。'])
   steps.push(['feedback',1,state(3,'已交回 '+ids,'检查轮次'),'这条 user 消息是程序代填的。'+(short?'还有下一轮可以发吗？':'看下一次请求会带上几条消息。')])
   if(short)steps.push(['limit',3,state(3,'已交回 A','max_turns'),'结果已经写进历史。模型没有第二次机会读到它。',true])
   else steps.push(['again',0,state(3,'已交回 '+ids,'等待回复','2 / 2'),'这次请求才把工具结果送到模型面前。'],
     ['reply',1,state(4,'无新请求','end_turn','2 / 2'),'找找这次回复里还有没有工具块。'],
     ['finish',3,state(4,'无新请求','final_answer','2 / 2'),'最后一轮能正常答完。只有还想继续问却没了轮次，才会用到 max_turns。'])
 }
 return [id,name,input,steps]
}

export default function makeChapter(rows:unknown[][]):Chapter{
 return {key:'s01',title:'Agent 循环',group:'基础机制',subtitle:'从一条读文件的请求开始，追踪四条消息怎样接成两轮对话。',
 question:'助手说「我先查一下」。现在该把这句话交给你，还是继续替它做事？',
 mechanism:'Agent 循环',path:'s01_agent_loop',figure:'agent-loop',diagram:'从一句话到下一轮请求',
 labels:['已问 / 上限','消息顺序','工具请求与结果','停止判断'],
 boundary:'上图按固定回复推演。Python 核对运行原章循环和结果封装，命令由计数替身接收，不启动 Shell，也不读文件。',
 trials:trials(rows, Array.from('ABCDE',loop)),
 questions:[
 {prompt:'最后一轮有两个工具请求。两次操作都返回后，历史里新增了几条消息？',options:['一条','两条','三条'],correct:1,hint:'把助手的回复也算进去。',why:'先记一条完整回复，再把两份结果放进同一条 user 消息。上限只阻止下一轮请求。'},
 {prompt:'回复里既有 max_tokens 又有一条工具请求，仍有轮次。程序接下来怎么做？',options:['先处理调用','直接报告截断','把这次回复丢掉'],correct:0,hint:'看 stop_reason_for 最先判断的条件。',why:'有调用即返回 None。只有没有调用时，截断标记才决定停止原因。'}],
 task:'只剩一轮。给出一条标着 end_turn 又带两个请求的回复。怎样凭历史和调用次数反驳「见到 end_turn 就停」？',
 check:'首轮回填后共有三条消息，两份结果同处最后一条。两次操作都执行，结果均保留，随后返回 max_turns。只看标记会漏掉两次操作。',
 next:'如果 B 比 A 先完成，哪份结果应该排在前面？下一章让两个只读工具一起工作。'}
}
