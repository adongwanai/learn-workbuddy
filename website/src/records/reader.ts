import type {Update} from './link';
import {slot,sameSlot,inactive,checkpoint,read,save,toggle,stamp,reserve,remove,activate,rollback,history,type View} from './store';
import {chapter,entry,check,anchors,label,safe,warnings,version,type Row,type Kind} from './schema';
import {digest,backup,inspect,markdown,share,limit,type Type} from './transfer';

export function mount(){
  const navigation=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
  const refresh=navigation?.type==='reload'&&!location.hash&&!location.search;
  // A browser-restored scroll far below an unhydrated client:visible island
  // otherwise leaves the requested workshop tab permanently unmounted.
  const workshop=/^#(simulate|source(?:-L\d+)?|explore)$/.test(location.hash);
  if(refresh||workshop)window.history.scrollRestoration='manual';
  if(workshop){
    const reach=()=>{
      const island=document.querySelector<HTMLElement>('.dispatch');
      if(island?.dataset.ready==='false')island.scrollIntoView({block:'center'});
    };
    reach();window.addEventListener('load',reach,{once:true});
  }
  const get=<T extends HTMLElement=HTMLButtonElement>(id:string)=>document.getElementById('rec-'+id) as T;
  const panel=get<HTMLDialogElement>('panel'), editor=get<HTMLTextAreaElement>('text');
  const kind=get<HTMLSelectElement>('kind'),anchor=get<HTMLSelectElement>('anchor'),file=get<HTMLInputElement>('file');
  const message=(s:string)=>{get('status').textContent=s};
  let channel:BroadcastChannel|undefined;
  try{channel=new BroadcastChannel('lwb-reader-v1')}catch{/* Storage may be unavailable. */}
  let current:View|undefined, base:Row|undefined, pending:number|undefined, dirty=false, invalid=false;
  let preview:undefined|(()=>Promise<void>),queue=Promise.resolve(),motion=0;
  function error(e:unknown){
    if(!current){
      for(const k of ['mark','line','switch','save','position','backup','chapter','all'])get(k).disabled=true;
      file.disabled=true;
    }
    const note=!current&&!invalid?'本机存储不可用。可继续阅读并导出文字。':e instanceof DOMException?'保存失败，可能空间不足或浏览器禁止存储。可导出当前文字或清理后重试。':
      e instanceof Error?e.message:'操作失败，请导出草稿后重试。';
    message(note);
    if(panel.open)get('status').scrollIntoView({block:'nearest'});
    if(!panel.open)get('open').textContent='本机未保存';
  }
  function run(action:()=>Promise<void>){
    queue=queue.then(action).catch(error);
  }
  const bases=new Map<string,Row>();
  let offered:Row[]|undefined,resetCount=0;
  function compatible(row:Row){
    return row.chapter===chapter && row.version.body===version.body && row.version.source===version.source && row.version.rules===version.rules;
  }
  const keep=new Set<string>();
  function bind(rows:Row[],restoring=false){
    keep.clear();bases.clear();
    const usable=rows.filter(r=>!r.copy&&compatible(r));
    const seen=new Set<string>(),ambiguous=new Set<string>();
    for(const row of usable){
      const k=slot(row);
      if(!k)continue;
      if(seen.has(k))ambiguous.add(k);
      seen.add(k);
    }
    const result=usable.filter(r=>!ambiguous.has(slot(r)??''));
    for(const row of result){
      const k=slot(row);
      if(!k)continue;
      bases.set(k,row);
      if(!restoring)keep.add(row.id);
    }
    if(ambiguous.size)message('同一位置有多份旧记录。请先核对，暂不自动恢复该位置。');
    return result;
  }
  function notifyLab(){
    for(const r of offered??[]){
      if(r.kind==='trial'&&['web','import'].includes(String(r.data.branch)))
        window.dispatchEvent(new CustomEvent(chapter+':previous',{detail:r.data}));
    }
  }
  function resume(rows:Row[]){
    if(invalid||!current?.control.enabled)return;
    offered=bind(rows,true).map(inactive);
    window.dispatchEvent(new CustomEvent(chapter+':resume',{detail:offered}));
    notifyLab();
  }
  function detach(){
    selected=undefined;offered=undefined;resetCount++;bases.clear();keep.clear();
    window.dispatchEvent(new Event(chapter+':reset'));
  }
  window.addEventListener(chapter+':lab-ready',notifyLab);
  window.addEventListener(chapter+':request',e=>{(e as CustomEvent).detail.rows=offered});
  function commit(changes:Update[]){
    const turn=resetCount;
    let success=false;
    run(async()=>{
      if(turn!==resetCount||!current?.control.enabled||invalid)return;
      const c=current.control;
      const group=changes.map(u=>entry(u.kind,u.data,u.append?undefined:bases.get(slot(u)??'')));
      const saved=await checkpoint(c,group,keep);
      if(turn!==resetCount||invalid)return;
      if(saved.some(r=>r.copy)){
        invalidate('另一页更新了同一位置。已保留冲突副本，当前页已停止写入。请刷新后核对两份记录。');return;
      }
      for(const row of saved){
        const k=slot(row);
        if(!k)continue;
        const prior=bases.get(k);
        // An unchanged, unresumed record still needs protection on its first edit.
        if(prior?.id!==row.id||prior.rev!==row.rev)keep.delete(row.id);
        bases.set(k,row);
      }
      current=await read();
      if(stamp(c)!==stamp(current.control)){invalidate();return}
      success=true;
      if(panel.open)present();
      if(!dirty)message('已保存在本机。');
      get('open').textContent='本机记录';
    });
    return queue.then(()=>success);
  }
  window.addEventListener(chapter+':checkpoint',e=>{
    const detail=(e as CustomEvent).detail;
    detail.ack=commit(detail.changes);
  });
  window.addEventListener(chapter+':observation',e=>{
    const d=(e as CustomEvent).detail;
    if(chapter!=='s02'||!['web','import'].includes(d.origin))return;
    d.ack=commit([{kind:'trial',data:{example:d.example,turn:1,call:'B',step:1,input:d.example,branch:d.origin,
      parentStep:0,origin:d.origin,state:d.state,summary:d.summary,star:false}},
      {kind:'progress',data:{area:'verify',anchor:'dispatch',fact:d.state,evidence:d.origin+'-'+d.example}}]);
  });
  function button(text:string,action:()=>Promise<void>){
    const b=document.createElement('button');b.textContent=text;b.onclick=()=>run(action);return b;
  }
  function active(){
    check(current&&!invalid,'当前页面暂时无法写入。请导出文字后刷新。');return current;
  }
  function hide(){
    get('items').replaceChildren();
    preview=undefined;get('preview').hidden=true;get('contents').textContent='';file.value='';
  }
  const inLesson=()=>!!document.querySelector('.views a:first-child[aria-current]')&&!document.getElementById('learn')?.hidden;
  function sectionName(r:Row){
    if(r.chapter!==chapter||r.version.body!==version.body)return;
    return Array.from(anchor.options).find(o=>o.value===r.data.anchor)?.textContent;
  }
  function locate(){
    if(!inLesson())return chapter==='s02'?'batch':'opening';
    return anchors.filter(k=>{const e=document.getElementById(k);return e&&e.getBoundingClientRect().top<=108}).at(-1)??anchors[0];
  }
  function reset(){
    clearTimeout(pending);dirty=false;base=undefined;editor.value='';anchor.value=locate();
    kind.disabled=false;get('save').textContent='保存';
  }
  async function go(r:Row){
    if(warnings(r).length)return;
    const e=document.getElementById(String(r.data.anchor));
    if(!e)return;
    panel.close();
    if(!inLesson()){
      document.querySelector<HTMLAnchorElement>('.views a')!.click();
      await new Promise(r=>requestAnimationFrame(r));
    }
    window.scrollBy(0,e.getBoundingClientRect().top-90+Number(r.data.offset??0));
  }
  function invalidate(reason='另一页已关闭记录、删除内容或切换档案。已停止旧操作。可导出未保存的文字，再刷新查看。'){
    detach();invalid=true;motion++;gesture=undefined;intent=false;clearTimeout(pending);hide();
    if(!dirty)reset();
    base=undefined;current=undefined;
    for(const k of ['list','copies'])get(k).replaceChildren();
    for(const k of ['resume','skip','rollback'])get(k).hidden=true;
    for(const k of ['mark','line','save','position','switch','all','chapter','backup'])get(k).disabled=true;
    file.disabled=true;
    get('open').textContent='本机记录已变更';
    message(reason);
  }
  async function reconcile(){
    if(!current||invalid)return;
    const next=await read();
    if(stamp(next.control)!==stamp(current.control)||
       Object.keys(next.control.removed).length!==Object.keys(current.control.removed).length)invalidate();
  }
  if(channel)channel.onmessage=()=>run(reconcile);
  window.addEventListener('pageshow',e=>{if(e.persisted)run(reconcile)});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){motion++;intent=false;gesture=undefined;panel.close()}
    else run(reconcile);
  });
  function present(){
    const {control:c,rows}=active();
    get('switch').textContent=c.enabled?'关闭记录':'开启记录';
    get('open').textContent=c.enabled?'本机记录':'记录已关闭';
    get('position').disabled=get('save').disabled=file.disabled=!c.enabled;
    get('mark').disabled=!inLesson()||!c.enabled;
    get('line').disabled=!selected||!c.enabled;
    get('rollback').hidden=!c.enabled||!c.back.length;
    get('copies').replaceChildren(...c.saved.map((set,i)=>button('导出回退副本 '+(i+1),async()=>{
      await showDownload(await history(c,set),'full');
    })));
    const list=get('list');list.replaceChildren();
    if(!c.enabled)return;
    for(const r of rows.filter(item=>item.chapter===chapter)){
      const item=document.createElement('article'),body=document.createElement('p'),actions=document.createElement('div');
      item.dataset.kind=r.kind;
      body.textContent=[label[r.kind]+(r.copy?' · 保留副本':''),(chapter!=='s02'?sectionName(r):undefined)??r.data.anchor??r.data.symbol??'',r.data.text??(r.kind==='reading'?'':JSON.stringify(r.data)),...warnings(r)].filter(Boolean).join(' · ');
      if(r.kind==='highlight')body.textContent='划线 · '+r.data.quote+' '+warnings(r).join(' ');
      if(r.kind==='source')body.textContent='源码 · '+r.data.symbol+' · L'+r.data.first+' '+r.data.text+' '+warnings(r).join(' ');
      if(r.kind==='trial')body.textContent=[r.data.star?'收藏':'实验',r.data.example,'步骤 '+r.data.step,r.data.call,
        r.data.origin==='import'?'外部结果':'',r.data.summary,...warnings(r)].join(' · ');
      if(r.kind==='source'&&!warnings(r).length)actions.append(button('查看原行',async()=>{
        panel.close();window.dispatchEvent(new CustomEvent(chapter+':line',{detail:r.data}));
      }));
      if(r.data.anchor&&!warnings(r).length)actions.append(button('回到段落',async()=>go(r)));
      if(r.kind==='note'||r.kind==='draft')actions.append(button(warnings(r).length?'重选段落':'编辑',async()=>{
        if(dirty&&!confirm('舍弃当前未保存的文字？'))return;
        reset();kind.value=r.kind;kind.disabled=true;editor.value=String(r.data.text);
        if(warnings(r).length){
          message('请核对旧文字并选择新段落，保存后旧版仍保留。');anchor.value='';dirty=true;
        }else{base=r;anchor.value=String(r.data.anchor)}
        editor.focus();
      }));
      if(r.kind==='trial'){
        function option(name:string){
          const text=document.createElement('label'),box=document.createElement('input');
          box.type='checkbox';box.onchange=hide;text.append(box,name);actions.append(text);return box;
        }
        const includeInput=option('分享输入'),includeResult=option('分享结果');
        actions.append(button('预览分享',async()=>{
          const input=includeInput.checked,result=includeResult.checked;
          download('仅供分享，排除笔记、草稿、代码及其他历史。'+
            (input?'包含输入。':'已排除输入。')+(result?'包含结果。':'已排除结果。'),
            share(r,{input,result}),'share.json');
        }));
      }
      actions.append(button('删除',async()=>{if(confirm('删除这条记录及其历史版本？'))await manage(()=>remove(c,r),'已删除。',r)}));
      item.append(body,actions);list.append(item);
    }
  }
  async function manage(fn:()=>Promise<void>,msg:string,deleted?:Row){
    clearTimeout(pending);motion++;gesture=undefined;intent=false;
    await fn();
    if(deleted){
      offered=offered?.filter(r=>r.id!==deleted.id);
      const k=slot(deleted);
      if(k&&bases.get(k)?.id===deleted.id){
        // Keep its tombstoned revision as a barrier against delayed writes.
        resetCount++;
        window.dispatchEvent(new Event(chapter+':reset'));
      }
    }else detach();
    channel?.postMessage('invalidate');
    if(!deleted||base?.id===deleted.id)reset();
    hide();current=await read();
    if(!deleted&&current.control.enabled)bind(current.rows);
    get('resume').hidden=get('skip').hidden=true;
    present();message(msg);
  }
  async function write(){
    clearTimeout(pending);
    const c=active().control;
    const text=editor.value,at=anchor.value;
    check(text.trim()&&at,'请填写文字并选择段落。');
    const row=entry(kind.value as Kind,{anchor:at,text},base);
    const saved=await save(c,row);
    if(!invalid){
      base=saved;kind.disabled=true;dirty=editor.value!==text||anchor.value!==at;
      current=await read();if(stamp(c)!==stamp(current.control)){invalidate();return}
      present();message(saved.copy?'已保留冲突副本。请对照两份文字，手动合并。':dirty?'还有新改动未保存。':'已保存在本机。');
    }
  }
  function changed(){
    dirty=true;hide();clearTimeout(pending);
    if(!current?.control.enabled||invalid)return;
    message('尚未保存。');
    if(kind.value==='draft'&&anchor.value&&editor.value.trim())pending=window.setTimeout(()=>run(write),550);
  }
  editor.oninput=anchor.onchange=kind.onchange=changed;
  get('save').onclick=()=>run(write);
  get('new').onclick=()=>{if(!dirty||confirm('舍弃未保存的文字？')){reset();hide();message('可以开始新记录。')}};
  let selected:Range|undefined;
  function capture(){
    const sel=window.getSelection();
    selected=undefined;
    if(!inLesson()||!sel||sel.isCollapsed||!sel.rangeCount)return;
    const range=sel.getRangeAt(0);
    if(document.getElementById('learn')?.contains(range.commonAncestorContainer)&&range.toString().length<=240)
      selected=range.cloneRange();
  }
  get('open').addEventListener('pointerdown',capture);
  get('mark').onclick=()=>{const at=locate();void commit([{kind:'bookmark',append:true,data:{anchor:at}}])};
  get('line').onclick=async()=>{
    if(!selected||!inLesson())return;
    const range=selected,quote=range.toString();
    const anchor=anchors.filter(k=>!!(document.getElementById(k)!.compareDocumentPosition(range.startContainer)&Node.DOCUMENT_POSITION_FOLLOWING)).at(-1);
    if(!anchor||!quote){message('请在一个正文段落内选择文字。');return}
    const prefix=document.createRange();
    prefix.setStartAfter(document.getElementById(anchor)!);prefix.setEnd(range.startContainer,range.startOffset);
    const text=prefix.toString(),start=text.length,context=await digest([text.slice(-60),quote]);
    if(selected!==range||!current?.control.enabled||invalid)return;
    await commit([{kind:'highlight',append:true,data:{anchor,start,end:start+quote.length,quote,context,text:quote}}]);
    selected=undefined;get('line').disabled=true;
  };
  get('open').onclick=()=>run(async()=>{await reconcile();if(!invalid&&current)present();if(!base&&!dirty)anchor.value=locate();panel.showModal()});
  get('close').onclick=()=>panel.close();
  get('switch').onclick=()=>{
    clearTimeout(pending);
    run(async()=>{
      const {control:c}=active();
      if(!confirm(c.enabled?'关闭后停止写入，历史记录可导出或清理。未保存的文字将丢弃，继续吗？':'从现在开始在本机保存？未保存的文字将丢弃。'))return;
      await manage(()=>toggle(c),c.enabled?'已关闭，停止保存和续读。':'已开启本机记录。');
    });
  };
  for(const scope of ['chapter','all'] as const)get(scope).onclick=()=>run(async()=>{
    const {control:c}=active();
    if(confirm('确认删除'+(scope==='all'?'所有章节':'本章')+'的记录、草稿、冲突与历史副本？无法撤销。'))
      await manage(()=>remove(c,scope),'已清理，原有开关设置不变。');
  });
  function show(title:string,raw:string,action:string,fn:()=>Promise<void>,bundle?:Row[]){
    get('about').textContent=title;get('contents').textContent=raw;
    const items=get('items');items.replaceChildren();
    get<HTMLDetailsElement>('raw').open=!bundle;
    if(bundle)for(const r of bundle){
      const li=document.createElement('li'),name=document.createElement('strong');
      const conflict=action==='合并到本机'&&current?.rows.some(x=>sameSlot(x,r)||x.id===r.id||x.chapter===r.chapter&&x.kind==='reading'&&r.kind==='reading');
      const location=sectionName(r)||r.data.symbol||r.data.example||r.data.task||r.data.area;
      name.textContent=[r.chapter,label[r.kind],location,conflict?'另存副本':r.copy?'历史副本':''].filter(Boolean).join(' · ');
      const sample=String(r.data.text??r.data.draft??r.data.summary??r.data.fact??r.data.result??(r.kind==='reading'?'保留阅读位置':'可展开核对详情'));
      li.append(name,document.createTextNode(sample.slice(0,90)+(sample.length>90?'…':'')));
      items.append(li);
    }
    get('confirm').textContent=action;preview=fn;get('preview').hidden=false;
    get('preview').scrollIntoView({block:'nearest'});
  }
  function download(title:string,raw:string,ext:string,bundle?:Row[]){
    show(title+' 明文文件，请勿公开分享。',raw,'下载到本机',async()=>{
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([raw],{type:'text/plain;charset=utf-8'}));
      a.download=chapter+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);hide();
    },bundle);
  }
  async function showDownload(rows:Row[],type:string){
    const tip='未包含运行权限、开关和其他历史档案。';
    if(type==='markdown'){download('仅导出笔记，不能用于恢复。'+tip,markdown(rows),'md');return}
    const doc=await backup(rows.map(inactive),type.startsWith('only-')?'kind':type as Type,type.slice(5) as Kind);
    const n=JSON.parse(doc).rows.length;
    download('将导出 '+n+' 条记录，排除 '+(rows.length-n)+' 条。'+tip,doc,'json',JSON.parse(doc).rows);
  }
  get('backup').onclick=()=>run(async()=>{
    const prior=active(),next=await read();
    check(stamp(prior.control)===stamp(next.control)&&prior.control.serial===next.control.serial,'档案已变，请刷新后重新预览。');
    await showDownload(next.rows,get<HTMLSelectElement>('range').value);
  });
  get('unsaved').onclick=()=>run(async()=>{
    safe(editor.value);check(editor.value.trim(),'请先输入文字。');
    download('仅导出当前文字。',editor.value,'txt');
  });
  get('confirm').onclick=()=>{const action=preview;if(action){preview=undefined;run(action)}};
  get('cancel').onclick=hide;
  get('rollback').onclick=()=>run(async()=>{
    const {control:c}=active();
    check(!dirty,'先保存或导出草稿，再回退。');
    if(confirm('回到导入前的档案？当前版本会另存为可导出的副本。'))
      await manage(()=>rollback(c),'已回退。可在下方导出回退前的副本。');
  });
  file.onchange=()=>{
    const f=file.files?.[0];hide();
    if(!f)return;
    run(async()=>{
      const {control:c,rows}=active();
      check(f.size<=limit,'文件超过 4 MiB。');
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      const pack=await inspect(raw);
      const notes=[...new Set(pack.rows.flatMap(warnings))];
      const match=['body','source','rules'] as const;
      const matrix=match.map((k,i)=>['正文','源码','规则'][i]+(pack.course[k]===version[k]?'相符':'不同')).join('、');
      const conflicts=pack.rows.filter(r=>rows.some(x=>sameSlot(x,r)||x.id===r.id||x.chapter===r.chapter&&x.kind==='reading'&&r.kind==='reading')).length;
      const removed=c.cleared||pack.rows.some(r=>Object.hasOwn(c.removed,r.id));
      const description=['格式有效，摘要一致。'+matrix+'。外部备份，本机未复验。共 '+pack.rows.length+' 条，'+conflicts+' 条冲突将另存。',
        removed?'可能恢复曾经删除的内容，请逐条核对。':'',...notes].join(' ');
      show(description,raw,'合并到本机',async()=>{
        check(!dirty,'请先保存或导出草稿，再重新预览。');
        await manage(()=>activate(c,raw),'已合并。可回到导入前的版本。');
      },pack.rows);
    });
  };
  function position(explicit:boolean,sequence?:number){
    if(!current?.control.enabled||invalid||document.hidden||!inLesson()){
      if(explicit)message('请回到正文标记段落。推演停点会单独保存。');
      return;
    }
    const at=locate(),e=document.getElementById(at);
    if(!e||(!explicit&&e.getBoundingClientRect().top>110))return;
    const offset=Math.max(0,Math.round(90-e.getBoundingClientRect().top));
    const c=current.control;
    run(async()=>{
      check(stamp(c)===stamp(active().control),'请刷新后重试。');
      const order=sequence??await reserve(c);
      await save(c,entry('reading',{anchor:at,offset,view:'learn'}),order);
      current=await read();if(stamp(c)!==stamp(current.control)){invalidate();return}
      present();if(explicit)message('已记住当前位置。');
    });
  }
  window.addEventListener(chapter+':view',e=>{
    if(!current?.control.enabled||invalid||document.hidden)return;
    const view=String((e as CustomEvent).detail), c=current.control;
    motion++;intent=false;gesture=undefined;
    const order=reserve(c).catch(()=>undefined);
    run(async()=>{
      const seq=await order;
      if(!seq||invalid||!current||stamp(c)!==stamp(current.control))return;
      const prior=current.rows.find(r=>!r.copy&&r.kind==='reading'&&compatible(r));
      await save(c,entry('reading',{anchor:prior?.data.anchor??'opening',offset:prior?.data.offset??0,view}),seq);
      current=await read();
      if(stamp(c)!==stamp(current.control))invalidate();
    });
  });
  get('position').onclick=()=>position(true);
  // Only an active input followed by a real scroll may move the reading marker.
  let intent=false, gesture:Promise<number|undefined>|undefined;
  for(const ev of ['wheel','touchmove','keydown'])window.addEventListener(ev,e=>{
    if(e.isTrusted&&!panel.open)intent=true;
  },{passive:true});
  window.addEventListener('scroll',()=>{
    if(!inLesson()||!intent||panel.open||document.hidden||!current?.control.enabled||invalid)return;
    const mark=++motion,c=current.control;
    // Reserve one order per gesture, before delaying the write. Neither a
    // delayed callback nor a background tab may obtain a later order.
    if(!gesture){
      gesture=reserve(c).then(seq=>{
        if(current?.control===c)current={...current,control:{...c,serial:c.serial+1}};
        return seq;
      }).catch(e=>{error(e);return undefined});
    }
    const pendingOrder=gesture;
    setTimeout(async()=>{
      if(gesture!==pendingOrder)return;
      if(mark!==motion){if(document.hidden||invalid||panel.open)gesture=undefined;return}
      gesture=undefined;
      const seq=await pendingOrder;
      if(seq&&mark===motion&&intent&&!panel.open&&current&&stamp(c)===stamp(current.control)){
        intent=false;position(false,seq);
      }
    },320);
  },{passive:true});
  for(const k of anchors){
    const t=document.getElementById(k)?.closest('p')?.nextElementSibling;
    anchor.add(new Option(t?.matches('h2')?t.textContent??k:k==='opening'?'本章开头':k,k));
  }
  document.getElementById('notebook')!.hidden=false;
  get('open').textContent='正在检查本机记录';
  run(async()=>{
    current=await read();present();
    const {rows,control:c}=current;
    message(c.enabled?'已开启本机记录。笔记手动保存，草稿自动保存。':'记录已关闭，仅供本次使用。');
    if(!c.enabled)return;
    bind(rows);
    if(location.search)return;
    if(location.hash&&(chapter!=='s02'||(!workshop&&!/^#(learn|diagram)$/.test(location.hash))))return;
    const row=rows.find(r=>r.chapter===chapter&&r.kind==='reading'&&!r.copy&&!warnings(r).length);
    const hasTask=rows.some(r=>!r.copy&&compatible(r)&&['trial','challenge','source','compare'].includes(r.kind));
    if(navigation?.type==='reload'){
      resume(rows);
      if(!row||!refresh||row.data.view!=='learn')return;
    }else if(location.hash||(!row&&!hasTask))return;
    const dismiss=()=>{get('resume').hidden=get('skip').hidden=true};
    if(refresh&&row){
      if(document.readyState!=='complete')await new Promise(resolve=>window.addEventListener('load',resolve,{once:true}));
      await document.fonts.ready;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!intent&&!location.hash&&!invalid){
        void go(row);
        // A layout shift while the lazy island hydrates can move the article.
        const offset=Number(row.data.offset);
        const watch=new ResizeObserver(()=>{
          if(!intent&&!invalid&&!location.hash&&inLesson()&&
             Math.abs(document.getElementById(String(row.data.anchor))!.getBoundingClientRect().top-90+offset)>2)
            void go(row);
        });
        watch.observe(document.querySelector('.demo')!);
        setTimeout(()=>watch.disconnect(),1200);
      }}));
    }else{
      get('resume').hidden=get('skip').hidden=false;
      get('resume').onclick=()=>run(async()=>{
        await reconcile();dismiss();
        if(invalid)return;
        const latest=current?.rows??[];
        resume(latest);
        const row=latest.find(r=>compatible(r)&&r.kind==='reading'&&!r.copy);
        if(row&&row.data.view!=='learn'){
          const tabs=['learn','simulate','source','explore'];
          const to=tabs.indexOf(String(row.data.view));
          if(chapter!=='s02'){
            // The chapter island restores view and trial in the same render.
            requestAnimationFrame(()=>document.getElementById('choices')?.scrollIntoView());
          }else if(document.querySelector('.dispatch[data-ready=true]')){
            document.querySelectorAll<HTMLAnchorElement>('.views a')[to].click();
          }else{
            window.history.replaceState(null,'','#'+row.data.view);
            document.querySelector('.dispatch')?.scrollIntoView({block:'center'});
          }
        }else if(row)await go(row);
        else document.querySelector('.views')?.scrollIntoView();
      });
      get('skip').onclick=dismiss;
    }
  });
}
