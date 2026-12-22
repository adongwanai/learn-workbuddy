// One fixed teaching example. Values describe observations or scheduling choices,
// never a request to execute an upstream function.
export const scenarios = [
  ['reverse', '双读 · B 先完成', 'read_file', {path:'s01_agent_loop/README.md'}],
  ['normal', '双读 · A 先完成', 'read_file', {path:'s01_agent_loop/README.md'}],
  ['missing-read', '读取 · 缺路径', 'read_file', {}],
  ['missing-write', '写入 · 缺路径', 'write_file', {content:'hello'}],
  ['unknown', '未登记的工具', 'read_notes', {}],
  ['handler', '读取 · 文件不存在', 'read_file', {path:'missing.md'}],
] as const;
export type Case = typeof scenarios[number][0];
export type Id = 'A' | 'B';
export type Phase = 'input' | 'call' | 'ready' | 'waiting' | 'lookup' | 'checked' |
  'reading' | 'ok' | 'invalid_arguments' | 'unknown_tool' | 'execution_error';
export const errors = new Set<Phase>(['invalid_arguments','unknown_tool','execution_error']);
const done = (s:Phase) => s==='ok' || errors.has(s);
export const titles: Record<Phase,string> = {
  input:'待接收', call:'已编号', ready:'可调度', waiting:'等 A 返回', lookup:'已找到',
  checked:'参数通过', reading:'读取中', ok:'成功', invalid_arguments:'缺少 path',
  unknown_tool:'未注册', execution_error:'文件不存在',
};
export type Frame = {
  label:string; note:string; line:number; a:Phase; b:Phase; stop:boolean;
  stage: 'input'|'call'|'batch'|'dispatch'|'collect'|'message';
};
export function example(key:Case){
  const [,name,tool,params] = scenarios.find(row=>row[0]===key)!;
  const parallel=tool==='read_file';
  const unknown=key==='unknown', missing=key==='missing-read';
  const aFirst=key==='normal' || !parallel;
  const bEnd=unknown?'unknown_tool':key==='handler'?'execution_error':
      key==='missing-write'||missing?'invalid_arguments':'ok';
  const frames:Frame[]=[];
  function add(label:string,note:string,line:number,a:Phase,b:Phase,stage:Frame['stage']='dispatch',stop=false){
    frames.push({label,note,line,a,b,stage,stop});
  }
  add('一轮响应，两项请求', '先看 A、B 的工具名和参数。它们能同时开始吗？哪一项会真正打开文件？',547,'input','input','input');
  add('给请求保留原编号', '响应先整理成两个 ToolCall，再把原内容追加到 assistant。现在决定怎样安排这一批。',552,'call','call','call',true);
  add(parallel?'两项都允许并发':'整批按顺序分发',parallel?
    '两个 read_file 都登记为并发安全。线程池上限为 2，此刻还没检查 path。':
    (unknown?'登记表里找不到 read_notes。':'write_file 没有并发安全标记。')+'先分发 A，等它返回才轮到 B。',
    parallel?242:240,'ready',parallel?'ready':'waiting','batch',true);
  add('按名称找规格',parallel?'两次调用各自找到 read_file。下一步才检查输入。':'A 找到了 read_file。B 仍在等待，还没进入单次分发。',211,'lookup',parallel?'lookup':'waiting');
  add(missing?'B 在校验时返回':'检查必填字段', missing?
    'B 缺少 path，立即得到 invalid_arguments。B 进了线程池，读取函数却没有运行。':
    parallel?'两份参数都符合要求。路径是字符串，文件就一定存在吗？':'A 的 path 是字符串。B 尚未开始校验。',
    missing?221:219,'checked',missing?'invalid_arguments':parallel?'checked':'waiting','dispatch',missing);
  add('进入读取函数',missing?'只有 A 打开文件。B 已经带着错误结果等待整批收齐。':parallel?
    'A 和 B 都进入 run_read。图中时间只表示一种可能，线程可以交错执行。':
    'A 开始读仓库介绍。B 的处理函数还没有运行。',226,'reading',missing?'invalid_arguments':parallel?'reading':'waiting');
  if (!missing) {
    add(aFirst?'A 先返回':key==='handler'?'B 打开文件失败':'B 先返回',
      !parallel?'A 已完成。现在才能对 B 做单次分发。':
      aFirst?'仓库介绍已经读完。B 仍在读，消息历史中还没有工具结果。':
      key==='handler'?'B 进入过函数。读取不存在的文件抛出异常，分发器返回 execution_error。':
      'B 已经读到第一章，A 还没有读完。下一条消息里，B 会排在前面吗？',
      key==='handler'?228:229,aFirst?'ok':'reading',aFirst?(parallel?'reading':'waiting'):bEnd,'dispatch',true);
  }
  if (!parallel && !unknown)
    add('现在才查 B 的规格','A 已返回。B 找到了 write_file。它带了 content，能写入吗？',211,'ok','lookup','dispatch',true);
  add(unknown?'B 没有对应的工具':!parallel?'B 缺少写入路径':'两项都有了结果',
    unknown?'在查找处返回 unknown_tool。没有校验参数，也没有执行函数。':
    !parallel?'B 返回 invalid_arguments，写入次数为零。和缺参读相比，改变的是整批调度。':
    missing?'A 正常返回。B 先前的错误仍属于 B，两项合计只调用了一次函数。':
    '两项各自有了结果。先后完成与交付次序要分开看。',
    unknown?213:!parallel?221:229,'ok',bEnd,'dispatch',!parallel);
  add('按输入顺序收齐',parallel?'pool.map 先交 A 再交 B。循环收到两个结果，计数加 2，模型还没收到新消息。':
     '顺序分发也保留 A、B。工具计数增加 2，其中一次没有进入处理函数。',569,'ok',bEnd,'collect',true);
  add('把两项交回模型',bEnd==='ok'?'一条 user 消息含两个 tool_result。A 仍是仓库介绍，B 仍是第一章。':
    'A、B 的原 ID 都保留。只有 B 带 is_error。若下一轮没有新请求，循环不会自动重试。',576,'ok',bEnd,'message',true);
  return {key, name,tool,params,parallel, frames};
}
export type Demo=ReturnType<typeof example>;
export function item(d:Demo,frame:Frame,id:Id){
  const a=id==='A', state=a?frame.a:frame.b;
  const error=errors.has(state);
  const count=state==='reading'||state==='ok'||state==='execution_error'?1:0;
  const name=a?'read_file':d.tool;
  const args=a?{path:'README.md'}:d.params;
  const path='path' in args?String(args.path):'content' in args?'content = "hello"':'{}';
  const result=state==='ok'?(a?'仓库介绍':'第一章'):error?state:'';
  const content=state==='invalid_arguments'?'Error [invalid_arguments]: missing required argument(s): path':
    state==='unknown_tool'?'Error [unknown_tool]: tool is not registered: read_notes':
    state==='execution_error'?'Error [execution_error]: …missing.md…':
    a?'# 🔥 从0手搓桌面AI助手 · 24节课复刻WorkBuddy架构…':'# s01: Agent Loop — 一个循环就够了…';
  const block=frame.stage==='message'?{type:'tool_result',tool_use_id:id,content,...(error?{is_error:true}:{})}:null;
  return {id,state,name,args,path,result,count,block,complete:done(state),error};
}
export function focusLine(frame:Frame,id:Id){
  if(frame.stage!=='dispatch')return frame.line;
  const state=id==='A'?frame.a:frame.b;
  return ({waiting:240,lookup:211,checked:219,reading:226,ok:229,invalid_arguments:221,
    unknown_tool:213,execution_error:228} as Partial<Record<Phase,number>>)[state]??frame.line;
}
export const BEAT=2500, MOVE=400, ENTER=300;
export type Position={at:number, target:number, ms:number, auto:boolean, dwell:number};
export const start=(at=0):Position=>({at,target:at,ms:0,auto:false,dwell:0});
export function advance(pos:Position, frames:Frame[], dt:number, continuous:boolean):Position{
  const last=frames.length-1;
  if (pos.at===pos.target){
    if (!pos.auto || pos.at===last) return start(pos.at);
    if (pos.dwell>dt) return {...pos,dwell:pos.dwell-dt};
    dt-=pos.dwell;
    pos={...pos,target:pos.at+1,ms:0,dwell:0};
  }
  const ms=pos.ms+dt;
  if(ms<MOVE) return {...pos,ms};
  const at=pos.target;
  const auto=pos.auto && at<last && (continuous || !frames[at].stop);
  return {...start(at),auto,dwell:auto?Math.max(0,BEAT-ms):0};
}
