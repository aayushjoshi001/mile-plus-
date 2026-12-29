import {useEffect,useState,useRef} from 'react';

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
  {items.map(([name,desc,src],i)=><div key={name} className={'banner-frame shot-'+i+(src?' custom':'')+(i===state.active?(state.previous===-1?' current':' current entering'):i===state.previous?' leaving':'')} aria-hidden={i!==state.active}>
   <img src={src||'/'+name+'.webp'} fetchPriority={i===0?'high':'low'} alt={desc}/>
  </div>)}
 </div>
}
export function BannerControls({items,state}){
 return <div className="banner-controls">
  <div className="slides" role="group" aria-label="Banner photos">
   {items.length>1&&items.map(([name,desc],i)=><button key={name} aria-label={'Show banner '+(i+1)+' of '+items.length+'. '+desc} aria-pressed={state.active===i} onClick={()=>state.change(i,i<state.active)}><span/></button>)}
  </div>
 </div>
}

// Pixel bounds within the club's original Vol. 48 partner poster.
const partners=[
 ["People’s Choice Handicrafts",219,976,187,119,91],
 ["Synergy Meat Mart & Cold Stores",0,0,1678,937,110,"/synergy.png"],
 ["Mayo Takeaway",682,1006,202,82,121],
 ["Hair n Shanti Unisex Salon",207,1170,295,90,157],
 ["Sip and Drip Threads Nepal",600,1142,249,141,107],
 ["Chitwan Gym (CPFC)",0,0,300,300,84,"/partner-gym.webp"],
 ["Coffee O’ Clock Cafe & Roastery",0,0,300,300,84,"/partner-coffee.webp"],
 ["Clear Vision Optical House",0,0,300,300,84,"/partner-clearvision.webp"],
 ["Himalayan Chiya by Coffee O’ Clock",0,0,300,300,84,"/partner-chiya.webp"]
];
const albumPartners=[
 ['Boho Basic',0,0,300,300,84,'/partner-boho.webp'],
 ...partners
];
// Club-uploaded logos (from the admin Branding tab). When present they replace the built-in ones everywhere.
let brand=null;
export function setBrand(value){brand=value||null}
export const customBanners=()=>brand?.banners||[];
function CustomMarks({duplicate,list}){
 return <div className="marks" aria-hidden={duplicate}>
  {list.map(({id,name,w,h})=><span key={id} className="mark-clip standalone-mark" style={{width:Math.min(150,Math.max(64,Math.round(58*w/h))),aspectRatio:w+'/'+h}} role="img" aria-label={name}>
   <img alt="" src={'/api/art/'+id} width={w} height={h} draggable="false"/>
  </span>)}
 </div>
}
export function Marks({duplicate,all=false}){
 if(brand?.partners?.length)return <CustomMarks duplicate={duplicate} list={brand.partners}/>;
 return <div className="marks" aria-hidden={duplicate}>
  {(all?albumPartners:partners).map(([name,x,y,w,h,width,src])=><span key={name} className={src?'mark-clip standalone-mark':'mark-clip'} style={{width,aspectRatio:w+'/'+h}} role="img" aria-label={name}>
   {src?<img alt="" src={src} width={w} height={h} draggable="false"/>:<img alt="" src="/partners.webp" width="1080" height="1350" draggable="false" style={{width:100*1080/w+'%',left:-100*x/w+'%',top:-100*y/h+'%'}}/>}
  </span>)}
 </div>
}
export function Partners({blocked,frame=false}){
 const [paused,,reduced]=useMotion();
 return <section className={frame?'frame-partners':'partners'} aria-label={frame?'Sponsors and partners':'Gift partners'}>
  <div className="wrap partner-row">
   {!frame&&<h2 id="partner-title">Gift partners</h2>}
   <div className={'logo-window'+(reduced&&paused?' stationary':'')}>
    <div className="logo-track" style={{animationPlayState:paused||blocked?'paused':'running'}}>
     {[0,1,2,3].map(i=><Marks key={i} duplicate={i>0} all={frame}/>)}
    </div>
   </div>
  </div>
 </section>
}
