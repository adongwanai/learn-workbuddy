const supported=canCalculate();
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
    'const program='+JSON.stringify(sources[chapter+'.py'])+';',sources['pilot-worker.js']].join('\n');
  return {program,bundle};
}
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
// No code or bytes from a record or URL enter the worker.
export {supported};
export async function execute(chapter, name, controller, onStart){
  if(!supported||!Object.hasOwn(spec.cases,chapter)||!spec.cases[chapter].includes(name))throw Error('unsupported');
  const timer=setTimeout(()=>controller.abort('prepare-timeout'),30000);
  try{
    const {program,bundle}=await prepare(controller.signal,chapter);
    if(controller.signal.aborted)throw Error('interrupted');
    clearTimeout(timer);
    return await isolate(program,{case:name},bundle,controller.signal,onStart);
  } finally {
    clearTimeout(timer);
  }
}
