import {BadgeCheck,Check,Download,MapPin} from 'lucide-react';
import {entryLabel,categoryColor} from './event.js';

const money=v=>'NPR '+Number(v).toLocaleString('en-US');
const includesOf=e=>(e.category_includes||'').split('\n').map(x=>x.trim()).filter(Boolean);
const paidOn=e=>e.paid_at?new Date(e.paid_at).toLocaleString('en-GB',{timeZone:'Asia/Kathmandu',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+' NPT':'';

// Rows shown on the ticket and in the downloaded image.
export function ticketRows(entry,event,date,start){
 return [
  ['Runner',entry.name],
  ['Category',entryLabel(entry)],
  ['Amount paid',money(entry.fee)],
  ...(paidOn(entry)?[['Paid on',paidOn(entry)]]:[]),
  ...(entry.trace?[['Transaction ID',entry.trace]]:[]),
  ['Race day',date+' · '+start],
  ['Venue',event.venue],
  ...(entry.beacon?[['Beacon','#'+String(entry.beacon).padStart(4,'0')]]:[]),
  ...(event.pickup?[['Collect beacon',event.pickup]]:[])
 ];
}

function wrap(ctx,text,width){
 const words=String(text).split(/\s+/),lines=[];let line='';
 for(const w of words){const t=line?line+' '+w:w;if(ctx.measureText(t).width>width&&line){lines.push(line);line=w}else line=t}
 if(line)lines.push(line);return lines;
}
function loadImage(src){return new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src=src})}

// Draws the ticket as one PNG the runner keeps on their phone.
export async function drawTicket(entry,event,date,start,color){
 await document.fonts?.ready;
 const W=1080,P=64,rows=ticketRows(entry,event,date,start),inc=includesOf(entry),live=entry.mode==='live';
 const art=entry.beacon_image?await loadImage('/api/art/'+entry.beacon_image):null;
 const c=document.createElement('canvas'),ctx=c.getContext('2d');
 const display='Anton, Impact, "Arial Narrow", sans-serif',body='DM Sans, Arial, sans-serif';
 // First pass measures the height; second pass draws.
 let H=0;
 for(const draw of [false,true]){
  if(draw){c.width=W;c.height=H;ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H)}
  let y=0;
  const band=300;
  if(draw){ctx.fillStyle=color;ctx.fillRect(0,0,W,band);ctx.fillStyle='#00000026';ctx.fillRect(0,band-10,W,10)}
  if(draw){ctx.fillStyle='#ffffffcc';ctx.font='700 30px '+body;ctx.textBaseline='alphabetic';ctx.fillText('MILE PLUS RUN CLUB · '+event.venue.toUpperCase(),P,92);
   ctx.fillStyle='#fff';ctx.font='96px '+display;ctx.fillText(live?'CONGRATULATIONS!':'TEST TICKET',P,200);
   ctx.font='600 34px '+body;ctx.fillText(live?'Your place is confirmed.':'Practice ticket. Not valid for the race.',P,252);
   // Approved seal
   const cx=W-P-70,cy=110;ctx.beginPath();ctx.arc(cx,cy,64,0,7);ctx.fillStyle='#fff';ctx.fill();
   ctx.beginPath();ctx.arc(cx,cy,52,0,7);ctx.fillStyle='#15803d';ctx.fill();
   ctx.strokeStyle='#fff';ctx.lineWidth=14;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(cx-24,cy+2);ctx.lineTo(cx-6,cy+22);ctx.lineTo(cx+28,cy-20);ctx.stroke();
   ctx.fillStyle='#fff';ctx.font='800 22px '+body;ctx.textAlign='center';ctx.fillText('APPROVED',cx,cy+100);ctx.textAlign='left'}
  y=band+60;
  if(art){const h=420,w=Math.min(W-2*P,art.width*h/art.height);if(draw)ctx.drawImage(art,(W-w)/2,y,w,h);y+=h+50}
  // Code
  if(draw){ctx.fillStyle='#161616';ctx.font='700 28px '+body;ctx.fillText('YOUR CODE',P,y+20)}
  y+=40;
  if(draw){ctx.fillStyle='#f4f4f4';ctx.beginPath();ctx.roundRect(P,y,W-2*P,150,24);ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=6;ctx.stroke();
   ctx.fillStyle=color;ctx.font='104px '+display;ctx.textAlign='center';ctx.fillText(entry.prn,W/2,y+112);ctx.textAlign='left'}
  y+=150+56;
  // Details
  for(const [k,v] of rows){
   if(draw){ctx.font='700 24px '+body}
   ctx.font='600 36px '+body;const lines=wrap(ctx,v,W-2*P-300);
   if(draw){ctx.fillStyle='#6b7280';ctx.font='700 24px '+body;ctx.fillText(k.toUpperCase(),P,y+34);ctx.fillStyle='#161616';ctx.font='600 36px '+body;lines.forEach((l,i)=>ctx.fillText(l,P+300,y+36+i*46))}
   const h=Math.max(1,lines.length)*46+26;
   if(draw){ctx.fillStyle='#e5e7eb';ctx.fillRect(P,y+h-8,W-2*P,2)}
   y+=h;
  }
  if(inc.length){
   y+=36;if(draw){ctx.fillStyle='#161616';ctx.font='700 28px '+body;ctx.fillText('INCLUDED IN YOUR ENTRY',P,y+8)}
   y+=34;
   for(const line of inc){if(draw){ctx.fillStyle='#15803d';ctx.font='800 36px '+body;ctx.fillText('✓',P,y+30);ctx.fillStyle='#161616';ctx.font='600 36px '+body;ctx.fillText(line,P+56,y+30)}y+=54}
  }
  y+=40;
  if(draw){ctx.fillStyle='#6b7280';ctx.font='600 26px '+body;ctx.fillText('Show this ticket at beacon pickup. Keep your code safe.',P,y+10)}
  y+=70;
  if(!draw)H=y;
 }
 return c;
}

export function ApprovedTicket({entry,event,date,start,onClose,save}){
 const live=entry.mode==='live',color=categoryColor(event,entry.category_id),inc=includesOf(entry);
 async function download(){
  const c=await drawTicket(entry,event,date,start,color);
  c.toBlob(b=>save(b,'image/png','mile-plus-ticket-'+entry.prn+'.png'),'image/png');
 }
 return <div className="approved" style={{'--category-color':color}}>
  <div className="approved-card">
   <div className="approved-band">
    <div><small>Mile Plus Run Club · {event.venue}</small><h3>{live?'Congratulations!':'Test ticket'}</h3><p>{live?'Your place is confirmed.':'Practice ticket. Not valid for the race.'}</p></div>
    <span className="approved-seal"><i><Check size={30} strokeWidth={3.6}/></i>{live?'Approved':'Test'}</span>
   </div>
   <div className="approved-body">
    {entry.beacon_image&&<img className="approved-art" src={'/api/art/'+entry.beacon_image} alt=""/>}
    <div className="approved-code"><small>Your code</small><strong>{entry.prn}</strong></div>
    <dl className="ticket-facts approved-facts">{ticketRows(entry,event,date,start).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {!!inc.length&&<div className="approved-inc"><b>Included in your entry</b><ul>{inc.map((l,i)=><li key={i}><Check size={18} strokeWidth={3}/>{l}</li>)}</ul></div>}
    <p className="approved-foot">Show this ticket at beacon pickup. Keep your code safe.</p>
   </div>
  </div>
  <button className="button full primary" onClick={download}><Download size={18}/> Download ticket</button>
  <button className="button full outline" onClick={onClose}>Done</button>
 </div>
}
