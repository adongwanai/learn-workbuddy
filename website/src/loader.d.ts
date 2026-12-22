export function canCalculate():boolean;
export function explain(error:unknown):string;
export function sourceText(path:string,signal:AbortSignal):Promise<string>;
export function loadEntry(name:'engine',signal:AbortSignal):Promise<typeof import('./components/pilot/engine.js')>;
