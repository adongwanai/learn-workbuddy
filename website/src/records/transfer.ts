import {chapter,check,label,object,keys,safe,validate,validVersion,version,type Kind,type Row} from './schema';
export const limit=4*1024*1024;
const encoder=new TextEncoder();
const types=['full','chapter','kind','experiment','achievement'] as const;
export type Type=typeof types[number];
type Bundle={format:1;type:Type;course:typeof version;created:number;rows:Row[]};
function unicode(a:string,b:string){
  const x=Array.from(a),y=Array.from(b);
  for(let i=0;i<Math.min(x.length,y.length);i++){
    const d=x[i].codePointAt(0)!-y[i].codePointAt(0)!;
    if(d)return d;
  }
  return x.length-y.length;
}
export function canonical(x:unknown):string{
  if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';
  if(x!==null&&typeof x==='object'){
    object(x);return '{'+Object.keys(x).sort(unicode).map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
  }
  check(x===null||typeof x==='string'||typeof x==='boolean'||Number.isSafeInteger(x));
  return JSON.stringify(x);
}
export async function digest(x:unknown){
  const bytes=await crypto.subtle.digest('SHA-256',encoder.encode(canonical(x)));
  return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
}
// JSON.parse has already checked grammar. Count decoded member names in each
// object before accepting its last-key-wins result, including escaped spellings.
function unique(raw:string){
  const stack:Set<string>[]=[];
  for(const m of raw.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}[\]]/gu)){
    const tok=m[0];
    if(tok==='{'||tok==='['){check(stack.length<12);stack.push(new Set())}
    else if(tok==='}'||tok===']')stack.pop();
    else if(tok.endsWith(':')){
      const k=JSON.parse(tok.slice(0,-1)),s=stack.at(-1)!;
      check(!s.has(k),'备份包含重名字段。');s.add(k);
    }
  }
}
export function selected(rows:Row[],type:Type,kind?:Kind,owner=chapter){
  return rows.filter(r=>type==='full'||type==='chapter'&&r.chapter===owner||type==='kind'&&r.kind===kind||
    type==='experiment'&&['trial','compare'].includes(r.kind)||
    type==='achievement'&&['challenge','project','progress'].includes(r.kind));
}
export async function backup(rows:Row[],type:Type='full',kind?:Kind){
  const chosen=selected(rows,type,kind);
  chosen.forEach(validate);
  const bundle:Bundle={format:1,type,course:version,created:Date.now(),rows:chosen};
  const json=canonical({...bundle,digest:await digest(bundle)});
  check(encoder.encode(json).length<=limit&&chosen.length<=2000,'备份过大，请分类型导出。');
  return json;
}
export async function inspect(raw:string):Promise<Bundle>{
  check(encoder.encode(raw).length<=limit,'请使用不超过 4 MiB 的备份。');
  let parsed;
  try{parsed=JSON.parse(raw)}catch{throw new Error('备份不是有效的 JSON。')}
  unique(raw);
  keys(parsed,'format type course created rows digest');
  const {digest:sum,...body}=parsed;
  check(body.format===1&&types.includes(body.type)&&Number.isSafeInteger(body.created)&&body.created>=0&&
      Array.isArray(body.rows)&&body.rows.length<=2000,'无法识别此备份格式。');
  validVersion(body.course);
  const rows:Row[]=body.rows;
  rows.forEach(validate);
  check(new Set(rows.map(r=>r.id)).size===rows.length,'记录编号重复。');
  check(selected(rows,body.type,rows[0]?.kind,rows[0]?.chapter).length===rows.length);
  check(await digest(body)===sum,'摘要不一致，原有记录保持不变。');
  return body as Bundle;
}
export function markdown(rows:Row[]){
  return rows.filter(r=>['note','highlight','source'].includes(r.kind)).map(r=>{
    validate(r);
    return '## '+r.chapter+' · '+label[r.kind]+' · '+(r.data.anchor??r.data.symbol)+'\n\n'+
      String(r.data.text).split('\n').map(s=>'    '+s).join('\n')+'\n';
  }).join('\n');
}
export function share(r:Row,extra:{input?:boolean;result?:boolean;code?:string}={}){
  validate(r);check(r.kind==='trial');
  if(extra.code){check(extra.code.length<=8000);safe(extra.code)}
  return canonical({chapter:r.chapter,example:r.data.example,version:r.version,
    ...(extra.input?{input:r.data.input}:{}),...(extra.result?{result:r.data.summary}:{}),
    ...(extra.code?{code:extra.code}:{})});
}
