// Appended only to the verified, in-memory Pyodide loader.
self.onmessage=async ({data:{bundle,input}})=>{
  self.onmessage=null;
  self.fetch=async url=>{
    const name=String(url).split('/').pop();
    if(!Object.hasOwn(bundle,name))throw Error('unlisted');
    return new Response(bundle[name],{headers:{'Content-Type':name.endsWith('.wasm')?'application/wasm':'application/octet-stream'}});
  };
  try{
    const start=performance.now();
    const py=await loadPyodide({indexURL:'https://assets.invalid/'});
    const ready=performance.now();
    py.runPython(program);
    py.globals.set('packet',JSON.stringify(input));
    const result=JSON.parse(py.runPython('json.dumps(combined(json.loads(packet)))'));
    const done=performance.now();
    postMessage({result,init:Math.round(ready-start),compute:Math.round(done-ready),
      linear:py._module?.HEAP8?.buffer?.byteLength,origin:self.origin,python:py.runPython('sys.version.split()[0]')});
  }catch{postMessage({error:'calculation'})}
};
