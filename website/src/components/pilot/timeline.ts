import type {Flow,Four,Frame,Lane,Trial} from './model'

export type Snapshot = [phase:string, focus:Lane, values:Four, failed?:boolean]
export function timeline(rows:unknown[][], cases:Record<string,[string,string,Snapshot[]]>,
                         layout:(frame:Frame)=>Flow):Trial[]{
 let cursor=0
 const trials=Object.entries(cases).map(([id,[label,input,states]])=>{
   const frames=states.map(([phase,focus,values,failed],i)=>{
     const [at,,title,after,start,end,visible]=rows[cursor++]
     if(at!==id+String(i+1).padStart(2,'0')||typeof start!=='number'||typeof end!=='number'||!visible)
       throw Error('invalid event '+at)
     const text=String(after).replace(/[。；]$/,'')+'。'+String(visible)
     const frame:Frame={at:String(at),title:String(title),text,refs:[[start,end]],phase,focus,values,failed,
       decision:values[focus],stop:failed||phase==='policy'}
     frame.flow=layout(frame)
     if(!frame.flow.nodes.some(node=>node[0]===phase))throw Error('unmapped node '+at)
     return frame
   })
   return {id,name:id+' · '+label,input,frames}
 })
 if(cursor!==rows.length)throw Error('unmapped events')
 return trials
}

// The order comes from one observed branch. Never connect a handler that didn't run.
type Box = [name:string, lane?:Lane, value?:string]
export function recorded(rows:unknown[][], inputs:Record<string,[string,string]>,
  captions:Record<string,Box>, areas:Record<string,NonNullable<Flow['original']>>):Trial[]{
 const cases:Parameters<typeof timeline>[1]={}
 for(const [id,[name,input]] of Object.entries(inputs))cases[id]=[name,input,[]]
 const figures=new Map<string,string>()
 for(const row of rows){
   const [, , , , , , ,phase,focus,...rest]=row
   const event=String(row[0]), states=cases[event[0]]?.[2]
   const figure=rest.pop()
   if(typeof figure!=='string'||!Object.hasOwn(areas,figure))throw Error('unmapped diagram '+event)
   figures.set(event,figure)
   if(!states||typeof phase!=='string'||!Object.hasOwn(captions,phase)||rest.length!==5||
      !/^[0-3]$/.test(String(focus))||!rest.every(x=>typeof x==='string'&&x)||!/^([01])$/.test(String(rest[4])))
      throw Error('bad snapshot '+event)
   states.push([phase,Number(focus) as Lane,rest.slice(0,4) as Four,rest[4]==='1'])
 }
 for(const [id,[,,states]] of Object.entries(cases)){
   if(!states.length||states.length>12||new Set(states.map(s=>s[0])).size!==states.length)
     throw Error('bad branch '+id)
 }
 return timeline(rows,cases,f=>{
   const states=cases[f.at[0]][2],step=Number(f.at.slice(1))
   const count=states.length, cols=count<=4?count:count<=6||count===9?3:4
   const height=Math.ceil(count/cols), edges:Flow['edges']=[]
   const nodes:Flow['nodes']=[]
   states.forEach(([key,focus,values],i)=>{
     const row=Math.floor(i/cols), col=row%2?cols-1-i%cols:i%cols
     const x=Math.round((col+.5)*656/cols), y=Math.round((row+.5)*238/height)
     const [name,lane,fixed]=captions[key]
     if(i){
       const [,px,py]=nodes[i-1], sign=Math.sign(x-px)
       edges.push([key,sign?'M'+(px+73*sign)+' '+y+'H'+(x-76*sign):'M'+x+' '+(py+28)+'V'+(y-31),''])
     }
     nodes.push([key,x,y,name,i<step?fixed||values[lane??focus]:'待观察'])
   })
   return {original:areas[figures.get(f.at)!],nodes,edges}
 })
}
