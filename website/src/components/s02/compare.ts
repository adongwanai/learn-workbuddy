import {example,item,scenarios,type Case,type Frame,type Id,type Position,type Demo} from './trace';
export type Saved={key:Case;pos:Position;focus:Id};
export type Controls=Saved & {demo:Demo;speed:number;running:boolean;playText:string;
  play:()=>void;pause:()=>void;next:()=>void;rate:(x:number)=>void;jump:(index:number)=>void;
  follow:(id:Id)=>void;open:(n:number,button?:HTMLButtonElement)=>void;choose:(k:Case)=>void;
  edit:(k:Case,fresh:boolean)=>void;original?:Saved;restore:()=>void;simulate:(action?:'resume')=>void;learn:()=>void};
export const total=(d:Demo)=>d.frames.length;
export const bInput=(d:Demo)=>({name:d.tool,input:d.params});
export function readInput(raw:string,selected:Case){
  const obj=JSON.parse(raw);
  if(!obj||typeof obj!=='object'||Object.keys(obj).sort().join()!=='input,name'||!obj.input||Array.isArray(obj.input)||typeof obj.input!=='object')return;
  const match=scenarios.find(([, ,tool,args])=>obj.name===tool&&JSON.stringify(obj.input)===JSON.stringify(args));
  return match?.[0]==='reverse'&&selected==='normal'?'normal':match?.[0];
}
export function begin(old:Case,k:Case){
  if(old===k)return 0;
  const x=example(old),y=example(k);
  // Always refresh displayed inputs. Tool choice changes scheduling, a missing
  // key changes validation, and a different observation first affects completion.
  if(x.tool!==y.tool)return 1;
  if(old==='missing-read'||k==='missing-read')return 3;
  if(old==='handler'||k==='handler')return 4;
  return 5;
}
export function event(f:Frame){
  if(f.stage!=='dispatch')return f.stage;
  if(f.a==='lookup')return 'lookup-A';
  if(f.a==='checked')return 'validation-A';
  if(f.a==='ok'&&f.b==='lookup')return 'lookup-B-serial';
  if(f.a==='ok'&&f.b==='waiting')return 'returned-A-serial';
  if(f.a==='ok'&&itemDone(f.b))return 'both-available';
  if(f.a==='ok')return 'finished-A';
  if(f.b==='ok'||f.b==='execution_error')return 'finished-B';
  return 'reading-A';
}
function itemDone(s:string){return ['ok','invalid_arguments','unknown_tool','execution_error'].includes(s)}
export function parallelSummary(a:Demo,b:Demo){
  const message=(d:Demo)=>d.parallel?'并发，上限 2':'串行，先 A 后 B';
  const describe=(d:Demo)=>{const c=item(d,d.frames.at(-1)!,'B');return (c.error?c.state:'成功')+'，进入处理函数 '+c.count+' 次'};
  return [
    ['批次',message(a),message(b)],
    ['B 的结果',describe(a),describe(b)],
    ['回写顺序','A → B','A → B']
  ];
}
