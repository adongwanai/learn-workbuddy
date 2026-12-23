import type {Chapter,Flow} from './model'
import {recorded} from './timeline'

const areas:Record<string,NonNullable<Flow['original']>>={
 G14:[30,60,170,55],G29:[500,70,120,45],G23:[250,55,200,70],G35:[430,155,340,50],
 G49:[390,250,20,20],G53:[476,305,20,20],'G49,G56':[291,249,218,202],G62:[328,321,144,58]}
export default function makeChapter(rows:unknown[][]):Chapter{
 return {key:'s06',title:'独立服务与会话分发',group:'桌面运行时',subtitle:'主进程等到了第 3 号回信。先看回信的层次，再确认这次请求改动了哪段对话。',
 question:'请求编号相同，为什么有时拿不到回复正文？',mechanism:'请求、分发与回信',
 path:'s06_sidecar_server',figure:'sidecar-arch',sheet:[800,500],diagram:'主进程、独立服务、会话和环形缓冲区',
 labels:['输入','处理位置','内存状态','可见结果'],
 boundary:'A–D 的请求和回信通过套接字传递。服务另把日志写入环形缓冲区，E、F 单独看它怎样保留最近的字节。按本机离线记录推演，网页不会启动服务。',
 trials:recorded(rows,{
   A:['发到已有会话','agent/send，sess_1000，检查配图说明'],
   B:['会话号写错','只把 sess_1000 改成 sess_9999'],
   C:['方法名写错','回到 A，只把 agent/send 改成 session/send'],
   D:['模型抛错','使用 A 的请求，让模型在回复前抛出异常'],
   E:['保留六个字节','容量为 6，先写 ab，再写「中文」'],
   F:['少留一个字节','只把容量改成 5，观察第一个汉字']
 },{send:['主进程发出'],frame:['接收一帧'],route:['按方法名分发',3],lookup:['按会话号查找',0],
 model:['调用助手',3],save:['写回消息'],reply:['主进程读回信'],alloc:['分配环形空间'],prefix:['先写两个字节',2],
 write:['写入后的槽位'],order:['按顺序读出',3],decode:['解码为文字']},areas),
 questions:[
 {prompt:'B 与 C 哪条请求会查会话表？',options:['只有 B','只有 C','两条都会'],correct:0,hint:'先看方法名是否存在。',why:'B 的方法可用，进入处理函数才发现会话号无效。C 在找方法时已经返回错误。'},
 {prompt:'收到 result.error，可以直接读取 result.response 吗？',options:['可以，编号相同','不行，先检查内层错误'],correct:1,hint:'查看 B 的回信内容。',why:'编号只用来配对。内层结果可能只有错误，硬取 response 会触发键错误。'}],
 task:'从 E 减去一个字节。先预测会丢掉哪个字节，再按 F 的指针顺序读一次。',
 check:'「中」的开头 E4 被覆盖，剩下 B8 AD 各解出一个替换符。「文」的三个字节齐全，仍能读出来。',
 next:'收到两条消息以后关掉服务，下一次还想继续问。哪些数据必须留住？'}
}
