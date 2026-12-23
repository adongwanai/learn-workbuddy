import {chapter,check,entry,id,validate,type Row} from './schema';
import {canonical,inspect} from './transfer';

const META='control', DATA='records', NAME='lwb-reader-v1';
type Control={
  profile:string; active:string; enabled:boolean; epoch:number; chapterEpoch:number; serial:number;
  next:number; last:number; back:string[]; saved:string[]; removed:Record<string,number>; cleared:boolean;
};
type Stored={profile:string;set:string;row:Row};
type State={control:Control;all:Stored[];rows:Row[];data:IDBObjectStore};
export type View={control:Control;rows:Row[]};
const key=(r:Stored)=>[r.profile,r.set,r.row.chapter,r.row.kind,r.row.id];
export const stamp=(s:Control)=>[s.profile,s.active,s.enabled,s.epoch,s.chapterEpoch].join('|');
const stale='其他页面已关闭记录、清理或切换档案。旧操作已停止，请刷新后核对。';
function initial():Control{
  return {profile:id(),active:id(),enabled:true,epoch:1,chapterEpoch:1,serial:0,
    next:0,last:0,back:[],saved:[],removed:{},cleared:false};
}
function connect(){
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open(NAME,1);
    req.onupgradeneeded=()=>{
      req.result.createObjectStore(META);
      req.result.createObjectStore(DATA,{keyPath:['profile','set','row.chapter','row.kind','row.id']});
    };
    req.onblocked=()=>reject(new Error('请关闭旧版页面后再试。'));
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();resolve(db)};
  });
}

// No async gaps inside a transaction. The guard and its writes are serialized
// even when a suspended tab misses every BroadcastChannel notification.
async function tx<T>(expected:Control|null,mode:'open'|'read'|'write'|'manage'|'switch',fn:(state:State)=>T):Promise<T>{
  const db=await connect();
  try{
    return await new Promise<T>((resolve,reject)=>{
      const t=db.transaction([META,DATA],mode==='read'?'readonly':'readwrite');
      const meta=t.objectStore(META),data=t.objectStore(DATA);
      const m=meta.get('v1'), items=data.getAll();
      let result:T,failure:unknown;
      items.onsuccess=()=>{
        try{
          const control:Control=m.result??initial();
          if(expected){
            check(m.result&&stamp(control)===stamp(expected),stale);
            if(mode==='switch'||mode==='manage')check(control.serial===expected.serial,'档案已修改，请重新核对。');
          }
          if(mode==='write'||mode==='switch')check(control.enabled,'本机记录已关闭。');
          const all:Stored[]=items.result;
          const rows=all.filter(x=>x.profile===control.profile&&x.set===control.active).map(x=>x.row);
          result=fn({control,all,rows,data});
          if(mode!=='read'&&(mode!=='open'||!m.result)){
            if(mode!=='open')control.serial++;
            meta.put(control,'v1');
          }
        }catch(err){failure=err;t.abort()}
      };
      t.oncomplete=()=>resolve(result);
      t.onabort=()=>reject(failure??t.error??new Error('未能保存。'));
    });
  }finally{db.close()}
}
function put(s:State,row:Row){
  validate(row);
  s.data.put({profile:s.control.profile,set:s.control.active,row});
}
export const read=()=>tx(null,'open',({control,rows}):View=>({control,rows}));
export const history=(base:Control,set:string)=>tx(base,'read',({all,control})=>{
  check(control.saved.includes(set)||control.back.includes(set));
  return all.filter(x=>x.profile===control.profile&&x.set===set).map(x=>x.row);
});
export function reserve(base:Control){
  return tx(base,'write',({control})=>++control.next);
}
// Only singleton records participate. A bookmark, annotation, project or
// favourite is independently addressable and may be added multiple times.
export function slot({kind,data:d}:Pick<Row,'kind'|'data'>):string|undefined{
  switch(kind){
    case 'trial':return d.star?undefined:'trial-'+d.branch;
    case 'challenge':return 'challenge-'+d.task+'-'+d.variant;
    case 'progress':return 'progress-'+d.area;
    case 'preference':return 'preference-'+d.focus;
    case 'source':return d.text?undefined:'source';
    case 'compare':return 'compare';
  }
}
export function sameSlot(a:Row,b:Row){
  const key=slot(a);
  return a.chapter===b.chapter && key!==undefined && key===slot(b) && !a.copy && !b.copy &&
    a.version.rules===b.version.rules && a.version.body===b.version.body && a.version.source===b.version.source;
}
export function inactive(row:Row):Row{
  return row.kind==='trial'&&row.data.state==='running'?
    {...row,data:{...row.data,state:'unknown',summary:'结果未知，不会再次执行。'}}:row;
}
// Validate a complete checkpoint against one control revision before changing any row.
export function checkpoint(base:Control,group:Row[],keep:Set<string>){
  return tx(base,'write',s=>{
    const slots=new Set<string>();
    let conflict=false;
    for(const row of group){
      validate(row);
      const name=slot(row);
      if(name){check(!slots.has(name));slots.add(name)}
      check(row.chapter===chapter&&!row.copy&&!Object.hasOwn(s.control.removed,row.id),stale);
      const old=s.rows.find(x=>x.id===row.id);
      check(old?old.chapter===row.chapter&&old.kind===row.kind&&!old.copy:row.parent===0,stale);
      if((old&&old.rev!==row.parent)||s.rows.some(x=>x.id!==row.id&&sameSlot(row,x)))conflict=true;
    }
    function copy(row:Row){return {...row,id:id(),copy:true,parent:0,rev:1}}
    // A concurrent edit protects the whole incoming group, even matching rows.
    if(conflict){
      const copies=group.map(copy);
      for(const row of copies)put(s,row);
      return copies;
    }
    return group.map(row=>{
      const old=keep.has(row.id)?s.rows.find(x=>x.id===row.id):undefined;
      if(old){
        // Reopening a chapter can emit its defaults before the reader resumes.
        // Keep the exact prior revision until the first meaningful change.
        if(sameSlot(old,row)&&old.rev===row.parent&&
           old.version.format===row.version.format&&
           !(old.kind==='trial'&&old.data.state==='running')&&
           canonical(old.data)===canonical(row.data)){
          return old;
        }
        put(s,copy(inactive(old)));
      }
      put(s,row);
      return row;
    });
  });
}
export function save(base:Control,row:Row,order?:number){
  return tx(base,'write',s=>{
    const {control:c,rows}=s;
    validate(row);
    check(row.chapter===chapter&&!Object.hasOwn(c.removed,row.id),'原记录已删除，旧页不能恢复它。');
    let saved=row;
    if(row.kind==='reading'){
      check(order&&order===c.next&&order>c.last,'已保留最近主动阅读的位置。');
      c.last=order;
      const old=rows.find(r=>r.chapter===chapter&&r.kind==='reading'&&!r.copy);
      saved=entry('reading',row.data,old);
    }else{
      const old=rows.find(r=>r.id===row.id);
      check(old?old.chapter===row.chapter&&old.kind===row.kind:row.parent===0,stale);
      if(old && old.rev!==row.parent){
        saved={...row,id:id(),parent:0,rev:1,copy:true};
      }
    }
    put(s,saved);
    return saved;
  });
}
export function toggle(base:Control){
  return tx(base,'manage',({control:c})=>{
    c.enabled=!c.enabled;c.epoch++;
  });
}
export function remove(base:Control,what:Row|'chapter'|'all'){
  return tx(base,'manage',({control:c,data,all,rows})=>{
    if(typeof what==='object'){
      check(what.chapter===chapter&&rows.some(r=>r.chapter===chapter&&r.id===what.id&&r.rev===what.rev),stale);
      for(const item of all)if(item.row.chapter===chapter&&item.row.id===what.id)data.delete(key(item));
      c.removed[what.id]=what.rev;
    }else{
      if(what==='chapter'){
        for(const item of all)if(item.row.chapter===chapter){
          c.removed[item.row.id]=item.row.rev;
          data.delete(key(item));
        }
        c.chapterEpoch++;
      }else{
        data.clear();c.epoch++;c.profile=id();c.active=id();
        c.back=[];c.saved=[];c.cleared=true;c.removed={};
      }
    }
  });
}
export async function activate(base:Control,raw:string){
  // Preview lives in memory. Reparse and hash the very same bytes on confirmation.
  const pack=await inspect(raw);
  return tx(base,'switch',s=>{
    const {control:c,rows}=s;
    c.back.push(c.active);c.active=id();c.epoch++;
    for(const r of rows)put(s,r);
    const seen=new Set(rows.map(r=>r.id));
    const existing=rows.slice();
    const hasReading=new Set(rows.filter(r=>r.kind==='reading'&&!r.copy).map(r=>r.chapter));
    for(const r of pack.rows){
      const copy=r.copy||existing.some(old=>sameSlot(r,old))||seen.has(r.id)||Object.hasOwn(c.removed,r.id)||(hasReading.has(r.chapter)&&r.kind==='reading');
      const data={...r.data};
      if(r.kind==='trial'){data.origin='import';if(data.state==='running')data.state='unknown'}
      if(r.kind==='reading'&&!copy)hasReading.add(r.chapter);
      // New local identifiers prevent imported identifiers from reviving a stale writer.
      const added={...r,data,copy,id:id(),parent:0,rev:1};
      existing.push(added);put(s,added);
    }
  });
}
export function rollback(base:Control){
  return tx(base,'switch',({control:c})=>{
    const prior=c.back.pop();
    check(prior,'没有可回退的档案。');
    c.saved.push(c.active);c.active=prior;c.epoch++;
  });
}
