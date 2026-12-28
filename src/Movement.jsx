import {useEffect,useState,useRef} from 'react';
import {Pause,Play} from 'lucide-react';

function useMotion(){
 const query='(prefers-reduced-motion: reduce)';
 const [reduced,setReduced]=useState(()=>!!window.matchMedia?.(query).matches);
 const [override,setOverride]=useState(null);
 useEffect(()=>{
  const media=window.matchMedia?.(query);
  function changed(){setReduced(media.matches);setOverride(null)}
  media?.addEventListener?.('change',changed);
  return ()=>media?.removeEventListener?.('change',changed);
 },[]);
 const paused=override??reduced;
 return [paused,()=>setOverride(!paused),reduced];
}
function MotionButton({paused,toggle,label}){
 const title=(paused?'Play ':'Pause ')+label;
 return <button type="button" aria-label={title} title={title} className="motion-button" onClick={toggle}>
    {paused?<Play size={14} fill="currentColor"/>:<Pause size={14} fill="currentColor"/>}
 </button>
}

export function useSlideshow(count,blocked){
 const [paused,toggle]=useMotion();
 const [slide,setSlide]=useState({active:0,previous:-1,back:false});
 const touch=useRef(null);
 function change(index,back=false){
  setSlide(old=>old.active===index?old:{active:index,previous:old.active,back});
 }
 useEffect(()=>{
  if(paused||blocked)return;
  let timer;
  function schedule(){
   clearTimeout(timer);
   if(!document.hidden)timer=setTimeout(()=>change((slide.active+1)%count),6000);
  }
  schedule();
  document.addEventListener('visibilitychange',schedule);
  return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',schedule)};
 },[paused,blocked,slide,count]);
 const swipe={
  onTouchStart:e=>{touch.current=e.touches.length===1?e.touches[0]:null},
  onTouchEnd:e=>{
   const a=touch.current,b=e.changedTouches[0];touch.current=null;
   if(!a||!b)return;
   const dx=b.clientX-a.clientX;
   if(Math.abs(dx)>54&&Math.abs(dx)>Math.abs(b.clientY-a.clientY)*1.6)
    change((slide.active+(dx<0?1:count-1))%count,dx>0);
  }
 };
 return {...slide,change,swipe,paused,toggle};
}

export function BannerImages({items,state}){
 return <div className={'banner-rail'+(state.back?' backwards':'')} aria-live="off">
  {items.map(([name,desc],i)=><div key={name} className={'banner-frame shot-'+i+(i===state.active?(state.previous===-1?' current':' current entering'):i===state.previous?' leaving':'')} aria-hidden={i!==state.active}>
   <img src={'/'+name+'.webp'} fetchPriority={i===0?'high':'low'} alt={desc}/>
  </div>)}
 </div>
}
export function BannerControls({items,state}){
 return <div className="banner-controls">
  <div className="slides" role="group" aria-label="Banner photos">
   {items.map(([name,desc],i)=><button key={name} aria-label={'Show banner '+(i+1)+' of '+items.length+'. '+desc} aria-pressed={state.active===i} onClick={()=>state.change(i,i<state.active)}><span/></button>)}
  </div>
  <MotionButton paused={state.paused} toggle={state.toggle} label="banner slideshow"/>
 </div>
}

// Pixel bounds within the club's original Vol. 48 partner poster.
const partners=[
 ["People’s Choice Handicrafts",219,976,187,119,91],
 ["Synergy Meat Mart & Cold Stores",0,0,1678,937,110,"/synergy.png"],
 ["Mayo Takeaway",682,1006,202,82,121],
 ["Hair n Shanti Unisex Salon",207,1170,295,90,157],
 ["Sip and Drip Threads Nepal",600,1142,249,141,107]
];
const albumPartners=[
 ['Boho Basic',327,278,448,182,126],
 ['Clear Vision Optical',433,622,233,188,76],
 ...partners
];
export function Marks({duplicate,all=false}){
 return <div className="marks" aria-hidden={duplicate}>
  {(all?albumPartners:partners).map(([name,x,y,w,h,width,src])=><span key={name} className={src?'mark-clip standalone-mark':'mark-clip'} style={{width,aspectRatio:w+'/'+h}} role="img" aria-label={name}>
   {src?<img alt="" src={src} width={w} height={h} draggable="false"/>:<img alt="" src="/partners.webp" width="1080" height="1350" draggable="false" style={{width:100*1080/w+'%',left:-100*x/w+'%',top:-100*y/h+'%'}}/>}
  </span>)}
 </div>
}
export function Partners({blocked,frame=false}){
 const [paused,toggle,reduced]=useMotion();
 return <section className={frame?'frame-partners':'partners'} aria-label={frame?'Sponsors and partners':'Gift partners'}>
  <div className="wrap partner-row">
   {!frame&&<h2 id="partner-title">Gift partners</h2>}
   <div className={'logo-window'+(reduced&&paused?' stationary':'')}>
    <div className="logo-track" style={{animationPlayState:paused||blocked?'paused':'running'}}>
     {[0,1,2,3].map(i=><Marks key={i} duplicate={i>0} all={frame}/>)}
    </div>
   </div>
   <MotionButton paused={paused} toggle={toggle} label="partner logos"/>
  </div>
 </section>
}
