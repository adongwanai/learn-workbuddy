import {chapter} from './schema';
import {useEffect,useRef} from 'react';
import type {Row,Kind,Payload} from './schema';

export type Update={kind:Kind;data:Payload;append?:boolean};
export type Restore=(rows:Row[])=>void;
export function persist(...changes:Update[]){
  const detail:{changes:Update[];ack?:Promise<boolean>}={changes};
  window.dispatchEvent(new CustomEvent(chapter+':checkpoint',{detail}));
  return detail.ack??Promise.resolve(false);
}
// Late React islands request the last permitted checkpoint. A newer gesture
// always wins over a late database read.
export function useResume(apply:Restore){
  const callback=useRef(apply);
  callback.current=apply;
  useEffect(()=>{
    let edited=false;
    const touch=(e:Event)=>{if(e.isTrusted && (e.target as Element)?.closest?.('.dispatch,#workshop,.pilot'))edited=true};
    const receive=(e:Event)=>{if(!edited)callback.current((e as CustomEvent<Row[]>).detail)};
    for(const type of ['input','click'])document.addEventListener(type,touch,true);
    window.addEventListener(chapter+':resume',receive);
    const detail:{rows?:Row[]}={};
    window.dispatchEvent(new CustomEvent(chapter+':request',{detail}));
    if(detail.rows)callback.current(detail.rows);
    return ()=>{
      for(const type of ['input','click'])document.removeEventListener(type,touch,true);
      window.removeEventListener(chapter+':resume',receive);
    };
  },[]);
}
// Call once per semantic change. Timer frames, implicit mounts and restores
// do not create a record. The checkpoint contains no replayable action.
export function useCheckpoint(changes:()=>Update[],deps:unknown[],area:string,delay=170){
  const active=useRef(false);
  const generation=useRef(0);
  useEffect(()=>{
    function reset(){active.current=false;generation.current++}
    window.addEventListener(chapter+':reset',reset);
    function touch(e:Event){
      if(e.isTrusted && (e.target as Element)?.closest?.(area))active.current=true;
    }
    for(const type of ['input','click','change'])document.addEventListener(type,touch,true);
    return ()=>{window.removeEventListener(chapter+':reset',reset);for(const type of ['input','click','change'])document.removeEventListener(type,touch,true)};
  },[area]);
  useEffect(()=>{
    if(!active.current)return;
    const before=generation.current;
    const timer=setTimeout(()=>{if(before!==generation.current)return;const group=changes();if(group.length)void persist(...group)},delay);
    return ()=>clearTimeout(timer);
  },deps);
}
export function progress(area:string,anchor:string,fact:string,evidence=''):Update{
  return {kind:'progress',data:{area,anchor,fact,evidence}};
}
