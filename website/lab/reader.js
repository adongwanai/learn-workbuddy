export {canCalculate,explain};
export async function sourceText(path, signal) {
  return decode(await verified(path, AbortSignal.any([signal,AbortSignal.timeout(12000)])));
}
export async function loadEntry(name, signal) {
  if (!canCalculate() || !['lesson','engine'].includes(name)) throw Error('invalid');
  const bytes = await verified('/lab/'+name+'.js',signal);
  decode(bytes);
  // Import only the checked buffer. Importing a network URL would fetch it again.
  const url = URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
  try { return await import(/* @vite-ignore */ url); }
  finally { URL.revokeObjectURL(url); }
}
