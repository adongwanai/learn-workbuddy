import data from '../../.tmp/data/book.json'
import {directory,available,adjacent} from '../navigation'
export type Key=keyof typeof data
const labels:Record<Key,[string,string,string,string]>={
 s01:['Agent 循环','从一条请求开始','工具结果已经填回去，下一轮一定会开始吗？','只给一轮，核对最后的工具结果有没有留下。'],
 s02:['工具分发','用一个入口管理多种工具','两次读取先后完成，结果是否按这个顺序返回？','调换读取耗时，再让第二次读取缺少路径，找出最早的分歧。'],
 s03:['按需发现工具','从名字找到调用说明','知道画图工具的名字，能直接从延迟入口调用吗？','保留名字和参数，跳过搜索，再换成直接调用。'],
 s04:['权限与钩子','执行前的检查','同样没写进去，哪一次连用户都没问？','给同一写入请求换一条实际路径，核对询问次数和执行记录。'],
 s05:['桌面进程','请求与回信','发出请求时，负责画窗口的进程在哪里等回信？','比较 B 与 C 的停止标记，追踪工具结果有没有回填。'],
 s06:['独立服务','找到会话','方法写错和会话号写错，收到的错误在同一层吗？','对照 B、C 两份回信，用实际字段判断有没有查过会话表。'],
 s08:['模型路由','选择模型档','同一份文件清单为什么出现三种费用？','只改变入口的大小写，再核对一次模型档和费用。'],
 s07:['会话管理','重建运行资源','恢复同一个会话，原来的监听器也会回来吗？','固定会话编号，分别检查保存的记录、运行代次和监听状态。'],
 s14:['上下文压缩','给下一轮腾出空间','摘要失败时，还能从哪里找回旧消息？','让摘要返回空白，对比可交付的消息与原记录。'],
 s09:['会话转录', '重读事件日志', '最后一条 JSON 完整却缺了换行，还能追加吗？', '对照末行完整、缺换行和内容残缺的三份样例。'],
 s10:['工作区记忆', '区分两个项目', '重启后，已经更新的笔记会再写一遍吗？', '在项目甲修订版本约定，再从项目乙读取。'],
 s11:['用户记忆', '区分确认与重放', '同一句偏好再次出现，是否需要写入？', '比较同一个编号和新编号，再对照删除后的重试。'],
 s12:['记忆检索', '查出当时的决定', '只看到一条命中，另一条是排在后面还是已经撤回？', '用本章的本地模拟资料比较 B 与 E。'],
 s13:['工具输出外置', '保存可核查的原文', '第四行只多一个字，为什么模型看不到第三行？', '从 B 的第三行找回理由，再看 D 修改后还能否读回。'],
 s15:['提示组装', '把候选放入有限空间', '记忆都选好了，最后的提示里怎么没有？', '对照 B 和 C，分别减少一格记忆空间与一格提示空间。'],
 s16:['技能系统', '按需读入说明', '先说审查再说提交，先读到哪份说明？', '对照 A、B、C 三次读取，核对匹配结果和实际加载项。'],
 s17:['MCP 连接器', '查询后重查授权', '已经查到参数说明，调用为什么被拒？', '比较 E、F 和 H 的连接状态与缓存。'],
 s18:['专家系统', '换个角度继续问', '退出专家后，前面的问答还在吗？', '沿 D 和 E 比较相同追问发出时的系统提示和消息条数。'],
 s19:['可视化引擎', '把数字画成图', '工具已返回，图表就一定能看见吗？', '用四季数量重算柱高，再比较 A 与 G 的预览结果。'],
 s20:['成果交付', '先交报告还是先交图', '排第一的文件缺失，会自动选择下一项吗？', '对照 A、C 和 H，核实交付条目与预览次数。'],
 s21:['SQLite 持久化', '关掉后再查', '运行时四条消息，为什么只存下三条？', '对照 B 与 D 的工具计数和回信。'],
 s22:['自动化调度', '到点后的下一步', '单次任务失败后还能直接恢复吗？', '给同一份周报设置周期和单次两种安排，用固定时钟比较。'],
 s23:['审计与沙盒', '对照请求和实际动作', '通过审计核验的请求都执行成功了吗？', '查看 A 与 B 的应用判断，再对照 D 的退出状态。'],
 s24:['综合实践','从证据恢复任务','上一次写入的结果未知，可以直接再做一次吗？','用计数替身区分回放、重试与再次审批，逐一核对副作用次数。']
}
const names=['Agent 核心循环','桌面运行时','记忆系统','上下文管理','能力扩展','可视化与交付','持久化与自动化']
const palette=['#2b7fff','#00bc7d','#ad46ff','#fe9a00','#ff2c38','#6366f1','#0ea5e9']
const intros=['从一句话开始，找出请求、工具执行与结果回填的顺序。','跟着一个请求往返于界面、服务和会话。','区分工作区事实、个人偏好和远端记录。','区分长期保留的记录与本轮送给模型的消息。','跟踪技能、连接器与专家的选择。','从执行状态追到读者能拿到的成果。','根据保存的证据，判断哪些操作可以恢复或重试。']
let number=0
export const groups=directory.map((group,i)=>({
 name:names[i],intro:intros[i],color:palette[i],entries:group.map(slug=>{
   const key='s'+String(++number).padStart(2,'0')
   const index=key as Key
   if(available.includes(key)!==Object.hasOwn(data,key))throw Error('incomplete index '+key)
   const facts=data[index] as typeof data[Key]|undefined
   if(facts&&!labels[index])throw Error('missing lesson '+key)
   const [title,subject,question,practice]=labels[index]??[slug.replaceAll('_',' '),'上游阅读','本站待接入，打开固定版本原章。','']
   return {key,title,subject,question,practice,facts,href:adjacent(key)}
 })
}))
export const lessons=groups.flatMap(group=>group.entries)
export const local=lessons.filter(x=>x.facts)
export function source(key:string,line:number){
 if(!available.includes(key))throw Error('unknown chapter')
 if(key==='s02')return '/zh/s02/source/#L'+line
 const item=data[key as Key]
 if(!('entry' in item)||line<1||line>item.loc)throw Error('invalid location '+key)
 return adjacent(key)+'#source/'+key+'/'+item.entry.case+'/1/0/'+line
}

export function studyLink(c:{key:string;href:string},view:'simulate'|'source'|'explore'){
 if(c.key!=='s02')return c.href+'#'+view
 return c.href+({simulate:'#diagram',source:'source/',explore:'#next'})[view]
}
