// Kept private in the chapter bundle. A separate, local-only test harness
// exercises this exact transport before starting Python.
function isolate(program, input, bundle, signal, onStart) {
  const bytes = value => new TextEncoder().encode(JSON.stringify(value)).length;
  if (bytes(input)>1048576 || signal.aborted) return Promise.resolve({error:'input'});
  const frame=document.createElement('iframe');
  frame.hidden=true;
  frame.sandbox='allow-scripts';
  frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'wasm-unsafe-eval\'; worker-src blob:; connect-src \'none\'"><script>('+function(){
    onmessage=e=>{
      if(e.source!==parent || !e.ports[0])return;
      onmessage=null;
      const port=e.ports[0];
      try {
        const url=URL.createObjectURL(new Blob([e.data],{type:'text/javascript'}));
        const worker=new Worker(url);
        const stop=()=>{worker.terminate();URL.revokeObjectURL(url)};
        addEventListener('pagehide',stop,{once:true});
        worker.onmessage=event=>port.postMessage({value:event.data});
        worker.onerror=()=>port.postMessage({error:'worker'});
        port.onmessage=event=>{
          if(event.data===null){stop();port.postMessage({closed:true});port.close()}
          else worker.postMessage(event.data);
        };
        port.postMessage({ready:true});
      }catch{port.postMessage({error:'blocked'})}
    };
  }.toString()+')()<\/script>';
  return new Promise(resolve=>{
    const {port1:port,port2}=new MessageChannel();
    const t=performance.now();
    let timer, outcome, started=false, finished=false;
    function finish(value) {
      if(finished)return;
      finished=true;
      clearTimeout(timer);
      signal.removeEventListener('abort',abort);
      port.close();frame.remove();
      resolve({...value,started,ms:Math.round(performance.now()-t)});
    }
    function stop(value) {
      if(outcome || finished)return;
      outcome=value;clearTimeout(timer);port.postMessage(null);
      timer=setTimeout(()=>finish({error:'unconfirmed'}),1000);
    }
    const abort=()=>stop({error:'interrupted'});
    signal.addEventListener('abort',abort,{once:true});
    port.onmessage=({data})=>{
      if(data.closed && outcome)return finish({...outcome,terminated:true});
      if(outcome)return;
      if(data.error==='blocked')return finish({error:'blocked'});
      if(data.error)return stop({error:'worker'});
      if(data.ready) {
        clearTimeout(timer);
        timer=setTimeout(()=>stop({error:'timeout'}),5000);
        try{port.postMessage({input,bundle});started=true;onStart()}
        catch{stop({error:'resource'})}
        return;
      }
      stop(bytes(data.value)>262144?{error:'output'}:data.value);
    };
    frame.onload=()=>frame.contentWindow?.postMessage(program,'*',[port2]);
    timer=setTimeout(()=>stop({error:'not-ready'}),30000);
    document.body.append(frame);
  });
}

const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
async function prepare(signal,chapter) {
  const sources={}, bundle={};
  const failed=new AbortController();
  const group=AbortSignal.any([signal,failed.signal]);
  try {
    await Promise.all(Object.keys(spec.table).map(async name=>{
      if (chapter && name.endsWith('.py') && name!==chapter+'.py') return;
      const raw=await verified('/lab/'+name,group);
      if (/\.(js|py)$/.test(name)) sources[name]=decode(raw);
      else bundle[name]=raw;
    }));
  } finally { failed.abort(); }
  const program=[sources['pyodide.asm.js'],sources['pyodide.js'],
    'const program='+JSON.stringify(sources['s02.py'])+';',sources['worker.js']].join('\n');
  return {program,bundle};
}

// Fixed ASCII keys, integers, arrays, UTF-8 strings. Reject duplicate fields,
// alternate encodings and any trailing data by comparing canonical bytes.
function canonical(value){
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  if(value && typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
  return JSON.stringify(value);
}
const digest=data=>hash(new TextEncoder().encode(canonical(data)));
function expected(name){
  const error={'missing-read':'invalid_arguments','missing-write':'invalid_arguments',
    unknown:'unknown_tool',handler:'execution_error'}[name]??null;
  const message={invalid_arguments:'missing required argument(s): path',unknown_tool:'tool is not registered: read_notes',execution_error:'missing.md'};
  const count=(!error || name==='handler')?1:0;
  return {workers:['unknown','missing-write'].includes(name)?[]:[2],
    entered:[1,count],order:['A','B'],errors:[null,error],flagged:[null,error?true:null],
    contents:['仓库介绍',error?'Error ['+error+']: '+message[error]:'第一章']};
}
function checkWeb(name,r){
  const {workers,...rest}=expected(name);
  return r.origin==='null' && r.python==='3.13.2' &&
    canonical(r.result)===canonical({...rest,pool:{stage:'run',values:[workers[0]??0]}});
}
async function preview(name){
  const data={version:1,source:spec.source,origin:'lesson',case:name,calls:spec.cases[name]};
  return canonical({data,sha256:await digest(data)});
}
async function inspect(file){
  if(file.size>8192)throw Error('超过本实验的文件大小限制');
  const raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
  let value;
  try{value=JSON.parse(raw)}catch{throw Error('格式有误')}
  const {data,sha256}=value??{};
  if(!data||canonical({data,sha256})!==raw||typeof sha256!=='string'||
     Object.keys(data).sort().join()!=='observation,origin,source,version')throw Error('格式有误');
  if(sha256!==await digest(data))throw Error('摘要不符');
  if(data.version!==1||data.source!==spec.source)throw Error('版本不符');
  if(data.origin!=='local')throw Error('来源不符');
  const name=data.observation?.case;
  if(typeof name!=='string'||!Object.hasOwn(spec.cases,name))throw Error('未知案例');
  const sequences=name==='reverse'?['BA']:['handler','missing-read'].includes(name)?['AB','BA']:['AB'];
  if(!sequences.some(s=>canonical(data.observation)===canonical({case:name,...expected(name),finished:[...s],writes:0})))
    throw Error('结果与独立预期不符');
  return data.observation;
}

const labels={reverse:'双读 · B 先完成',normal:'双读 · A 先完成','missing-read':'读取 · 缺路径','missing-write':'写入 · 缺路径',unknown:'未登记的工具',handler:'读取 · 文件不存在'};
const ui=document.createElement('section');
ui.id='experiment';
ui.innerHTML='<h3>用 Python 核对这一步</h3>\
<p data-case></p><p>先猜一猜，B 会进入处理函数几次？网页用两段固定文字代替文件，逐项调用原章的分发函数。线程池上限由一道整数题算出。要观察谁先完成，请在本机运行。</p>\
<details><summary>在浏览器里算一次</summary>\
<p>首次运行需从本站加载约 12 MB。<a href="/runtime-notices.txt">运行包许可</a>。计算在此页的隔离环境中进行，不连接模型。</p>\
<label><input type="checkbox" data-auto> 下次展开时提前准备资源</label>\
<div class="row"><button data-prepare>仅准备</button><button class="dark" data-run>运行一次</button><button data-stop disabled>停止</button></div>\
<details><summary>输入、替身与版本</summary><pre data-params></pre></details></details>\
<p data-status role="status"></p><p data-saved class="dim"></p><details data-evidence hidden><summary>查看实际返回的 JSON</summary><pre data-out></pre></details>\
<details><summary>在本机观察真实的线程调度</summary>\
<p>只需 Python 3.9 或更高版本。全程离线，无需账号或 API Key。先预览这次要下载的数据，里面只有固定案例、版本、来源和摘要。</p>\
<button data-preview>预览输入</button><div data-download hidden><pre data-fields></pre>\
<div class="row"><a data-save download="input.json">下载 input.json</a><button data-package>下载本地实验包</button></div></div>\
<p>把实验包解压到空目录，把 input.json 放在 scripts 目录旁边。在这个空目录中打开终端，执行以下命令。</p>\
<pre>python3 -I -B scripts/dispatch_local.py --exchange</pre>\
<p>程序只在临时目录中读取两份示例文件。若提示文件已存在，请另存旧的 result.json。若两次读取无法交叠，请检查本机能否创建线程。</p>\
<p>导回后，比较 finished 和 order。前者记录分发完成顺序，后者记录结果列表顺序。双读实验让一个请求等待另一个，不能用它衡量读取速度。</p>\
<label>导回 result.json <input type="file" accept=".json" data-import></label>\
<p data-check role="status"></p><details data-file hidden><summary>核对本地结果的全部字段</summary><pre data-local></pre></details></details>';
const el=key=>ui.querySelector('[data-'+key+']');
const status=text=>el('status').textContent=text;
const describe=x=>JSON.stringify(x,null,2);
let selected,cache,op,url,revision=0,locked=false,runCount=0;
// Only the desktop candidates with separate lifecycle checks. The harness
// exercises other engines directly without changing the reader-facing gate.
const supported=canCalculate();
const fallback='可继续阅读、推演，或在本机运行。';
function update(){
  el('run').disabled=el('prepare').disabled=el('auto').disabled=!!op||locked||!supported;
  el('stop').disabled=!op;
  el('case').textContent='当前案例 · '+labels[selected];
  el('params').textContent=describe({calls:spec.cases[selected],expression:spec.expression,files:{'README.md':'仓库介绍','s01_agent_loop/README.md':'第一章'},source:spec.source,pyodide:'0.29.3'});
}
// Resume may arrive before React has committed the restored case.
const previous=new Map();
function restore(){
  const imported=previous.get('import');
  if(imported?.example===selected){
    el('check').textContent='上次导回 · '+labels[selected]+' · 外部结果，'+(imported.state==='finished'?'已保留摘要':'结果未知')+'。没有重新运行。';
  }
  const web=previous.get('web');
  if(web?.example===selected&&!op){
    status('上次 · '+labels[selected]+' · '+(web.state==='finished'?'已结束':web.state==='failed'?'未计算':'结果未知')+'。没有重新运行。');
  }
}
async function report(key,example,state,summary,origin='web'){
  if(key!==revision)return;
  const detail={example,state,summary,origin,ack:null};
  window.dispatchEvent(new CustomEvent('s02:observation',{detail}));
  const saved=await Promise.resolve(detail.ack).catch(()=>false);
  if(key!==revision)return;
  if(!saved)el('saved').textContent='这次操作只在当前页显示。';
  else el('saved').textContent='已在本机记录案例与状态。';
}
function select(slot,reset=false){
  if(!reset&&selected===slot.dataset.example)return;
  if(selected){
    op?.abort();
    el('saved').textContent=el('local').textContent=el('check').textContent='';
    el('file').open=false;el('file').hidden=true;
    el('evidence').hidden=true;el('evidence').open=false;el('out').textContent='';
    status(locked?'无法确认结果或回收，已停用。'+fallback:supported?'未计算。请先选择验证方式。':'未计算。这个环境缺少完整验证。'+fallback);
  }
  selected=slot.dataset.example;
  revision++;
  if(url)URL.revokeObjectURL(url);
  el('download').hidden=true;
  el('fields').textContent='';
  el('save').removeAttribute('href');
  update();restore();
}
async function start(run) {
  if(op||locked||!supported)return;
  const key=revision, name=selected, title=labels[name]+' · ';
  previous.delete('web');
  const control=op=new AbortController();
  const timer=setTimeout(()=>control.abort(),30000);
  el('evidence').hidden=true;el('evidence').open=false;
  update();status(title+'正在核对资源…');
  let attempted=false;
  try{
    cache??=await prepare(control.signal);
    if(control.signal.aborted||key!==revision)throw Error();
    clearTimeout(timer);
    if(!run){status(title+'资源已核对，未计算。');return}
    await report(key,name,'running','已请求计算，尚无结果');
    if(control.signal.aborted||key!==revision)throw Error();
    const value=await isolate(cache.program,{calls:spec.cases[name],expression:spec.expression},cache.bundle,
      control.signal,()=>{if(key!==revision)return;attempted=true;ui.dataset.runs=String(++runCount);status(title+'正在计算…')});
    ui.dataset.closed=String(!!value.terminated);
    if(!value.terminated||(!value.error&&!checkWeb(name,value)))locked=true;
    if(value.error||locked)throw Error();
    const r=value.result;
    const text=title+'网页 Python 实算 · '+(r.pool.values[0]?'线程池上限为 2':'按顺序分发')+
      '。B 进入处理函数 '+r.entered[1]+' 次，'+(r.errors[1]?'错误码为 '+r.errors[1]:'返回「'+r.contents[1]+'」')+'。';
    if(key===revision){
      status(text);
      el('out').textContent=describe(r);el('evidence').hidden=false;
    }
    await report(key,name,'finished',text);
  }catch(e){
    const text=title+(attempted?'结果未知。':'未计算。')+
      (locked?'无法确认结果或回收，已停用。':control.signal.aborted?'已停止或超时。':explain(e))+fallback;
    if(key===revision||locked)status(text);
    if(run)await report(key,name,attempted?'unknown':'failed',text);
    cache=null;
  }finally{control.abort();clearTimeout(timer);op=null;update();if(key!==revision&&!locked)restore()}
}
el('run').onclick=()=>start(true);
el('prepare').onclick=()=>start(false);
el('stop').onclick=()=>op?.abort();
ui.querySelector('details').ontoggle=e=>{if(e.target.open&&el('auto').checked&&!cache)start(false)};
addEventListener('pagehide',()=>{op?.abort();cache=null});
el('preview').onclick=async()=>{
  const key=revision, data=await preview(selected);
  if(key!==revision)return;
  if(url)URL.revokeObjectURL(url);
  el('fields').textContent=describe(JSON.parse(data));
  el('save').href=url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  el('download').hidden=false;
};
el('package').onclick=async()=>{
  const button=el('package');
  button.disabled=true;
  try{
    const bytes=await verified('/lab/s02.zip',AbortSignal.timeout(12000));
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([bytes],{type:'application/zip'}));
    link.download='s02.zip';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    el('check').textContent='已核对实验包。请按下方步骤在本机运行。';
  }catch(error){el('check').textContent=explain(error)}
  finally{button.disabled=false}
};
el('import').onchange=async event=>{
  const field=event.target,file=field.files[0];
  if(!file)return;
  const key=revision;
  previous.delete('import');
  field.disabled=true;
  el('local').textContent='';
  el('file').hidden=true;el('file').open=false;el('check').textContent='';
  try{
    const result=await inspect(file);
    if(key!==revision)return;
    if(result.case!==selected){
      el('check').textContent='文件属于「'+labels[result.case]+'」。请先切换到该案例，再导回。';
      return;
    }
    const summary=labels[result.case]+' · 外部结果与此例预期相符。完成顺序 '+result.finished.join(' → ')+'，返回顺序 '+result.order.join(' → ')+'。';
    el('check').textContent=summary+'只能核对内容，无法证明谁运行了程序。';
    el('local').textContent=describe(result);el('file').hidden=false;
    await report(key,result.case,'finished',summary,'import');
  }catch(e){if(key===revision)el('check').textContent='未导入。'+(e.message?.match(/^[\u4e00-\u9fff]+$/)?e.message:'文件格式有误')+'。'}
  finally{field.value='';field.disabled=false}
};
function bind(){
  const slot=document.getElementById('lab-slot');
  if(!slot)return;
  wait.disconnect();slot.append(ui);select(slot);
  new MutationObserver(()=>select(slot)).observe(slot,{attributes:true,attributeFilter:['data-example']});
  status(supported?'未计算。请先选择验证方式。':'未计算。这个环境缺少完整验证。'+fallback);
  addEventListener('s02:previous',e=>{
    const {example,state,branch}=e.detail;
    if(!Object.hasOwn(labels,example)||!['web','import'].includes(branch))return;
    previous.set(branch,{example,state});
    restore();
  });
  addEventListener('s02:reset',()=>{
    previous.clear();
    select(slot,true);
  });
  dispatchEvent(new Event('s02:lab-ready'));
}
const wait=new MutationObserver(bind);
wait.observe(document.body,{childList:true,subtree:true});bind();
