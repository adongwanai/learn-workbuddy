import {useEffect,useRef,useState} from 'react';
export type View='learn'|'simulate'|'source'|'explore';
type Navigate=(view:View,n?:number,action?:HTMLButtonElement|'resume')=>void;
const names:View[]=['learn','simulate','source','explore'];
export function useNavigation(pause:()=>void){
  const [view,select]=useState<View>('learn');
  const [mount,setMount]=useState<HTMLElement|null>(null);
  const [line,setLine]=useState(0);
  const origin=useRef<{focus:HTMLElement;y:number}|undefined>(undefined);
  const current=useRef<View>('learn');
  const show=useRef<Navigate>(()=>{});
  useEffect(()=>{
    const nav=document.querySelector<HTMLElement>('.views')!;
    const lesson=document.getElementById('learn')!;
    const tabs=Array.from(nav.querySelectorAll('a'));
    setMount(document.getElementById('workshop'));
    let call:{button:HTMLButtonElement;y:number}|undefined;
    let frame=0;
    function activate(v:View,n=0){
      cancelAnimationFrame(frame);
      if(v!=='source')call=undefined;
      pause();
      current.current=v;select(v);setLine(n);
      lesson.hidden=v!=='learn';
      tabs.forEach((a,i)=>{if(names[i]===v)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
    }
    const change:Navigate=(v,n=0,action)=>{
      const y=scrollY;
      const resume=action==='resume'&&current.current==='source'&&v==='simulate'?call:undefined;
      if(current.current==='simulate'&&v==='source'&&action instanceof HTMLButtonElement){
        call={button:action,y};
      }
      const visible=nav.getBoundingClientRect().top;
      activate(v,n);
      window.dispatchEvent(new CustomEvent('s02:view',{detail:v}));
      const hash='#'+v+(n?'-L'+n:'');
      if(hash!==location.hash)history.pushState(null,'',hash);
      frame=requestAnimationFrame(()=>{
        if(resume?.button.isConnected&&resume.button.getClientRects().length){
          window.scrollTo({top:resume.y,behavior:'instant'});
          resume.button.focus({preventScroll:true});
          return;
        }
        if(v==='learn'&&origin.current){
          const old=origin.current;origin.current=undefined;
          window.scrollTo(0,old.y);old.focus.focus({preventScroll:true});return;
        }
        if(visible<60||visible>innerHeight-92||(v==='source'&&n))nav.scrollIntoView({block:'start'});
        else window.scrollTo(0,y);
      });
    };
    show.current=change;
    function click(e:MouseEvent){
      if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!(e.target instanceof Element))return;
      const a=e.target.closest('a');
      if(!a)return;
      const i=tabs.indexOf(a);
      if(i!==-1){e.preventDefault();change(names[i]);return}
      if(lesson.contains(a)&&a.pathname==='/zh/s02/source/'&&/^#L\d+$/.test(a.hash)){
        e.preventDefault();if(current.current==='learn')origin.current={focus:a,y:scrollY};change('source',Number(a.hash.slice(2)));return;
      }
      if(a.hash&&a.pathname===location.pathname&&a.origin===location.origin&&lesson.contains(document.getElementById(a.hash.slice(1)))){
        activate('learn');origin.current=undefined;
      }
    }
    function route(){
      call=undefined;
      const link=location.hash.slice(1).match(/^(learn|simulate|source|explore)(?:-L(\d+))?$/);
      if(link){
        activate(link[1] as View,Number(link[2])||0);
        frame=requestAnimationFrame(()=>nav.scrollIntoView({block:'start'}));
      }else if(current.current!=='learn')activate('learn');
    }
    function locate(e:Event){
      const n=Number((e as CustomEvent).detail.first);
      if(Number.isInteger(n)&&n>=1&&n<=607)change('source',n);
    }
    route();
    window.addEventListener('s02:line',locate);
    document.addEventListener('click',click);
    window.addEventListener('popstate',route);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('s02:line',locate);document.removeEventListener('click',click);window.removeEventListener('popstate',route)};
  },[]);
  const navigate:Navigate=(...args)=>show.current(...args);
  return {mount,view,line,show:navigate};
}
