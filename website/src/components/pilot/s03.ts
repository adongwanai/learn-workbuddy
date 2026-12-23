import type {Chapter,Four} from './model'
import {trials,type Script} from './unit'

function discovery(id:string):Script{
 const found=id==='A'||id==='F', miss=id==='C', wrong=id==='D', plain=id==='E', missing=id==='F'
 const name=({A:'按名字找到再调用',B:'跳过搜索',C:'搜索未命中',D:'名单写成字符串',E:'直接发工具名',F:'漏掉 prompt'} as Record<string,string>)[id]
 const search=wrong?'tool_names 是字符串':miss?'queries=["calendar"]':'tool_names=["image_gen"]'
 const input=plain?'image_gen(prompt)':wrong?search:(id==='B'?'未搜索':search)+' → DeferExecuteTool'+(missing?'({})':'')
 const state=(path:string,loaded=false,entered=false):Four=>['8 项',path,loaded?'image_gen':'空',entered?'1 次':'0 次']
 const steps:Script[3]=[['init',0,state('登记'),'目录只先给出简短介绍。函数已经注册，会话还没取过它的参数表。']]
 if(found||miss||wrong){
   steps.push(['search',1,state(wrong?'类型错误':miss?'关键词查找':'精确查找'),wrong?'字符串外面缺少一对方括号。程序在搜索之前就返回了。':'搜索只取说明，不会进入画图函数。',wrong])
   if(!wrong)steps.push(['cache',2,state('搜索结果',found),miss?'没有工具匹配 calendar。仅仅做过搜索还不够。':'模型下一轮可以看到参数表。画图次数仍是零。',miss])
 }else if(plain)steps.push(['direct',1,state('直接查函数'),'原图没有画这条路。这里提交的是工具名本身，循环直接取出函数。'])
 else steps.push(['request',1,state('延迟执行'),'与案例 A 使用同一组参数，唯一区别是没有先取说明。'])
 if(!wrong&&!plain)steps.push(['gate',2,state('延迟执行',found),found?'已经取过说明。接下来还要检查实参能否交给函数。':'找得到函数，但已加载名单里没有它。程序在这里拒绝。',!found])
 const entered=plain||id==='A'
 if(entered||missing)steps.push(['handler',3,state(missing?'缺少 prompt':'模拟函数',found,entered),
   missing?'说明还在，参数却不全。函数体一次也没进。':'只得到模拟文件名 readme_comparison.png，磁盘上没有图片。',missing])
 steps.push(['done',1,state('assistant',found,entered), '这里用 assistant 存结果。模拟模型照着预排回复走，不能据此判断它读懂了结果。'])
 return [id,name,input,steps]
}

export default function makeChapter(rows:unknown[][]):Chapter{
 return {key:'s03',title:'工具的延迟加载',group:'基础机制',subtitle:'两份说明已经读完了。给对读笔记配张头图，还要提前带上画图的每一个参数吗？',
 question:'工具目录里有 image_gen，程序也找得到画图函数。为什么同一个请求有时会被拒绝？',
 mechanism:'工具发现与调用',path:'s03_deferred_loading',figure:'deferred-loading',diagram:'从目录到画图函数',
 labels:['延迟工具目录','本步走向','已加载说明','进入画图函数'],
 boundary:'A 到 F 各从新会话开始。浏览器只在点击核对时运行原章检索、分发和模拟函数，不连接模型，不生成图片。',
 trials:trials(rows,Array.from('ABCDEF',discovery)),
 questions:[
 {prompt:'一次搜索命中了其他工具。现在经 DeferExecuteTool 请求 image_gen，参数齐全。会怎样？',options:['直接进入画图函数','拒绝，缺的是对应说明','自动再搜一次'],correct:1,hint:'名单是按会话中的工具名查的。',why:'程序检查的是 image_gen 这个名字。只搜过别的工具，名单里仍然没有它。'},
 {prompt:'空名单下直接向模拟循环发 image_gen 和合法参数。画图函数会进入几次？',options:['一次','零次','先搜索，再进入两次'],correct:0,hint:'沿着原章 agent_loop 最后的 else 读。',why:'直接分支取出函数就调用。延迟入口的检查没有覆盖这条路径，真实权限仍须另行验证。'}],
 task:'有人改动了检索，没命中也会悄悄加载工具。设计一个能抓到它的反例。在哪一步断言？再交换同轮中搜索与执行的顺序试试。',
 check:'在空会话搜索 calendar，立即断言名单仍空，再经延迟入口调用 image_gen，断言被拒且进入零次。换成能命中的搜索，先搜索会进入一次，反过来则先拒绝，随后搜索不会补做请求。',
 next:'如果头图需要覆盖已有文件，加载了说明就等于获准写入吗？下一章继续看权限检查。'}
}
