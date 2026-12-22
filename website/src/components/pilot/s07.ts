import type {Chapter,Frame,Trial} from './model'

const start:Frame[]=[
  {at:'create',title:'先给会话一个名字',text:'管理器分配 sess_0001，把目录、模式和第一代写进内存库。此时还没有可用的监听器。',refs:[[674,696],[660,663]],values:['sess_0001 · 0 条','第 1 代 · creating','空','尚未启动'],focus:1},
  {at:'ready',title:'监听就绪，才登记到活动表',text:'端口 0 表示请系统选端口。实验用固定返回 31001 的监听替身，把这个监听对象叫作甲。',refs:[[770,777],[376,401]],values:['sess_0001 · 0 条','第 1 代 · idle','管理器 1 · 有','甲 · 31001'],focus:3},
  {at:'turn',title:'问一轮，留下两条消息',text:'输入 hello 后，状态经过 running。离线客户端答复 offline answer，两条消息一起保存，随后回到 idle。',refs:[[426,432],[441,448],[631,645]],values:['sess_0001 · 2 条','第 1 代 · idle','管理器 1 · 有','甲 · 31001'],focus:0},
  {at:'pop',title:'活动表先移除这个会话',text:'close_session 先取出运行时，再调用它的 close。程序发出取消请求，接着关闭监听并等待线程退出。',refs:[[717,723],[563,574]],values:['sess_0001 · 2 条','第 1 代 · closing','管理器 1 · 空','甲 · 回收中'],focus:2},
  {at:'closed',title:'线程已经退出，记录还在',text:'这次实验核对过旧线程已经结束。一般情况下 join 最多等两秒，不能仅凭引用清空推断线程已退出。换一个管理器，能读回什么？',refs:[[570,581],[660,663]],values:['sess_0001 · 2 条','第 1 代 · closed','管理器 1 · 空','甲 · 已释放'],focus:3,stop:true},
]
const check:Frame={at:'check',decision:'shared',title:'先看这位管理器的活动表',text:'新管理器接手原来的内存库。初始化会列出已有记录，恢复时先看自己的活动表。这里还没有调用 load。',refs:[[706,708],[660,663]],values:['sess_0001 · 2 条','第 1 代 · closed','管理器 2 · 空','等待分配'],focus:2}
const resume:Frame[]=[...start,check,
  {at:'load',title:'查库一次，重新检查目录和选项',text:'按原 ID 读出副本。消息和标题可以复用，目录是否可用要重新判断。验证失败时还没有增加代次。',refs:[[708,709],[217,226],[780,788]],values:['sess_0001 · 2 条','第 1 代 · closed','管理器 2 · 空','等待分配'],focus:0},
  {at:'generation',title:'第二代先写入存储',text:'状态变为 creating，代次加一，旧错误清空。保存之后才尝试启动。即使稍后监听失败，代次也已经改变。',refs:[[710,714],[770,774]],values:['sess_0001 · 2 条','第 2 代 · creating','管理器 2 · 空','准备新对象'],focus:1,stop:true}]
const success:Frame={at:'bind',decision:'bound',title:'同一个端口号，另一个监听对象',text:'第二次分配又得到 31001。实验直接比对了对象身份，监听器乙、线程、锁和取消信号都是新的。',refs:[[378,400],[330,338]],values:['sess_0001 · 2 条','第 2 代 · idle','登记前','乙 · 31001'],focus:3}
const done:Frame={at:'register',title:'恢复返回时，还没有新客户端',text:'管理器登记第二代，返回 sess_0001。这次恢复查库 1 次、保存 2 次、尝试分配 1 次、创建客户端 0 次。再发一轮消息才会创建客户端。',refs:[[777,777],[714,715],[441,445]],values:['sess_0001 · 2 条','第 2 代 · idle','管理器 2 · 有','乙 · 31001'],focus:2}
const normal=[...resume,success,done]
const trials:Trial[]=[
  {id:'A',name:'共享原库',input:'关闭第一代后，用新管理器接手同一个内存库。',frames:normal},
  {id:'B',name:'再次恢复',input:'第二代仍在活动表，再向同一管理器请求恢复。',frames:[...normal,{...done,at:'again',title:'活动表命中，直接拒绝',text:'抛出 SessionAlreadyRunningError。第二次请求的查库、保存、分配、客户端增量都是 0。原有第二代照常可用。',refs:[[706,707]],failed:true}]},
  {id:'C',name:'改用空库',input:'只替换新管理器拿到的存储，旧库保持不动。',frames:[...start,{...check,decision:'empty',text:'新库没有记录。新管理器的活动表也为空，恢复请求仍带着 sess_0001。',values:['旧库 · 2 条','新库 · 空','管理器 2 · 空','等待分配']},{at:'load',title:'新库找不到这个 ID',text:'一次 load 抛出 SessionNotFoundError。没有保存，没有进入启动步骤。旧库仍有那两条消息。',refs:[[708,708],[217,226]],values:['旧库 · 2 条','新库 · 未找到','管理器 2 · 空','未分配'],focus:1,failed:true}]},
  {id:'D1',name:'禁止监听',input:'第二次分配抛出 PermissionError。',frames:[...resume,{at:'bind',decision:'no-listener',title:'允许无监听运行',text:'捕获 PermissionError 后发布 idle，返回管理器完成登记。没有监听、端口和服务线程，仍可直接调用运行时。',refs:[[377,390],[770,777]],values:['sess_0001 · 2 条','第 2 代 · idle','管理器 2 · 有','无监听'],focus:3}]},
  {id:'D2',name:'普通启动错误',input:'第二次分配抛出普通 OSError。',frames:[...resume,{at:'bind',decision:'failed',title:'回收半成品并向外报错',text:'写入错误原因和 error，向上抛出 OSError。管理器没有登记这一代，记录里仍是第 2 代。',refs:[[403,413],[770,777]],values:['sess_0001 · 2 条','第 2 代 · error','管理器 2 · 空','未启动'],focus:3,failed:true}]},
]
export default {
 key:'s07',title:'Session Management',group:'桌面运行时',subtitle:'会话管理 · 关闭窗口后，谁记得上一轮对话？',question:'恢复以后，端口号仍是 31001。你能据此判断旧线程还活着吗？',mechanism:'会话恢复',path:'s07_session_management',figure:'session-lifecycle',diagram:'会话生命周期',
 labels:['身份与消息','存储中的状态','活动表','监听与线程'],trials,
 boundary:'实验使用进程内存储、固定端口的监听替身和离线客户端。甲、乙标记对象身份。进程重启、真实端口分配和权限撤销另需验证。',
 questions:[
 {prompt:'同一个管理器再恢复一次活跃的会话，会多查几次库？',options:['0 次','1 次','2 次'],correct:0,hint:'先找 _runtimes 的判断位置。',why:'第 706 行先查活动表，命中就抛错，到不了第 708 行。'},
 {prompt:'改由另一个管理器接手同一内存库，原管理器仍活跃。哪个结论成立？',options:['一定会被原管理器拦住','可能又启动一代','消息一定被覆盖'],correct:1,hint:'看第 662 行的字典属于谁。',why:'两个管理器有各自的活动表。实验 E 观察到两代，不能据此推断一定发生覆盖。'}],
 task:'给恢复逻辑写一条反例测试。让两次分配返回同一端口号，列出足以识别旧资源复用的断言。',
 check:'先留住旧对象引用。断言 ID 和消息相等、代次加一，监听对象与线程身份均改变。再故意复用旧监听器，确认断言会失败。',
 next:'可选实践 · 把权限撤销放在关闭和恢复之间。设计一次重新授权检查，说明为什么历史记录不能直接赋予执行权。'
} satisfies Chapter
