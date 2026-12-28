import {Marks} from './Movement.jsx';
import {races} from './event.js';
import {BadgeCheck,MapPin} from 'lucide-react';

export function Animal({km}){
 // Mirror the hand-drawn sides around the centre line of each crest.
 return <svg viewBox="-100 -100 200 200" className="animal" aria-hidden="true">
  <circle r="91" stroke="currentColor" fill="none" strokeWidth="2" strokeDasharray="1 6"/>
  <circle r="82" fill="currentColor"/>
  {[-1,1].map(d=><g transform={'scale('+d+' 1)'} key={d} fill="#131519" strokeLinejoin="round">
    {km===5?<><path d="M-1-61Q24-66 39-44Q65-64 86-30L80 8L61 45L37 35L21 6L12 70H-1Z"/>
      <path fill="currentColor" d="M43-36Q73-56 79-22L69 14L61 24L62-8L50 5Z M8-51L34-37L26-13L26-34Z M17-7L36-14L25 0Z"/>
      <path fill="white" d="M23 5Q37 29 53 30Q27 33 17 22Z M19-5L29-9L24-4Z"/>
      <path fill="currentColor" d="M0 15H11L0 18ZM0 27H9L0 30ZM0 40H8L0 43Z"/></>:km===10?<><path d="M-1-62L34-48Q69-88 74-60L61-28L47-20L42 18L28 33L31 59L18 72H-1Z"/>
      <path fill="currentColor" d="M42-43L68-63L57-35L48-32ZM7-50L35-41L31-10L25-37ZM22 7L42-5L30 21L15 26ZM6 56L24 48L19 60Z"/>
      <path fill="#fff" d="M16-14L39-20L29-8Z M0-35L13 31L0 38Z"/><path d="M0-52L5-24L0-28ZM23-14L34-17L28-12Z"/></>:<>
      <path d="M-1-69L34-58Q70-86 75-53L66-27L79 8L66 5L73 30L43 45L22 71H-1Z"/>
      <path fill="currentColor" d="M40-51Q71-75 66-37L54-28ZM2-61L36-49L17-44L47-36L24-30L50-24L14-7L8 15H-1L3-16L26-24L4-26L20-35L2-39Z M26 5L61-17L47 5L66 0L36 24L57 18L41 34Z"/>
      <path fill="white" d="M13-5L45-15L32 0L21 1ZM0 25L16 13Q45 23 25 45L5 43L0 37ZM0 48L19 53L12 60H0Z"/>
      <path d="M0 22L16 20L0 36ZM24-9L31-11L29-2Z"/></>}
  </g>)}
 </svg>
}
function Confetti(){
 return <div className="poppers" aria-hidden="true">{Array.from({length:62},(_,i)=><i key={i} style={{left:(i*47%101)+'%',background:['#fc364c','#fdd866','#07d5aa','#885ffc','#ff832d'][i%5],animationDelay:(i%12)*.065+'s','--drift':(i%2?-1:1)*(20+i%7*12)+'px'}}/>)}</div>
}
export function Beacon({entry,event,date,start,money}){
 const {distance,mode,status,name,prn,trace,fee,beacon}=entry;
 const live=mode==='live'&&status==='paid';
 const art=entry.artwork||distance;
 const animal=entry.category_name||races.find(r=>r.km===art)?.name;
 return <>
  <Confetti/>
  <div role="status" className="victory">Congratulations!<small>{live?'Your place is confirmed.':'Preview only · No live payment'}</small></div>
  <div className={'ticket-pass beacon tier-'+art}>
   <div className="bib-head pass-head"><b>MILE PLUS / CHITWAN</b><span><BadgeCheck size={16}/>{live?'Payment verified':'TEST ONLY'}</span></div>
   <div className="bib-art">{entry.beacon_image?<img className="beacon-artwork" src={"/api/art/"+entry.beacon_image} alt={animal+" artwork"}/>:<Animal km={art}/>}<div>{distance&&<strong className={String(distance).length>3?"long-km":""}>{distance}K</strong>}<b>{animal}</b></div></div>
   <div className="bib-name"><small>{live?'RACE BEACON':'SAMPLE BEACON'}</small><strong>{beacon?'#'+String(beacon).padStart(4,'0'):prn}</strong><b>{name}</b></div>
   <div className="bib-details">{date} · {start}<br/>{event.venue}</div>
   <div className="bib-logos"><small>Sponsors &amp; partners</small><Marks duplicate={false}/></div>
   <div className="reference">{money(fee)} · {prn}<br/>Transaction · {trace}</div>
  </div>
  <div className="pickup"><MapPin size={22}/><div><b>{live?'Collect your beacon':'Sample pickup details'}</b><p>{event.pickup?'Collect from '+event.pickup+'. Show this pass to the team.':'Mile Plus will announce the collection point here.'}</p></div></div>
 </>
}
