import type {Four,Frame,Lane,Trial} from './model'

type Step = [phase:string, lane:Lane, values:Four, reason:string, failed?:boolean]
export type Script = [id:string, name:string, input:string, steps:Step[]]

// One ordered trace supplies the animation, comparisons, and source ranges.
export function trials(rows:unknown[][], scripts:Script[]):Trial[]{
 let cursor=0
 const result=scripts.map(([id,name,input,steps])=>{
   const frames=steps.map(([phase,focus,values,reason,failed],i):Frame=>{
     const [at,before,title,after,a,b]=rows[cursor++]
     if(at!==id+String(i+1).padStart(2,'0')||typeof a!=='number'||typeof b!=='number')throw Error('event mismatch '+at)
     return {at:String(at),title:String(title),text:after+(String(after).endsWith('。')?'':'。')+reason,phase,focus,values,refs:[[a,b]],
       decision:values[focus],failed,stop:!!failed||phase==='check'||phase==='gate'}
   })
   return {id,name:id+' · '+name,input,frames}
 })
 if(cursor!==rows.length)throw Error('incomplete trace')
 return result
}
