import {useEffect,useState} from 'react';
import {Trophy,Medal} from 'lucide-react';
import {defaultPrizes} from './event.js';

const colors=['#f2b134','#ff4f58','#6fd3c0','#ffffff','#8d7bff','#ffd45e'];
// One orchestrated moment: a short confetti shower the first time the page opens in a session.
export function ConfettiBurst(){
 const [on,setOn]=useState(()=>{
  try{if(sessionStorage.getItem('mp-confetti'))return false;sessionStorage.setItem('mp-confetti','1')}catch{}
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 });
 useEffect(()=>{if(!on)return;const t=setTimeout(()=>setOn(false),6500);return()=>clearTimeout(t)},[on]);
 if(!on)return null;
 return <div className="confetti-burst" aria-hidden="true">{Array.from({length:44},(_,i)=>{
  const r=n=>((i*9301+n*49297)%233280)/233280;
  return <i key={i} style={{left:(r(1)*100)+'%',background:colors[i%colors.length],'--d':(r(2)*1.8).toFixed(2)+'s','--t':(3.4+r(3)*2.4).toFixed(2)+'s','--x':Math.round((r(4)-.5)*180)+'px','--r':Math.round(240+r(5)*600)+'deg',width:(6+r(6)*8)+'px',height:(10+r(7)*10)+'px',borderRadius:i%3?'2px':'50%'}}/>
 })}</div>
}

const places=[
 {n:1,label:'1st place',Icon:Trophy,cls:'gold'},
 {n:2,label:'2nd place',Icon:Medal,cls:'silver'},
 {n:3,label:'3rd place',Icon:Medal,cls:'bronze'}
];
export function Prizes({event}){
 const list=event.brand?.prizes||defaultPrizes;
 return <section id="prizes" className="prizes" aria-labelledby="prizes-title">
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
