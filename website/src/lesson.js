import {canCalculate,explain,loadEntry} from './loader.js';
let active;
async function mount(slot) {
  if (!canCalculate() || active || !slot) return;
  const control = active = new AbortController();
  const stop = () => control.abort();
  window.addEventListener('pagehide', stop);
  try {
    await loadEntry('lesson',AbortSignal.any([control.signal,AbortSignal.timeout(12000)]));
    watch.disconnect();
  } catch (e) {
    active = null;
    if (control.signal.aborted) return;
    const status = document.createElement('p');
    status.role = 'alert';
    status.textContent = explain(e)+'仍可继续推演。';
    const retry = document.createElement('button');
    retry.textContent = '重试加载实验';
    retry.onclick = () => { status.remove(); void mount(slot); };
    status.append(retry);
    slot.append(status);
  } finally { window.removeEventListener('pagehide',stop); }
}
const check = () => {
  const slot = document.getElementById('lab-slot');
  if (!slot?.querySelector('[role="alert"]')) void mount(slot);
};
const watch = new MutationObserver(check);
watch.observe(document.body,{childList:true,subtree:true});
check();
