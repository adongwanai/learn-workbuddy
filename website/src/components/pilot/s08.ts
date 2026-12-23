import type {Chapter,Flow} from './model'
import {recorded} from './timeline'

const areas:Record<string,NonNullable<Flow['original']>>={
 G24:[68,218,104,104],G35:[275,95,475,82],G55:[275,208,475,82],
 G70:[275,321,475,82],G79:[275,430,475,50]}
export default function makeChapter(rows:unknown[][]):Chapter{
 return {key:'s08',title:'模型路由与费用',group:'桌面运行时',subtitle:'恢复会话后，助手要接着查文件。三个入口拿到了同样的文件名，费用却各不相同。',
 question:'哪一次只改了字母大小写？哪一次还没有走到计费？',mechanism:'选档、计费与筛选',
 path:'s08_model_routing',figure:'model-routing',sheet:[800,500],diagram:'入口选择模型档位和对应的计费规则',
 labels:['入口与条件','模型档','费用（美元）','回复'],
 boundary:'每次从零开始，费用取自教材的固定用量和单价。回复来自本机替身，网页不会请求模型或产生账单。',
 trials:recorded(rows,{
   A:['大写 CLI','用 CLI 入口发起 explore 任务，检查两份 README'],
   B:['小写 cli','只把 CLI 改成 cli，保持任务与用量'],
   C:['换成 Explore','仍查同一组文件，这次用 Explore 入口'],
   D:['走错入口','在通用调用中指定 memorySelector'],
   E:['专用选择器','给出 root、loop 和 ui，最多选两项，不带工具'],
   F:['附带工具','保留 E 的请求，另外传入工具'],
   G:['过滤重复项','模型依次返回 ui、x、ui、root、loop，仍限选二']
 },{send:['发起请求'],gate:['检查入口与工具'],route:['匹配模型档'],prompt:['构造选择问题'],
 charge:['登记费用（美元）'],reply:['模型返回'],first:['先收下第一项'],filter:['跳过未知与重复'],finish:['达到上限']},areas),
 questions:[
 {prompt:'B 拿到与 A 一样的文件名，费用为什么降低？',options:['小写名称落到默认档','少读了一份文件'],correct:0,hint:'先比较第 3 步。',why:'路由表精确匹配名称。cli 没有命中 CLI，按默认档的价格登记。'},
 {prompt:'有一笔费用就一定收到模型回复了吗？',options:['一定，费用在最后登记','不一定，调用前已经登记'],correct:1,hint:'对照 A 的最后两步。',why:'先按用量登记，再调用模型。模型随后仍可能抛出异常。'}],
 task:'把 G 中第二个 ui 换成 loop。先写下最后保留的两项，再核对筛选顺序。',
 check:'保留 ui、loop。x 不在候选中，跳过后遇到合法的 loop，此时已经满两项，后面的 root 进不来。',
 next:'费用告诉你路由走过哪一档。若程序停在写入最后一条记录的中途，怎么重建刚才的对话？'}
}
