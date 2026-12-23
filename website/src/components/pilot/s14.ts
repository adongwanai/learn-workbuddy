import type {Chapter,Frame,Range,Trial} from './model'

const fmt=(n:number)=>n.toLocaleString('en-US')
const stages=['截断','去重','修剪','摘要']
function trial(id:string,n:number,mode:'短摘要'|'摘要抛错'|'空白摘要'|'等长摘要'):Trial{
 const full=id==='O', count=full?12:5
 const frames:Frame[]=[],layers=stages.map(()=> '未尝试')
 let size=n, left=count
 function add(at:string,title:string,text:string,refs:Range[],focus:0|1|2|3=1,stop=false,delivery='待判断',failed=false){
   const decision=at==='soft'?(size<80000?'return':'compress'):
     at.startsWith('layer')?layers[Number(at.slice(-1))]:
     at==='summary'?mode:at==='result'?(failed?'reject':'return'):undefined
   frames.push({at,title,text,refs,focus,decision,stop,failed,values:[count+' 条 · 未改',left+' 条 · '+fmt(size),'同一状态对象',delivery],size,layers:[...layers]})
 }
 add('copy','留住原消息，另做一份工作副本','先深复制消息，再核对工具调用与结果能否配对。只有工作副本进入四层，持久状态沿另一条路径保留。',[[1419,1423],[1059,1069]],0)
 const input=full?'12 条消息，同一路径读了两次，调用 ID 分别为 a、b。':'5 条纯文本。第 1 条有 '+fmt(4*(n-20))+' 个 x，后 4 条各 1 个字符。'
 const name=full?'四层连续压缩':fmt(n)+' · '+mode
 if(n<80000){
   add('soft','低于软阈值，直接返回','按条估算得到 '+fmt(n)+'。没有进入四层，也没有调用摘要器。调用者拿到的是独立副本。',[[1425,1432],[1005,1025]],3,false,'返回 5 条')
   return {id,name,input,frames}
 }
 add('soft','达到软阈值，开始压缩','当前估值为 '+fmt(n)+'。提前返回要求严格小于 80,000。即使已到 120,000，也会先尝试缩小视图。',[[1425,1438],[1005,1025]],1,true)
 const totals=full?[86208,81151,81024]:[n,n,n]
 const notes=full?[
   '工具结果 a 被截断，层内报告节省 1,000。连同新增的说明重新估算，整个视图只减少 989。',
   '两次读取指向同一路径。按路径识别重复，按调用 ID 取走 a 的请求和结果，留下较新的 b。',
   '中间三条离开工作视图，包括 b 这一对。现在只剩 7 条，原消息中仍能查到两次读取。'
 ]:['没有工具结果可截断。','没有同一路径的重复读取。','只有 5 条消息，未达到修剪条件。']
 const refs:Range[][]=[[[1438,1447],[1162,1176]],[[1450,1459],[1194,1228]],[[1462,1471],[1247,1267]]]
 totals.forEach((v,i)=>{
   left=full?[12,10,7][i]:5
   size=v
   layers[i]=full?'已计入':'未节省'
   add('layer'+i,'第 '+(i+1)+' 层 · '+stages[i],notes[i]+(full?'':'这一层已尝试，节省为 0，不计入 applied_layers。')+' 估值仍未低于 80,000。',refs[i])
 })
 add('summarize','给最近四条留出原位',full?'7 条中保留最近 4 条，只概括较早的 3 条。实验中的人工摘要器调用一次。':'只概括最早那条。摘要器看到角色和前 500 个 x，最后四条仍保留原文。',[[1314,1372],[1474,1477]],1,true)
 if(mode==='短摘要'){
   const saved=size-31
   size=31; left=6; layers[3]='已计入'
   add('summary','摘要生效，重新估算','用摘要和确认两条消息替换旧区，加上最近四条，共 6 条。估值减少 '+fmt(saved)+'。条数和文本长度可以往不同方向变化。',[[1382,1393],[1474,1477],[1005,1025]])
 }else{
   layers[3]='未节省'
   const err=mode==='摘要抛错', tie=mode==='等长摘要'
   add('summary',mode+'，保留本层输入',(err?'异常被捕获，摘要器没有产出可用内容。':tie?'候选估值与输入相等，没有节省。':'去掉空白后没有可用内容。')+'第 4 层没有计入。现在还要做一次硬阈值检查。',[err?[1371,1376]:tie?[1389,1391]:[1378,1380],[1474,1477]],1,true)
 }
 if(size>=120000)add('result','达到硬阈值，拒绝交付','抛出 MessageViewLimitExceeded。异常带估值、限制和生效层名，调用者没有拿到消息。原件与持久状态仍保留。',[[1484,1490]],3,false,'抛错 · 无消息',true)
 else add('result','低于硬阈值，可以返回','最终估值为 '+fmt(size)+'。'+(size>=80000?'仍然达到软阈值，四层已试完。':'工作视图已经缩小。')+'返回的结果带有工作消息和同一个持久状态对象。',[[1484,1498]],3,false,'返回 '+left+' 条')
 return {id,name,input,frames}
}
export default {
 key:'s14',title:'Context Compact',group:'上下文管理',subtitle:'上下文压缩 · 摘要失败以后，调用者能拿到什么？',question:'只多放四个字符，为什么上一次能返回消息，这一次却抛出了异常？',mechanism:'四层压缩',path:'s14_context_compact',figure:'context-compact',diagram:'消息视图与持久状态',
 labels:['原始消息','工作视图','持久证据','调用者'],
 boundary:'合成消息、人工摘要器。数量单位来自本章 estimate_tokens 的估算。80,000 和 120,000 是教学代码的阈值。层内节省量与整段重估结果可能不同。',
 trials:[trial('O',87197,'短摘要'),trial('A',79999,'短摘要'),trial('B',80000,'短摘要'),trial('C',80000,'空白摘要'),trial('D',119999,'摘要抛错'),trial('E',120000,'摘要抛错'),trial('F',120000,'短摘要'),trial('J',80000,'等长摘要')],
 questions:[
 {prompt:'摘要器抛错，四层结束时估值为 119,999。调用者拿到什么？',options:['异常，完全没有消息','工作副本和持久状态','直接返回输入列表'],correct:1,hint:'把第 1425 行和第 1484 行的比较符号写在一起。',why:'摘要异常被捕获，估值低于 120,000，返回工作副本。'},
 {prompt:'初始值改成 120,000。人工摘要成功把估值降到 31，这次会怎样？',options:['返回压缩后的视图','超过软限就拒绝','删除持久证据'],correct:0,hint:'硬阈值取哪一次估值？',why:'先做压缩，再判断最新估值。原始消息和持久证据仍可核对。'}],
 task:'设计一对只差 4 个字符的输入，证明摘要失败与最终交付是两次判断。写出对返回值、原消息和状态对象的断言。',
 check:'固定后四条与抛错摘要器。首条分别放 4 × (119999 − 20)、4 × (120000 − 20) 个 x。前者应拿到副本，后者应捕获 MessageViewLimitExceeded。两次都比对原消息和持久状态。',
 next:'可选实践 · 设计一个状态面板，分别显示已尝试层、已节省层和重估值。用等长摘要验证第 4 层不会误记成功。'
} satisfies Chapter
