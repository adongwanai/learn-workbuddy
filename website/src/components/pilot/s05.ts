import type {Chapter,Flow,Frame} from './model'
import {timeline,type Snapshot} from './timeline'

const send:Snapshot=['send',1,['等回信','agent/message','接收问题','尚无回信']]
const ping:Snapshot=['ping',1,['等探活','ping','启动中','最多等 5 秒']]
function layout(f:Frame):Flow{
 const [ui,out,main,reply]=f.values,phase=f.phase!
 const area:Record<string,Flow['original']>={ui:[500,70,260,160],main:[40,70,260,160],bridge:[340,250,120,55],ipc:[340,120,120,60]}
 const where=['ping','send'].includes(phase)?'bridge':['display','close'].includes(phase)?'ui':
   ['reply','pong','timeout','lost'].includes(phase)?'ipc':'main'
 const halted=['D02','D03','D04','E02','E03','E04'].includes(f.at)||f.at.startsWith('F')
 return {original:area[where],
   nodes:[['main',103,50,'Main · 子进程',main],['bridge',328,50,'去程队列',out],
     ['ui',553,50,'Renderer',ui],['back',328,178,'回程队列',reply]],
   edges:[['bridge','M480 50H403',''],['main','M255 50H178',''],
     ...(!halted?([['back','M103 78V178H253',''],['ui','M401 178H553V80','']] as Flow['edges']):[])]}
}
function trace(f:Frame){
 const flow=layout(f)
 const active=['ping','send','close'].includes(f.phase!)?'bridge':f.phase==='display'?'ui':
   ['reply','pong','timeout','lost'].includes(f.phase!)?'back':'main'
 for(const node of flow.nodes)if(node[0]===active)node[0]=f.phase!
 for(const edge of flow.edges){
   const arrivals=['A05','B02','C02','D02']
   const moves=['ping','send','close','reply','pong','display'].includes(f.phase!)||arrivals.includes(f.at)
   edge[0]=edge[0]===active&&moves?f.phase!:'idle'
 }
 return flow
}
export default function makeChapter(rows:unknown[][]):Chapter{
 return {key:'s05',title:'桌面进程与消息传递',group:'桌面运行时',subtitle:'点下发送以后，界面要等谁回信？跟着一个请求走过两条队列。',
 question:'探活时能收到 main alive，为什么下一条消息仍有可能一直等下去？',mechanism:'进程分工与阻塞等待',
 path:'s05_electron_shell',figure:'electron-arch',sheet:[800,500],diagram:'桌面架构中的主进程、渲染器、桥与服务',
 extra:[['process-architecture','扩展架构中的进程、连接器与审计']],
 labels:['界面','去程','Main','回程'],
 boundary:'上图推演 Python 教学例，箭头表示传递方向。去程和回程显示本步传过的消息或等待条件，不表示队列里还剩多少条。桥在父进程里，Agent 在 Main 子进程里。下方两幅原图还画了独立服务等扩展。网页不启动桌面应用，不运行命令。',
 trials:timeline(rows,{
   A:['直接收到文字','启动后问「检查配图说明」',[
     ['start',2,['启动','已建队列','启动中','已建队列']],ping,
     ['pong',3,['可输入','已取走','收到探活','main alive']],send,
     ['answer',2,['等回信','已取走','拼接文字','尚无回信']],
     ['reply',3,['等回信','已取走','发出结果','收到了。']],
     ['display',0,['可输入','已取走','等待请求','已取走']]]],
   B:['模型要求调用工具','用替身读取说明，再把结果交还模型',[
     send,['stop',2,['等回信','已取走','tool_use','尚无回信']],
     ['tool',2,['等回信','已取走','读取 1 次','尚无回信']],
     ['fill',2,['等回信','已取走','回填 call_1','尚无回信']],
     ['answer',2,['等回信','已取走','第二轮结束','尚无回信']],
     ['reply',3,['可输入','已取走','发出结果','已读说明。']]]],
   C:['同一工具块，不同停止标记','只把 B 第一轮的停止标记改成 end_turn',[
     send,['stop',2,['等回信','已取走','end_turn','尚无回信']],
     ['skip',2,['等回信','已取走','读取 0 次','尚无回信']],
     ['reply',3,['等回信','已取走','发出结果','空字符串']],
     ['display',0,['可输入','已取走','等待请求','已取走']]]],
   D:['等待时处理出错','工具参数缺少 command',[
     send,['error',2,['等回信','已取走','KeyError','尚无回信'],true],
     ['lost',3,['等回信','已取走','异常退出','没有消息'],true],
     ['display',0,['仍在等待','已取走','异常退出','没有消息'],true]]],
   E:['启动时没有应答','启动时未提供模型名，前两步可能交错',[
     ping,['error',2,['等探活','ping','提前退出','没有消息'],true],
     ['timeout',3,['探活超时','未取走','已退出','5 秒已到'],true],
     ['cleanup',2,['清理','None','回收进程','没有消息'],true]]],
   F:['结束会话','输入 q。两次发送与退出可能交错，末步另试超时条件',[
     ['close',1,['结束输入','第一个 None','等待请求','无需回信']],
     ['exit',2,['退出中','已取走','退出循环','无需回信']],
     ['join',2,['等待回收','第二个 None','最多等 5 秒','无需回信']],
     ['force',2,['另试超时','第二个 None','终止替身','无需回信']]]]
 },trace),
 questions:[
   {prompt:'回程队列里有一条结果，data 是空字符串。桥还会卡在本次取消息的地方吗？',options:['会，必须等到非空文字','不会，已经取到一条消息'],correct:1,hint:'队列为空和消息里的文字为空有什么差别？',why:'get 等待的是一条消息。即使文字为空，程序也能返回输入处。'},
   {prompt:'探活成功后 Main 意外退出。发消息的入口会在五秒后自动恢复吗？',options:['不会，普通消息没有这个期限','会，所有请求共用超时'],correct:0,hint:'在桥里对照两个 get。',why:'ping 指定五秒，send_message 没有指定期限。界面不能靠上一条成功回应判断下一条也会回来。'}],
 task:'在队列替身里提前放一条旧 result。先猜 ping 会读到什么，再设计断言判断回信是否配错了请求。',
 check:'把旧 result 和新 pong 的 data 写成不同的值。当前桥直接取队首的 data，未匹配类型与请求编号。改进时让错误回复无法被当成本次探活成功。',
 next:'当执行任务的部分独立成服务，呼叫它的程序又该怎样找到它、等它就绪？'}
}
