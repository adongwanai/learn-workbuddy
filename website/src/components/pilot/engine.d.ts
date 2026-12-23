export const supported:boolean
export function execute(chapter:string,name:string,control:AbortController,started:()=>void):Promise<{
  started:boolean;terminated?:boolean;error?:string;result?:unknown;ms:number;python?:string
}>
