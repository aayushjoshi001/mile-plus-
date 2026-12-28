import {useEffect,useRef,useState} from 'react';
import {Trophy,Medal} from 'lucide-react';
import {defaultPrizes} from './event.js';

const colors=['#f2b134','#ff4f58','#4fc3ad','#ffffff','#8d7bff','#ffd45e','#ff8fb1'];
// Poppers that keep drifting down behind the page for as long as the Celebration theme is live.
export function ConfettiRain(){
 const [on]=useState(()=>!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
 if(!on)return null;
 return <div className="confetti-rain" aria-hidden="true">{Array.from({length:26},(_,i)=>{
  const r=n=>(((i+3)*9301+n*49297)%233280)/233280;
  const t=7+r(3)*7;
  const shape=i%4;
  return <i key={i} className={'pc s'+shape} style={{left:(r(1)*100)+'%',background:shape===3?'transparent':colors[i%colors.length],color:colors[(i+2)%colors.length],'--d':'-'+(r(2)*t).toFixed(2)+'s','--t':t.toFixed(2)+'s','--x':Math.round((r(4)-.5)*220)+'px','--r':Math.round(360+r(5)*720)+'deg','--w':(6+r(6)*7)+'px','--h':(9+r(7)*9)+'px','--f':(1.4+r(8)*2).toFixed(2)+'s'}}/>
 })}</div>
}

const places=[
 {n:1,label:'1st place',Icon:Trophy,cls:'gold'},
 {n:2,label:'2nd place',Icon:Medal,cls:'silver'},
 {n:3,label:'3rd place',Icon:Medal,cls:'bronze'}
];
export function Prizes({event,onReach}){
 const list=event.brand?.prizes||defaultPrizes;
 const ref=useRef(null),fired=useRef(false);
 useEffect(()=>{
  if(!onReach||!ref.current||!('IntersectionObserver' in window))return;
  const o=new IntersectionObserver(([e])=>{if(e.isIntersecting&&!fired.current){fired.current=true;onReach()}},{threshold:.4});
  o.observe(ref.current);return()=>o.disconnect();
 },[onReach]);
 return <section id="prizes" ref={ref} className="prizes" aria-labelledby="prizes-title">
  <div className="wrap">
   <div className="section-heading"><h2 id="prizes-title">Podium prizes</h2></div>
   <p className="prizes-intro">The first three runners across the finish line take these home. Every finisher gets a T-shirt, race beacon and medal.</p>
   <ol className="podium">
    {places.map(({n,label,Icon,cls})=><li key={n} className={'step '+cls+' p'+n}>
     <div className="step-card">
      <span className="step-badge"><Icon size={n===1?34:28}/></span>
      <b className="step-place">{label}</b>
      <strong className="step-reward">{list[n-1].reward}</strong>
      {list[n-1].note&&<p>{list[n-1].note}</p>}
     </div>
     <div className="step-block" aria-hidden="true"><span>{n}</span></div>
    </li>)}
   </ol>
  </div>
 </section>
}

const big=['#f2b134','#ff4f58','#4fc3ad','#ffffff','#8d7bff','#ffd45e','#ff8fb1','#3aa0ff'];
// A short show, not just confetti: corner cannons with streamers and stars, then three fireworks, then falling glitter.
export function PopperBurst({onEnd}){
 useEffect(()=>{const t=setTimeout(()=>onEnd?.(),8200);return()=>clearTimeout(t)},[onEnd]);
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return null;
 const W=window.innerWidth,H=window.innerHeight,pieces=[];
 const R=(k,n)=>(((k+7)*7919+n*104729)%233280)/233280;
 // 1. cannons with paper, stars and hearts
 for(let side=0;side<2;side++)for(let i=0;i<12;i++){
  const k=side*12+i,r=n=>R(k,n),dir=side?-1:1,spread=.25+r(1)*.75;
  const dx=dir*(60+spread*Math.min(W*.4,480)),dy=Math.min(H*(.25+r(2)*.3),480),kind=k%7;
  pieces.push(<i key={'c'+k} className={'bp b'+(kind%4===3?3:kind%3)+(kind===4?' star':kind===5?' heart':'')} style={{[side?'right':'left']:'-6px',background:kind>=4?'transparent':kind===3?'transparent':big[k%big.length],color:big[(k+3)%big.length],'--dx':Math.round(dx)+'px','--dy':Math.round(dy)+'px','--fx':Math.round(dx*1.25+dir*(r(3)-.3)*140)+'px','--rot':Math.round(500+r(4)*900)+'deg','--w':(6+r(5)*6)+'px','--h':(9+r(6)*8)+'px','--t':(2.6+r(7)*2.2).toFixed(2)+'s','--d':(r(8)*.22).toFixed(2)+'s'}}>{kind===4?'★':kind===5?'♥':null}</i>)
 }
 // 3. rockets fly up from the bottom and crack open just below the top bar
 const topBar=document.querySelector('header')?.getBoundingClientRect().bottom||70,burstY=Math.round(topBar+Math.min(90,H*.14)),rise=Math.max(200,H-burstY),flight=1.15;
 const rockets=[[.14,.5,0],[.36,.95,1],[.64,.75,2],[.86,1.2,0],[.5,1.55,1]];
 const pal=[['#ffd45e','#fff3c4'],['#ff4f58','#ffb3b8'],['#4fc3ad','#c9f3ea']];
 rockets.forEach(([fx,at,ci],f)=>{
  const col=pal[ci],x=Math.round(W*fx),sway=Math.round((f%2?1:-1)*(10+f*3));
  pieces.push(<b key={'rk'+f} className="rocket" style={{left:x+'px','--rise':rise+'px','--sx':sway+'px','--d':at+'s','--fl':flight+'s'}}/>);
  const t=(at+flight).toFixed(2);
  pieces.push(<b key={'fl'+f} className="fw-flash" style={{left:x+sway+'px',top:burstY+'px','--d':t+'s'}}/>);
  pieces.push(<b key={'ring'+f} className="fw-ring" style={{left:x+sway+'px',top:burstY+'px','--d':t+'s',borderColor:col[0]}}/>);
  for(let i=0;i<28;i++){
   const k=500+f*40+i,an=i/28*Math.PI*2+R(k,1)*.2,dist=Math.min(W,H)*(.15+R(k,2)*.12)*(i%2?1:.66);
   pieces.push(<i key={'f'+k} className="fw" style={{left:x+sway+'px',top:burstY+'px',color:i%3?col[0]:col[1],background:i%3?col[0]:col[1],'--dx':Math.round(Math.cos(an)*dist)+'px','--dy':Math.round(Math.sin(an)*dist)+'px','--d':(Number(t)+R(k,3)*.06).toFixed(2)+'s'}}/>)
  }
 });
 // 4. glitter that keeps falling after the show
 for(let i=0;i<14;i++){
  const k=700+i,r=n=>R(k,n);
  pieces.push(<i key={'g'+k} className="glit" style={{left:(r(1)*100)+'%',background:i%3?'#ffd45e':'#fff','--x':Math.round((r(2)-.5)*120)+'px','--t':(3.2+r(3)*2.6).toFixed(2)+'s','--d':(1.6+r(4)*2.4).toFixed(2)+'s'}}/>)
 }
 return <div className="popper-burst" aria-hidden="true"><b className="pop-flash l"/><b className="pop-flash r"/>{pieces}</div>
}

// Opens once per visit on the home page, or for anyone arriving from Instagram. ?welcome=1 always opens it.
// Read on load, because sign-in removes its own values from the address. Those and direct links go straight in.
const plainHome=(()=>{
 try{
  const q=new URLSearchParams(location.search);
  return ['','#overview'].includes(location.hash)&&!['code','error','error_code','phone'].some(k=>q.has(k));
 }catch{return false}
})();
export function fromInstagram(){
 try{
  const q=new URLSearchParams(location.search);
  if(q.get('welcome')==='1')return true;
  const src=(q.get('from')||q.get('utm_source')||q.get('ref')||'').toLowerCase();
  return /insta|^ig$/.test(src)||/instagram\.com/i.test(document.referrer)||/Instagram/i.test(navigator.userAgent);
 }catch{return false}
}
export function Welcome({event,onOpen}){
 const [open,setOpen]=useState(()=>{
  try{if(!plainHome&&!fromInstagram())return false;if(new URLSearchParams(location.search).get('welcome')!=='1'&&sessionStorage.getItem('mp-welcome'))return false;sessionStorage.setItem('mp-welcome','1')}catch{return false}
  return true;
 });
 const year=/(\d+)\s*(st|nd|rd|th)\b/i.exec(event.title+' '+event.subtitle);
 const go=()=>{setOpen(false);onOpen?.()};
 useEffect(()=>{if(open)onOpen?.()},[open]);
 useEffect(()=>{if(!open)return;const k=e=>e.key==='Escape'&&go();addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[open]);
 if(!open)return null;
 return <div className="welcome" role="dialog" aria-modal="true" aria-label="Anniversary welcome">
  <div className="welcome-rays" aria-hidden="true"/>
  <div className="welcome-card">
   <div className="welcome-logo"><span className="ring r1"/><span className="ring r2"/><img src="/mile-plus.jpg" alt="Mile Plus Run Club" width="220" height="220"/></div>
   <p className="welcome-kicker">Mile Plus Run Club</p>
   <h2 className="welcome-title">Happy {year?<>{year[1]}<sup>{year[2].toLowerCase()}</sup> </>:null}Anniversary!</h2>
   <p className="welcome-wish">One year of early mornings, tired legs and big smiles. Thank you for running with us. Here is to every mile still ahead, together.</p>
   <button className="primary welcome-go" onClick={go}>Join the celebration</button>
  </div>
 </div>
}
