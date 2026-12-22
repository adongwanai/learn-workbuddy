export type Range = [number, number]
export type Lane = 0 | 1 | 2 | 3
export type Four = [string,string,string,string]
export type Flow = {
  nodes:[id:string,x:number,y:number,name:string,value:string][]
  edges:[id:string,path:string,label:string][]
  original:[number,number,number,number] | null
}
export type Frame = {
  flow?:Flow
  at:string; title:string; text:string; refs:Range[]; values:Four
  focus:Lane; decision?:string; stop?:boolean; failed?:boolean
  phase?:string; size?:number; layers?:string[]
  trace?:{id:string; node:string; paths:string[]; figure:number; reset:boolean}
}
export type Trial = {id:string; name:string; input:string; frames:Frame[]; labels?:Four; group?:string}
export type Quiz = {prompt:string; options:string[]; correct:number; hint:string; why:string}
export type Chapter = {
  sheet?:[number,number]; extra?:[string,string][]; key:'s01'|'s03'|'s04'|'s05'|'s06'|'s07'|'s08'|'s09'|'s10'|'s11'|'s12'|'s13'|'s14'|'s15'|'s16'|'s17'|'s18'|'s19'|'s20'|'s21'|'s22'|'s23'|'s24'; title:string; group:string; subtitle:string; question:string; mechanism:string
  path:string; figure:string; labels:Four; diagram:string; boundary:string
  trials:Trial[]; questions:Quiz[]; task:string; check:string; next:string
}
export const views = {learn:'学习',simulate:'模拟',source:'源码',explore:'深入探索'}
export type View = keyof typeof views
export type Place = {id:string; step:number; view:View; line:number; lane:Lane}
export const initial = (d:Chapter):Place => ({
  id:d.trials[0].id,step:0,view:'learn',line:d.trials[0].frames[0].refs[0][0],lane:d.trials[0].frames[0].focus
})
export function parse(hash:string,d:Chapter,total:number):Place|null {
  const [tab,chapter,id,n,lane,line,...rest]=hash.replace(/^#/,'').split('/')
  if(!Object.hasOwn(views,tab))return null
  const view=tab as View
  if(chapter===undefined)return {...initial(d),view}
  if(chapter!==d.key||rest.length||!/^\d{1,4}$/.test(n)||!/^\d{1,4}$/.test(line)||!/^[0-3]$/.test(lane))return null
  const trial=d.trials.find(t=>t.id===id)
  if(!trial?.frames[+n-1]||+line<1||+line>total)return null
  return {id,step:+n-1,line:+line,view,lane:+lane as Lane}
}
export function locator(p:Place,d:Chapter){
  return '#'+[p.view,d.key,p.id,p.step+1,p.lane,p.line].join('/')
}
export function validate(d:Chapter,total:number){
  const ids=new Set<string>()
  for(const t of d.trials){
    if(!/^[A-Za-z0-9_-]+$/.test(t.id)||ids.has(t.id)||!t.frames.length)throw Error('invalid trial '+t.id)
    ids.add(t.id)
    for(const f of t.frames){
      if(!f.refs.length||f.refs.some(([a,b])=>a<1||b<a||b>total))throw Error('invalid source '+f.at)
    }
  }
}
