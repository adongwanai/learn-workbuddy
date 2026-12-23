import type {Chapter,Frame} from './model'

type Spot=[number,number,number,number,string]
const session:Record<string,Spot>={
 create:[210,100,448,160,'创建的是一条逻辑记录。右侧长期记忆有自己的生命周期。'],
 ready:[193,320,465,170,'下方运行时包含监听、线程、锁、客户端和中断信号。客户端到发消息时才会创建。'],
 turn:[230,563,315,102,'在线程里运行一轮，成功后从 running 回到 idle。'],
 pop:[680,350,181,120,'沿关闭路径释放资源。活动表的移除先于运行时关闭。'],
 closed:[744,555,154,86,'closed 仍保留可恢复的记录。图中没有画全 idle 直接请求关闭的支路。'],
 check:[210,100,448,160,'先查当前管理器的活动表。恢复所用的存储由这个管理器持有。'],
 load:[210,100,448,160,'查找的是原 ID。新库里如果没有它，后面的资源分配不会发生。'],
 generation:[309,258,486,65,'保留同一个 ID，将代次增加一。旧进程、线程和监听器都不能从记录里取出来。'],
 bind:[198,316,467,177,'本步尝试获得新资源，能否监听要看实际分支。'],
 register:[228,550,138,88,'启动返回后才登记。即使状态为 idle，也要单独检查监听能力。'],
 again:[213,102,445,156,'重复恢复被管理器提前拦住，不会重新加载这份记录。']
}
const compact:Record<string,Spot>={
 copy:[482,132,387,303,'持久状态单独保留，工作副本走左边的四层。'],
 soft:[194,75,521,53,'低于软限就提前返回。图把四层画在一起，不代表每次都会走到最后。'],
 layer0:[44,155,342,72,'先看单个工具输出的长度。'],
 layer1:[44,237,342,72,'用路径识别旧读取，用调用编号定位对应结果。'],
 layer2:[44,319,342,72,'从中间移除消息，同时保全工具协议。'],
 summarize:[44,401,342,72,'只让旧区参与摘要。原消息和持久状态在压缩路径之外。'],
 summary:[44,401,342,72,'候选更短才会替换本层输入。'],
 result:[46,500,342,78,'这里只核对压缩是否交付。原图右边的来源核验需要另行调用，默认循环没有自动取得核验结果。']
}
const loop:Spot=[378,88,344,112,'s01 · 看回复中的内容块，判断还需不需要处理工具。']
const overview:Record<number,Spot>={
 27:loop,29:loop,
 49:[56,374,140,42,'s02 · 工具分发。先辨认这一轮实际调用的工具。'],
 69:[406,374,140,42,'s09 · 转录。要把选择和同一个查询的召回结果对在一起。'],
 72:[554,374,140,42,'s10 · 工作区日志。项目不同，读取的文件也不同。'],
 78:[554,422,140,42,'s12 · 本地文件模拟远端存储。重试检查的是两条事实的身份。'],
 92:[904,374,140,42,'s14 · 压缩改变工作消息，单独保留已选依据。'],
 95:[756,422,140,42,'s21 · 工具统计记录分发返回。要另查处理器实际进入的次数。'],
 115:[130,612,140,42,'s07 · 对照会话恢复。这里重建读取对象，没有重启进程。'],
 126:[406,570,140,42,'s15 · 两条都相关时，还要看最低分、冲突键和预算。'],
 135:[554,612,140,42,'s20 · 这里只核对两份文件的摘要，未运行桌面交付流程。'],
 146:[756,570,140,42,'s04 · 每次执行都要检查当前权限。'],
 152:[756,612,140,42,'s23 · 审计与命令分级。命令测试只用临时路径和替身。'],
 155:[904,612,140,42,'s24 · 组合实验的检查只覆盖实际运行过的路径。']
}
export function Original({data:d,f}:{data:Chapter;f:Frame}){
 if(!!d.sheet||d.key==='s01'||d.key==='s03')return <UnitOriginal d={d} f={f}/>
 const sessionMode=d.key==='s07'
 const [x,y,w,h,label]=f.trace?overview[f.trace.figure]:(sessionMode?session:compact)[f.at]
 return <figure className="overlay">
  <svg viewBox={sessionMode||f.trace?'0 0 1100 720':'0 0 900 800'} role="img" aria-label={label}>
   <image href={'/'+d.key+'/'+d.figure+'.svg'} width="100%" height="100%"/>
   <rect x={x} y={y} width={w} height={h} rx="12" fill="none" stroke={f.failed?'#be123c':'#1d4ed8'} strokeWidth="4"/>
  </svg>
  <figcaption>{f.failed?'沿原图查失败位置。':''}{label}</figcaption>
 </figure>
}

function UnitOriginal({d,f}:{d:Chapter;f:Frame}){
 const loop=d.key==='s01'
 const marks:Record<string,number[]>=loop?{
   ask:[500,92,170,64],save:[280,92,170,64],check:[680,70,160,108],
   tool:[500,376,170,64],feedback:[280,376,170,64],finish:[674,285,174,66]
 }:{
   init:[48,112,248,162],search:[356,112,248,162],cache:[664,112,248,162],
   request:[194,340,572,126],gate:[224,397,512,42],handler:[294,472,414,29]
 }
 const phase=f.phase!
 const key=({again:'ask',reply:'save',second:'tool'} as Record<string,string>)[phase]||phase
 const mark=f.flow?f.flow.original:!loop&&f.at.startsWith('E')&&phase!=='init'?null:
   !loop&&f.failed&&phase==='gate'?[48,304,118,198]:marks[key]
 const caption=!mark?'原图未单列这一步，请对照本步源码。':f.failed?'对照原图中的相关位置，具体失败条件见本步源码。':'蓝框标出本步涉及的原图位置。'
 return <figure className="overlay">
   <svg viewBox={d.sheet?'0 0 '+d.sheet.join(' '):loop?'0 0 900 560':'0 0 960 540'} role="img" aria-label={f.title}>
    <image href={'/'+d.key+'/'+d.figure+'.svg'} width="100%" height="100%"/>
    {mark&&<rect x={mark[0]-4} y={mark[1]-4} width={mark[2]+8} height={mark[3]+8} rx="12" fill="none" stroke={f.failed?'#be123c':'#1d4ed8'} strokeWidth="4"/>}
   </svg>
   <figcaption>{f.at} · {caption}</figcaption>
 </figure>
}
