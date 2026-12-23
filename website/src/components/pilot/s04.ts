import type {Chapter,Flow,Frame,Four} from './model'
import {timeline,type Snapshot} from './timeline'

function permissions(rule:'ALLOW'|'ASK'|'DENY',reply:string,result:string):Snapshot[]{
 const valid=rule!=='DENY', entered=result!=='blocked', failed=result==='failed'
 const choice=rule==='ASK'?reply:valid?'无需询问':'直接拒绝'
 const state=(audit:number,policy='待判断',approval='未处理',call='尚未执行'):Four=>
   [policy,approval,call,audit+' 条']
 return [
   ['request',3,state(1,rule==='ALLOW'?'读说明':'改标题')],
   ['scope',0,state(1,valid?'区内':'区外')],
   ['policy',0,state(1,rule),'DENY'===rule],
   ['approval',1,state(1,rule,choice),!entered],
   ['permission',3,state(2,rule,choice)],
   ['handler',2,state(2,rule,choice,result),failed||!entered],
   ['audit',3,state(3,rule,choice,result)],
   ['return',2,state(3,rule,choice,result),failed||!entered],
 ]
}
function layout(f:Frame):Flow{
 const [policy,choice,call,audit]=f.values, n=Number(f.at.slice(1))
 const read=f.at[0]==='E', blocked=call==='blocked', ask=policy==='ASK'
 const marks:Flow['original'][]=[[70,337,130,32],[276,104,224,134],
   [read?582:ask?689:796,151,94,38],ask?[628,288,216,76]:read?[530,200,110,200]:[811,192,111,205],
   [70,380,130,32],[454,398,352,90],[70,423,130,32],[866,406,62,74]]
 return {original:marks[n-1],
   nodes:[['request',82,48,'请求 · '+(read?'R':'W'),read?'读说明':'改标题'],
     ['scope',246,48,'实际路径',n===1?'未解析':f.at[0]==='A'?'工作区外':'工作区内'],
     ['policy',410,48,'首条匹配',n<3?'未判断':policy],
     ['approval',574,48,ask?'用户答复':'是否询问',choice],
     ['permission',574,180,'许可记录',n<5?'等待判断':n===5?audit:'已记录'],
     ['handler',410,180,blocked?'跳过处理函数':'处理函数',call],
     ['audit',246,180,'审计记录',audit],
     ['return',82,180,'回填给模型',n===8?(call==='succeeded'?'工具输出':'错误信息'):'未回填']],
   edges:[['scope','M155 48H171',''],['policy','M319 48H335',''],['approval','M483 48H499',''],
    ['permission','M574 76V150',''],['handler','M501 180H485',''],['audit','M337 180H321',''],['return','M173 180H157','']]}
}
export default function makeChapter(rows:unknown[][]):Chapter{
 return {key:'s04',title:'权限检查与钩子',group:'基础机制',subtitle:'头图的说明已经写好。工具能找到文件，谁来决定它能不能覆盖旧标题？',
 question:'两次写入都被拦住。哪一次根本没有问过用户？',mechanism:'规则、审批与执行',
 path:'s04_permission_hooks',figure:'permission-gates',sheet:[960,560],diagram:'权限判定、审批、执行结果与三次审计',
 labels:['规则判断','审批','执行结果','审计记录'],
 boundary:'各案例都从旧标题开始。网页按固定输入推演，不会弹出真实授权窗口，也不会改动你的文件。执行次数和文件变化来自隔离目录中的本机核对。',
 trials:timeline(rows,{
   A:['路径指向区外','写 notes/cover.md，notes 链接到工作区外',permissions('DENY','','blocked')],
   B:['路径留在区内','只改变路径去向，若询问则拒绝',permissions('ASK','rejected','blocked')],
   C:['同意改标题','保持 B 的路径，改为同意',permissions('ASK','approved','succeeded')],
   D:['同意后磁盘满了','保持同意，写入函数抛出错误',permissions('ASK','approved','failed')],
   E:['改成读取','读取区内同一份说明',permissions('ALLOW','','succeeded')],
   F:['中断审批','确认时中断输入',permissions('ASK','cancelled','blocked')]
 },layout),
 questions:[
   {prompt:'记录显示 blocked，审批次数为零。能断定用户拒绝了吗？',options:['能，结果已经说明了','不能，先查命中的规则'],correct:1,hint:'看案例 A 有没有到达询问处。',why:'区外路径先命中拒绝规则。用户没有收到问题，审批状态是 not_required。'},
   {prompt:'用户同意后磁盘写满。处理函数进入几次？最后一条钩子记录什么？',options:['一次，failed','零次，blocked','一次，succeeded'],correct:0,hint:'把准许尝试与写入成功分开。',why:'处理函数已经开始工作。执行器捕获写入错误，结果钩子仍能记录这次失败。'}],
 task:'已经获批，最后却显示 failed。只改 C 的一个条件，让计数器证明写入函数一次也没有进入。你会改哪里？',
 check:'保留区内路径与同意答复，移除已登记的写入函数。获批以后查找函数失败，正文仍是旧标题。再试保留函数只去掉 content，比较参数绑定失败与进入函数后磁盘写满的差别。',
 next:'桌面窗口把请求交出去以后，究竟是谁负责执行？下一章去找回信的进程。'}
}
