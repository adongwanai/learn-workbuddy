type Loop={stop:string;turns:number;calls:number;history:number;groups:string[];text:string}
type Search={turns:number;search:number;via:number;loaded:string[];entries:number;role:string;output:string}

export function unitResult(loop:boolean,id:string,raw:unknown){
 const check=(actual:unknown,expected:unknown)=>{
   if(!expected||JSON.stringify(actual)!==JSON.stringify(expected))throw Error('mismatch')
 }
 if(loop){
   const x=raw as Loop
   const pending='我先查一下。'
   const oracle:Record<string,unknown[]> = {
     A:['final_answer',2,1,4,['A'],'项目叫星桥。'],B:['final_answer',1,0,2,[],pending],
     C:['max_turns',1,1,3,['A'],pending],D:['max_tokens',1,0,2,[],pending],
     E:['final_answer',2,2,4,['AB'],'项目叫星桥，另一份介绍第一章。']
   }
   check([x.stop,x.turns,x.calls,x.history,x.groups,x.text],oracle[id])
   return x.turns+' 轮 · 替身进入 '+x.calls+' 次 · 历史 '+x.history+' 条\n'+
     (x.groups.length?'同一条 user 消息交回 '+x.groups[0].split('').join('、'):'没有工具结果')+
     '\n'+x.stop+'　'+x.text
 }
 const x=raw as Search
 const mock='[MOCK] Generated image: readme_comparison.png (1024x1024)'
 const refused="Error: Schema for 'image_gen' not loaded. Call ToolSearch first."
 const oracle:Record<string,unknown[]> = {
   A:[3,1,1,['image_gen'],1,mock],B:[2,0,1,[],0,refused],C:[3,1,1,[],0,refused],
   D:[2,1,0,[],0,'Error: tool_names must be an array of tool name strings.'],
   E:[2,0,0,[],1,mock],F:[3,1,1,['image_gen'],0,"Error executing image_gen: mock_image_gen() missing 1 required positional argument: 'prompt'"]
 }
 check([x.turns,x.search,x.via,x.loaded,x.entries,x.output],oracle[id])
 check(x.role,'assistant')
 return x.turns+' 轮 · 搜索 '+x.search+' 次 · 延迟入口 '+x.via+' 次\n已加载 '+(x.loaded[0]||'0 项')+
   ' · 进入画图函数 '+x.entries+' 次\nassistant　'+x.output
}
