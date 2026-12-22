function approvedOrigin() {
  const local = ['127.0.0.1','localhost'].includes(location.hostname);
  return window.isSecureContext && (local || location.protocol === 'https:');
}
function canCalculate() {
  const host = location.hostname;
  return approvedOrigin() && (['127.0.0.1','localhost'].includes(host) ||
    location.origin === 'https://learn-workbuddy.vercel.app') && /Macintosh/.test(navigator.userAgent) &&
    /\b(?:Headless)?Chrome\/159\./.test(navigator.userAgent) && !/\b(?:Edg|OPR|Vivaldi|YaBrowser|Brave|Arc)\//.test(navigator.userAgent) &&
    navigator.userAgentData?.brands?.some(b=>b.brand==='Google Chrome' && b.version==='159') === true &&
    !!crypto.subtle && 'Worker' in window;
}
function explain(error) {
  if (error?.message === 'login') return '此地址限制访问，请检查资源权限。';
  if (error?.message === 'invalid') return '文件与本版不符，已停止加载。';
  return '加载中断，请检查网络连接后重试。';
}
async function verified(path, signal) {
  if (!approvedOrigin() || !Object.hasOwn(allowedFiles,path)) throw Error('invalid');
  const [integrity,length,mime] = allowedFiles[path];
  const url = new URL(path, location.origin);
  const response = await fetch(url,{signal,method:'GET',mode:'same-origin',credentials:'same-origin',
    redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'});
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (response.status !== 200 || response.url !== url.href || response.redirected ||
      !mime.includes(type) || !response.body) {
    void response.body?.cancel().catch(()=>{});
    throw Error(response.status===401 ? 'login' : response.status===200 ? 'invalid' : 'network');
  }
  // Cap decoded bytes, even for compressed or chunked responses, before digesting.
  const reader = response.body.getReader();
  const bytes = new Uint8Array(length);
  let offset = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      if (value.length > length-offset) {
        void reader.cancel().catch(()=>{});
        throw Error('invalid');
      }
      bytes.set(value,offset);
      offset += value.length;
    }
  } finally { reader.releaseLock(); }
  if (offset !== length) throw Error('invalid');
  const raw = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if ('sha256-'+btoa(String.fromCharCode(...raw)) !== integrity) throw Error('invalid');
  signal.throwIfAborted();
  return bytes.buffer;
}
function decode(bytes) {
  return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}
