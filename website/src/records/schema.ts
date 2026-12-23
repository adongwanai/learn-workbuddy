import original from '../../.tmp/data/version.json';
import registry from '../../.tmp/data/chapters.json';
type Chapter='s02' | keyof typeof registry;
type Metadata=typeof original & {file:string;lines:number;steps:Record<string,number>;web?:string[]};
const catalog:Partial<Record<Chapter,Metadata>>={
  s02:{...original,file:'s02_tool_dispatch/code.py',lines:607,steps:{normal:10,reverse:10,'missing-read':9,'missing-write':11,unknown:10,handler:10}},
  ...registry
};
function meta(key:Chapter):Metadata{
  check(typeof key==='string'&&Object.hasOwn(catalog,key),'本版没有这一章。');
  return catalog[key]!;
}
const path=typeof location==='undefined'?'':location.pathname.split('/')[2];
export const chapter:Chapter=Object.hasOwn(registry,path)?path as Chapter:'s02';
export const {version,anchors}=meta(chapter);
export const id=()=>crypto.randomUUID() as string;
export const label={
  reading:'续读',note:'笔记',draft:'草稿',bookmark:'书签',highlight:'划线',source:'源码',
  trial:'实验',compare:'比较',challenge:'挑战',project:'实践',progress:'进度',preference:'偏好',
};
export type Kind=keyof typeof label;
export type Payload=Record<string,string|number|boolean>;
export type Row={id:string;chapter:Chapter;kind:Kind;version:typeof version;parent:number;rev:number;
  modified:number;data:Payload;copy:boolean};
export function check(ok:unknown,message='记录格式或范围有误。'):asserts ok {
  if(!ok)throw new Error(message);
}
export function object(x:unknown):asserts x is Record<string,unknown>{
  check(x && typeof x==='object' && Object.getPrototypeOf(x)===Object.prototype);
}
export function keys(x:unknown,expected:string){
  object(x);check(Object.keys(x).sort().join(' ' )===expected.split(' ').sort().join(' ') &&
    expected.split(' ').every(k=>Object.hasOwn(x,k)));
}
export const guid=(v:unknown)=>typeof v==='string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v);
export function safe(v:string){
  check(!/(?:[a-z]:[\\/]|\\\\[^\\]|(?:^|[\s"'=(])\/(?!\/)|(?:^|\s)~\/|(?:^|[\\/])\.\.[\\/]|(?:token|password|api[-_ ]?key|secret|cookie|密码|密钥)\s*[:=]|Bearer\s+\S+|sk-[\w-]{8,}|-----BEGIN|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f])/iu.test(v),
    '内容可能含私人路径或凭据，请移除后再试。');
  check(!/[\ud800-\udfff]/u.test(v));
}
type Test=(v:unknown)=>boolean;
const number=(min=0,max=Number.MAX_SAFE_INTEGER):Test=>v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const text=(size=8000):Test=>v=>typeof v==='string'&&v.length<=size;
const select=(...options:(string|number)[]):Test=>v=>options.some(s=>s===v);
const key:Test=v=>typeof v==='string'&&/^[a-zA-Z0-9_.-]{1,90}$/.test(v);
const yes:Test=v=>typeof v==='boolean';
const hash:Test=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
function fields(ch:Chapter){
const {lines,file,steps}=meta(ch);
const line=number(1,lines), place={anchor:key};
const locator={file:select(file),symbol:key,first:line,last:line,fingerprint:hash};
const view=select('learn','simulate','source','explore');
const cases=select(...Object.keys(steps));
const progress=select('read','trial','source','challenge','verify');
const limit=Math.max(...Object.values(steps));
const common={example:cases,turn:number(1,100),call:ch==='s02'?select('A','B'):select('0','1','2','3'),step:number(1,limit)};
const shapes:Record<Kind,Record<string,Test>>={
  reading:{...place,offset:number(0,100000),view},
  note:{...place,text:text()},draft:{...place,text:text()},
  bookmark:{...place},highlight:{...place,start:number(),end:number(),quote:text(240),context:hash,text:text()},
  source:{...locator,follow:yes,text:text()},
  trial:{...common,input:text(2000),branch:key,parentStep:number(0,limit),origin:select('example','local','web','import'),
    state:select('idle','running','unknown','finished','failed'),summary:text(1000),star:yes},
  compare:{left:cases,right:cases,selected:select('left','right'),scale:select('step','event'),leftStep:number(1,limit),rightStep:number(1,limit)},
  challenge:{task:key,draft:text(),first:text(),hint:yes,solution:yes,variant:key,evidence:text(1000)},
  project:{alias:text(80),reference:v=>typeof v==='string'&&/^[\w.-]+(?:\/[\w.-]+)*$/.test(v),result:text(1000)},
  progress:{area:progress,...place,fact:text(400),evidence:text(400)},
  preference:{speed:select(50,100,150,200,400),width:number(200,4096),expanded:text(300),focus:key},
};
return shapes;
}
export function validVersion(v:typeof version) {
  keys(v,'body source rules format');
  check(v.format===1 && hash(v.body)&&hash(v.rules)&&typeof v.source==='string'&&/^[a-f0-9]{40}$/.test(v.source),'此版本暂时无法导入。');
}

export function validate(r:Row){
  keys(r,'id chapter kind version parent rev modified data copy');
  const info=meta(r.chapter),shapes=fields(r.chapter);
  check(guid(r.id)&&yes(r.copy)&&number()(r.modified)&&number()(r.parent)&&
    number(1)(r.rev)&&r.parent+1===r.rev&&typeof r.kind==='string'&&Object.hasOwn(shapes,r.kind));
  validVersion(r.version);
  const schema=shapes[r.kind], d=r.data;
  keys(d,Object.keys(schema).join(' '));
  for(const [k,test] of Object.entries(schema)){
    check(test(d[k]));if(typeof d[k]==='string')safe(d[k]);
  }
  const step=(name:unknown,n:unknown)=>check(Object.hasOwn(info.steps,String(name))&&number(1,info.steps[String(name)])(n));
  if('anchor' in d && r.version.body===info.version.body)check(info.anchors.includes(String(d.anchor)));
  if(r.kind==='source')check(d.first<=d.last);
  if(r.kind==='highlight')check(d.end>d.start && Number(d.end)-Number(d.start)===String(d.quote).length);
  if(r.kind==='trial'){
    step(d.example,d.step);check(d.parentStep<=d.step);
    if(r.chapter!=='s02'){
      check(d.turn===1&&d.parentStep===0);
      const extra=r.chapter==='s07'?'copy':'empty';
      check(d.branch==='pilot'&&d.origin!=='web'&&d.input===d.example&&d.state==='idle'||
        d.branch==='web'&&d.state!=='idle'&&(['s01','s03','s24'].includes(r.chapter)
          ? d.input===d.example&&info.web?.includes(String(d.input))
          : ['s07','s14'].includes(r.chapter)&&(d.input===d.example||d.input===extra)));
    }
  }
  if(r.kind==='compare'){step(d.left,d.leftStep);step(d.right,d.rightStep)}
}
export function warnings(r:Row){
  const v=r.version, result:string[]=[],{version}=meta(r.chapter);
  if(v.body!==version.body)result.push('正文有变，保留旧位置，请手动核对。');
  if(v.source!==version.source)result.push('源码有变，请重新核对行号和结果。');
  if(v.rules!==version.rules)result.push('规则有变，旧实验和证据待重验。');
  if(r.kind==='trial'&&['running','unknown'].includes(String(r.data.state)))result.push('结果未知，不会再次执行。');
  return result;
}
export function entry(kind:Kind,data:Payload,base?:Row):Row{
  const parent=base?.rev??0;
  const row:Row={id:base?.id??id(),kind,chapter,version,parent,rev:parent+1,modified:Date.now(),data,copy:base?.copy??false};
  validate(row);return row;
}
