import {Details,CategoryEditor,categoryData,CategoryFilter} from './Categories.jsx';
import {Review,Notifications} from './Reviews.jsx';
import {Animal} from './Beacon.jsx';
import {ApprovedTicket} from './Approved.jsx';
import {connect,runnerHeaders,logout} from './RunnerAuth.jsx';
import {AccountButton,Profile} from './Profile.jsx';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import QRCode from 'qrcode';
import {Albums,AlbumDetails,AlbumManager,volumeInfo,presentVolume} from './Albums.jsx';
import {archive} from './archive.js';
import {Partners,BannerImages,BannerControls,useSlideshow,setBrand} from './Movement.jsx';
import {Branding} from './Branding.jsx';
import {ConfettiRain,Prizes,PopperBurst,Welcome} from './Celebrate.jsx';
import {PersonalCheckout,Payments} from './Personal.jsx';
import {CalendarDays, MapPin, Ticket, Menu, X, Share2, Clock3, Download, Link2, Check,
  Plus, RefreshCw, Settings2, LoaderCircle, BadgeCheck, QrCode, CalendarPlus,
  ListFilter, Printer, Timer, ChevronRight, Play, Images, ShieldCheck, Compass, ChevronDown, ChevronLeft, Clapperboard, TriangleAlert, Wallet} from 'lucide-react';
import {ticketLimit,artUrl,defaults,categories,categoryColor,inkOn,artIndex,titleFor,entryLabel,reelSource,isOpen} from './event.js';

const $=document.getElementById('app');
const nav=[['overview','Overview'],['distances','Categories'],['prizes','Prizes'],['race-day','Race day'],['albums','Albums'],['faq','FAQs']];
const money=fee=>'NPR '+Number(fee).toLocaleString('en-US');
const prettyDate=(v,short=false)=>new Date(v+'T12:00:00').toLocaleDateString('en-GB',{weekday:short?'short':'long',day:'numeric',month:short?'short':'long',year:'numeric'});
const time=t=>(+t.slice(0,2)%12||12)+t.slice(2)+(+t.slice(0,2)<12?' AM':' PM');
const keyName='stride-entries-v1';
const newToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),i=>i.toString(16).padStart(2,'0')).join('');
function saved(){try{const arr=JSON.parse(localStorage.getItem(keyName)||'[]');return Array.isArray(arr)?arr.filter(t=>/^[a-f0-9]{64}$/.test(t)).slice(0,30):[]}catch{return []}}
function storeEntry(token){try{localStorage.setItem(keyName,JSON.stringify([token,...saved().filter(t=>t!==token)].slice(0,30)))}catch{}}
function forget(tokens){try{localStorage.setItem(keyName,JSON.stringify(saved().filter(t=>!tokens.includes(t))))}catch{}}
async function request(path,body){
  const auth=await runnerHeaders();
  const response=await fetch('/api/'+path,body?{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify(body)}:{headers:auth,cache:'no-store'});
  if(response.status===401&&auth['X-Runner-Token']){await logout();throw Error('Sign in again.')}
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data)throw Error(data?.error||'Connection interrupted. Please try again.');
  return data;
}
// The last design seen here, so a reload never starts with the default one.
const eventKey='mile-plus-event';
function savedEvent(){
 try{const event=JSON.parse(localStorage.getItem(eventKey));categories(event);return event?.title&&event.date&&event.venue?event:null}catch{return null}
}
function rememberEvent(event){try{localStorage.setItem(eventKey,JSON.stringify(event))}catch{}}
// A rare request hangs. Asking again is quicker than waiting for it.
function loadEvent(){
 return new Promise((resolve,reject)=>{
  const again=setTimeout(()=>request('event').then(resolve,()=>{}),3000);
  request('event').then(resolve,reject).finally(()=>clearTimeout(again));
 });
}
function saveFile(data,type,name){
  const url=URL.createObjectURL(new Blob([data],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function calendar(event){
 const date=event.date.replaceAll('-','');
 const start=event.times.slice().sort()[0].replace(':','');
 const escape=s=>s.replace(/([,;\\])/g,'\\$1');
 const data=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Mile Plus Run Club//Chitwan//EN','BEGIN:VEVENT','UID:mile-plus-'+date+'@mileplus.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART;TZID=Asia/Kathmandu:'+date+'T'+start+'00','DURATION:PT4H','SUMMARY:'+escape(event.title+' '+event.subtitle),'LOCATION:'+escape(event.venue),'DESCRIPTION:'+races.map((r,i)=>r.km+'K - '+time(event.times[i])).join(' / '),'END:VEVENT','END:VCALENDAR'].join('\r\n');
 saveFile(data,'text/calendar','mile-plus-race-day.ics');
}
const instagram='https://www.instagram.com/mile_plusrc/';
const filmURL='https://www.instagram.com/reel/DhPNT6yPS-N/';
const photos=[
 ['friends','Mile Plus runners together after the run'],
 ['meetup','The club gathering under the palms in Chitwan'],
 ['warmup','A group warm-up before the run'],
 ['streets','Runners heading down a street in Chitwan'],
 ['briefing','A club member giving the pre-run briefing'],
 ['stretch','Partners stretching at the start'],
 ['circle','The warm-up circle'],
 ['high-five','A runner reaching out for a high five'],
 ['start','Runners lining up before the start'],
 ['city','Two runners sharing the road'],
 ['chitwan-run','Two Mile Plus runners on the streets of Chitwan'],
 ['arrival','Runners arriving at the meeting point'],
 ['outside','The club gathered outside before the run'],
 ['smiles','Club members smiling at the camera'],
 ['huddle','Runners gathering for instructions'],
 ['lineup','A runner getting ready to start'],
 ['finishers','Five runners posing after the run'],
 ['prize-one','A runner receiving a gift from the club'],
 ['prize-two','A runner holding a gift beside the club banner'],
 ['prize-three','A runner accepting a prize after the run']
];
const heroPhotos=[['team','The Mile Plus organizing team standing together'],photos[10],photos[4],photos[7]].map(([name,desc])=>[name,desc,'/'+name+'.webp']);
function Logo(){return <a href="#overview" className="logo" aria-label="Mile Plus Run Club home"><img src="/mile-plus.jpg" alt="Mile Plus" width="150" height="150"/></a>}
function InstagramLink({href=instagram,children='@mile_plusrc'}){
 return <a href={href} className="text-link ig" target="_blank" rel="noopener noreferrer">
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="17.8" cy="6.3" r="1.15" fill="currentColor" stroke="none"/></svg>
  {children}</a>
}
function Film({onClose,url}){
 const reel=reelSource(url);
 if(reel)return <Modal title="Watch reel" onClose={onClose} variant="film">
  <div className="reel-stage">{reel.kind==='video'?<video src={reel.src} controls autoPlay muted playsInline/>:<iframe className="reel-frame" src={reel.src} title="Club reel" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen loading="lazy"/>}</div>
  <a className="text-link ig reel-link" href={reel.link} target="_blank" rel="noopener noreferrer"><Play size={15} fill="currentColor"/>{reel.label}</a>
 </Modal>
 return <Modal title="Vol. 48 invitation" onClose={onClose} variant="film">
  <video src="/vol48.mp4" aria-label="The Mile Plus club invites runners to Vol. 48 in Chitwan. Silent video with on-screen text." poster="/film.webp" controls autoPlay muted playsInline/>
  <InstagramLink href={filmURL}>Original reel on Instagram</InstagramLink>
 </Modal>
}
function PhotoAlbum({initial,onClose,info,back}){
 const {items:photos,volume}=info;
 const [index,setIndex]=useState(initial);
 const [src,desc]=photos[index];
 const touch=useRef(null);
 function change(delta){setIndex(i=>(i+delta+photos.length)%photos.length)}
 useEffect(()=>{
  const keys=e=>{if(e.key==='ArrowRight')change(1);if(e.key==='ArrowLeft')change(-1)};
  window.addEventListener('keydown',keys);return ()=>window.removeEventListener('keydown',keys)
 },[]);
 return <Modal title={'Vol. '+volume+' photos'} onClose={onClose} variant="album" heading={<div className="frame-brand">
   <img src="/mile-plus.jpg" alt="Mile Plus"/>
   <div><span>Powered by</span><strong><img className="pb-logo" src="/partner-boho.webp" alt="" width="34" height="34"/>Boho Basic</strong></div>
   <b>Vol. {String(volume).padStart(2,'0')}</b>
  </div>}>
  <img className="album-photo" src={src} alt={desc} onTouchStart={e=>touch.current=e.touches[0]} onTouchEnd={e=>{
    const start=touch.current,end=e.changedTouches[0];touch.current=null;
    if(start&&Math.abs(end.clientX-start.clientX)>50&&Math.abs(end.clientY-start.clientY)<40)change(end.clientX>start.clientX?-1:1)
   }}/>
  <Partners frame/>
  <div className="album-tools">
   <button onClick={()=>change(-1)}>Previous</button>
   <span role="status">{index+1} / {photos.length}</span>
   <button onClick={()=>change(1)}>Next</button>
  </div>
  <button className="text-link ig back-to-album" onClick={back}><Images size={18}/>Back to album</button>
 </Modal>
}
function Modal({title,heading,onClose,children,wide=false,variant}){
 const ref=useRef(null);
 useEffect(()=>{
  const dialog=ref.current;dialog.showModal();document.body.style.overflow='hidden';
  return ()=>{dialog.close();document.body.style.overflow=''};
 },[]);
 return <dialog ref={ref} className={[wide&&'wide',variant].filter(Boolean).join(' ')||undefined} aria-label={title} onCancel={ev=>{ev.preventDefault();onClose()}} onClick={ev=>{if(ev.target===ev.currentTarget)onClose()}}>
   <div className="modal-inner"><div className="modal-title">{heading||<h2>{title}</h2>}<button className="iconbtn x" aria-label="Close" onClick={onClose}><X/></button></div>{children}</div>
 </dialog>;
}
function ErrorText({text}){return text?<p role="alert" className="error">{text}</p>:null}
function Spinner(){return <LoaderCircle className="spin" size={20} aria-label="Loading"/>}
function Registration({config,initial,showEntry}){
 const {event,mode,member}=config,races=categories(event);
 const [chosen,setChosen]=useState(initial), [busy,setBusy]=useState(false),[error,setError]=useState(''),[step,setStep]=useState(0);
 const [token]=useState(newToken);
 async function submit(e){
  e.preventDefault();if(busy)return;setBusy(true);setError('');
  const ack=new Promise(resolve=>dispatchEvent(new CustomEvent('mp-warn',{detail:{resolve,lines:['Enter the code in the remarks during payment from your mobile banking.','Don’t forget to come back and press Confirm payment & register. Until you do, the Mile Plus team won’t be notified.']}})));
  const form=Object.fromEntries(new FormData(e.currentTarget));
  try{
    const data=await request('start',{...form,token,fee:event.fees[chosen],mode,distance:races[chosen].km,categoryId:races[chosen].id,categoryVersion:JSON.stringify([races[chosen],event.times[chosen]])});
    if(!member)storeEntry(token);
    await ack;
    showEntry(member?{prn:data.prn}:{token},data);
  }catch(ex){dispatchEvent(new Event('mp-warn-close'));setError(ex.message);setBusy(false)}
 }
 const r=races[chosen];
 return <div className={'register-layout c'+artIndex(r)+' step'+step}>
  <aside className={'race-card tinted pick-card c'+artIndex(r)} style={tint(event,r.id)} aria-label={'Selected category: '+titleFor(r)}>
   <div className={r.cover?"scene uploaded-scene":"scene"}>{r.cover&&<img src={artUrl(r.cover)} alt=""/>}{r.km&&<b>{r.name}</b>}<h3 className={!r.km||String(r.km).length>4?'long-category':''}>{r.km?r.km+' KM':r.name}</h3></div>
   <div className="card-body">
    <div className="race-stats">
     <div><span><Ticket size={16}/>Entry fee</span><strong>{money(event.fees[chosen])}</strong></div>
     <div><span><Clock3 size={16}/>Start time</span><strong>{time(event.times[chosen])}</strong></div>
    </div>
    <Details item={r}/>
    <button type="button" className="button full primary next-step" onClick={()=>setStep(1)}>Next<ChevronRight size={19}/></button>
   </div>
  </aside>
  <form onSubmit={submit}>
  <button type="button" className="step-back" onClick={()=>setStep(0)}><ChevronLeft size={17}/>{titleFor(r)} · {money(event.fees[chosen])}</button>
  <h3 className="form-title">Your details</h3>
  <label>Full name<input required minLength={2} maxLength={80} name="name" defaultValue={member?.name} placeholder="Runner’s full name" autoComplete="name"/></label>
  <label>Mobile number<div className="phone"><span>+977</span><input type="tel" inputMode="tel" name="phone" defaultValue={member?.phone} required maxLength={10} pattern="9[678][0-9]{8}" title="Enter your 10-digit Nepal mobile number" placeholder="98XXXXXXXX" autoComplete="tel-national"/></div></label>
  <label>Email address<input required type="email" name="email" defaultValue={member?.email?.slice(0,128)} placeholder="you@example.com" autoComplete="email" maxLength={128}/></label>
  <p className="muted small">The club’s decision will show in My ticket on this website.</p>
  {mode==='offline'?<p className="demo">The club has paused payments. Please check back later.</p>:<p className="small muted">Pay by QR and confirm your payment. Your place is reserved only after the admin approves it. Each person can book up to {ticketLimit} tickets.</p>}
  <ErrorText text={error}/>
  <button disabled={busy || mode==='offline'} className="button full primary">{busy?<Spinner/>:<QrCode size={19}/>} {busy?'Preparing QR…':'Proceed to payment · '+money(event.fees[chosen])}</button>
  </form>
 </div>
}
function Share({event,volume}){
 const [copied,setCopied]=useState(false);
 const url=location.origin+location.pathname+(volume?'#album-'+volume:'');
 const title=event.title+' '+event.subtitle+(volume?' · Vol. '+volume:'');
 const label=volume?'Share album':'Share event';
 const share=async()=>{
  if(navigator.share){try{return await navigator.share({title,url})}catch(e){if(e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(url);setCopied(true);setTimeout(()=>setCopied(false),2800)}catch{window.prompt(volume?'Copy album link':'Copy event link',url)}
 };
 return <div className="share"><button className="share-btn" title={label} aria-label={label} onClick={share}>{copied?<Check/>:<Share2/>}</button>{copied&&<span role="status">Link copied</span>}</div>
}
function ticketStatus(e){
 if(e.status!=='pending')return e.mode==='live'?{key:'approved',label:'Approved',hint:'You are in. Open your pass for race day.',step:3}:{key:'test',label:'Test ticket',hint:'A practice ticket. It is not valid for the race.',step:3};
 if(e.review==='waiting')return {key:'review',label:'Under review',hint:'The club is checking your payment. The decision will show here.',step:2};
 if(e.review==='rejected')return {key:'rejected',label:'Cancelled',hint:'The club could not match your payment. Contact the organizer.',step:2};
 if(e.review==='check')return {key:'check',label:'Action needed',hint:'Check your transaction ID and send it again.',step:2};
 if(e.expires<Date.now())return {key:'expired',label:'Payment not confirmed',hint:'Open it to check the payment, or pay again.',step:1};
 return {key:'pending',label:'Awaiting payment',hint:'Scan the QR and pay to hold your spot.',step:1};
}
const statusIcon={approved:BadgeCheck,test:BadgeCheck,review:Clock3,check:TriangleAlert,rejected:TriangleAlert,expired:TriangleAlert,pending:Wallet};
function StatusBadge({entry}){
 const s=ticketStatus(entry),Icon=statusIcon[s.key];
 return <em className={'status-badge st-'+s.key}><Icon size={15}/>{s.label}</em>
}
function ticketIncludes(e){
 const l=(e.category_includes||'').split('\n').map(x=>x.trim()).filter(Boolean);
 return l.length?<span className="ticket-includes">{l.map((x,i)=><i key={i}><Check size={12}/>{x}</i>)}</span>:null
}
function TicketSummary({entry,event}){
 const s=ticketStatus(entry),steps=['Registered','Payment review','Approved'];
 const rows=[['Runner',entry.name],['Category',entryLabel(entry)],['Entry fee',money(entry.fee)],['Race day',prettyDate(event.date,true)+' · '+time(entry.category_time||event.times[0])],['Venue',event.venue],['Reference',entry.prn],...(entry.beacon?[['Beacon','#'+String(entry.beacon).padStart(3,'0')]]:[])];
 return <div className={'ticket-summary st-'+s.key}>
  <div className="ticket-top"><StatusBadge entry={entry}/><p>{s.hint}</p></div>
  <ol className="ticket-steps" aria-label="Ticket progress">{steps.map((t,i)=><li key={t} className={i+1<s.step||s.step===3?'done':i+1===s.step?'now':''}><i>{i+1<s.step||s.step===3?<Check size={13}/>:i+1}</i>{t}</li>)}</ol>
  <dl className="ticket-facts">{rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
 </div>
}
function WarnToast(){
 const [warn,setWarn]=useState(null),ref=useRef(null);
 useEffect(()=>{
  const on=e=>setWarn(old=>{old?.resolve();return e.detail}),off=()=>setWarn(null);
  addEventListener('mp-warn',on);addEventListener('mp-warn-close',off);
  return()=>{removeEventListener('mp-warn',on);removeEventListener('mp-warn-close',off)}
 },[]);
 // A modal dialog sits above every other open dialog, so the warning is never hidden behind the registration pop-up.
 useEffect(()=>{const d=ref.current;if(!d)return;if(d.open)d.close();if(warn)d.showModal()},[warn]);
 const ok=()=>{warn?.resolve();setWarn(null)};
 return <dialog ref={ref} className="warn-toast" role="alertdialog" aria-label="Important" onCancel={e=>{e.preventDefault()}}>
  {warn&&<><TriangleAlert size={22}/><span><b>Important</b>{warn.lines.map(m=><span key={m}>{m}</span>)}</span><button type="button" className="warn-ok" autoFocus onClick={ok}>OK, I understand</button></>}
 </dialog>
}
// Only the runner's latest registration can reopen its QR, and only while its payment is not confirmed.
// An account with registrations ignores entries made on this device without signing in.
async function findUnfinished(member){
 const unfinished=e=>e.status==='pending'&&!e.review&&e.mode==='live'&&e.created_at>Date.now()-7*86400000;
 if(member){
  const [latest]=await request('account/entries',{offset:0});
  if(latest){
   if(!unfinished(latest))return null;
   const access={prn:latest.prn},entry=await request('status',access);
   return unfinished(entry)&&entry.qr?{access,entry}:null;
  }
 }
 // Newest first. Skip keys whose entry was removed or belongs to an account.
 for(const token of saved().slice(0,8)){
  const access={token},entry=await request('status',access).catch(()=>null);
  if(entry)return unfinished(entry)&&entry.qr?{access,entry}:null;
 }
 return null;
}
function LeavePayment({entry,access,stay,leave}){
 const ref=useRef(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{const d=ref.current;d.showModal();return()=>d.close()},[]);
 async function remove(){
  setBusy(true);setError('');
  try{
   await request('cancel',{...access,confirm:true});
   if(access.token)forget([access.token]);
   leave();
  }catch(ex){setError(ex.message);setBusy(false)}
 }
 return <dialog ref={ref} className="leave-payment" role="alertdialog" aria-label="Leave without confirming payment?" onCancel={e=>{e.preventDefault();stay()}}>
  <TriangleAlert size={30}/><h3>Leave without confirming payment?</h3>
  <p>Your {entryLabel(entry)} registration is not complete yet. <b>Already paid? Tap Continue payment, then press Confirm payment & register.</b></p>
  <ErrorText text={error}/>
  <button type="button" className="button full primary" autoFocus disabled={busy} onClick={stay}>Continue payment</button>
  <button type="button" className="button full outline" disabled={busy} onClick={leave}>I’ll pay later</button>
  <button type="button" className="text-link leave-remove" disabled={busy} onClick={remove}>{busy?'Removing…':'I haven’t paid. Remove this registration'}</button>
 </dialog>
}
function Checkout({initial,access,event,onClose,resumed}){
 const [leaving,setLeaving]=useState(false);
 const [entry,setEntry]=useState(initial),[qr,setQr]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 const {mode,status,fee,name,prn,distance}=entry;
 const pending=status==='pending',personal=entry.channel==='personal';
 async function check(){
  if(lock.current)return;
  lock.current=true;setBusy(true);
  try{
    const data=await request('status',access);
    setEntry(prev=>prev.status==='pending'?data:prev);setError('');
  }catch{setError('Could not refresh the admin decision. Try again later. Do not pay again.')}
  finally{lock.current=false;setBusy(false)}
 }
 // This only reads the club's saved decision. It never contacts a bank.
 useEffect(()=>{
   if(!pending||!personal)return;
   function refresh(){if(!document.hidden)check()}
   const timer=setInterval(refresh,15000);
   document.addEventListener('visibilitychange',refresh);
   return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
 },[pending,access,personal]);
 useEffect(()=>{
  if(entry.qr)QRCode.toDataURL(entry.qr,{width:660,margin:4,errorCorrectionLevel:'M'}).then(setQr).catch(()=>setError('Unable to display the QR. Open My ticket and retry.'));
 },[entry.qr]);
 const date=prettyDate(event.date,true);
 const paying=pending&&personal&&!entry.review&&!!entry.qr,reviewing=pending&&personal&&entry.review==='waiting';
 // The phone's Back button asks first too, instead of leaving the website.
 useEffect(()=>{
  if(!paying)return;
  const hold=()=>{if(!history.state?.paying)history.pushState({paying:true},'')};
  const back=()=>{hold();setLeaving(true)};
  hold();addEventListener('popstate',back);
  return()=>removeEventListener('popstate',back);
 },[paying]);
 return <><Modal title={paying?'Pay & register':pending?(entry.review?'Your ticket · payment review':'Your ticket · payment'):mode==='live'?'Your ticket':'Test ticket'} onClose={paying?()=>setLeaving(true):onClose} variant="full">
   <div className="checkout">
    {paying&&resumed&&<p className="notice" role="status">Welcome back! Finish your payment here. If you already paid, just press Confirm payment & register.</p>}
    {reviewing?<TicketSummary entry={entry} event={event}/>:paying?<PersonalCheckout simple entry={entry} access={access} request={request} qr={qr} busy={busy} refresh={check} check={check}/>:<>
    {pending&&<TicketSummary entry={entry} event={event}/>}
    {pending?<><div className="pay-amount"><strong>{money(fee)}</strong><span>{entryLabel(entry)} · {name}</span></div>
      {personal?<PersonalCheckout entry={entry} access={access} request={request} qr={qr} busy={busy} refresh={check} check={check}/>:<p className="demo">This old checkout is closed. If you already paid, contact the club with this reference before paying again.</p>}
      <ErrorText text={error}/>
      {entry.beacon&&<div className={'reserved tier-'+entry.artwork}>{entry.beacon_image?<img className="reserved-art" src={"/api/art/"+entry.beacon_image} alt=""/>:<Animal km={entry.artwork}/>}<span>{entry.category_name} · Beacon #{String(entry.beacon).padStart(4,'0')}<small>Reserved until admin approval</small></span></div>}
      <div className="reference">Reference · {prn}</div>
      <p className="muted small">{access.prn?'Sign in to reopen My ticket on any device.':'You can return through My ticket on this device.'}</p>
      </>:<>
      <ApprovedTicket entry={entry} event={event} date={date} start={time(entry.category_time||event.times[0])} onClose={onClose} save={saveFile}/>
     </>}
    </>}
    </div>
 </Modal>
 {paying&&leaving&&<LeavePayment entry={entry} access={access} stay={()=>setLeaving(false)} leave={onClose}/>}</>
}
function MyEntries({showEntry,register,open,member,event}){
 const [list,setList]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function load(){
  setError('');setBusy(true);
  try{
   if(member){
    const result=[];
    let page;
    do{page=await request('account/entries',{offset:result.length});result.push(...page)}while(page.length===50);
    setList(result.map(entry=>({entry,access:{prn:entry.prn}})));
   }else{
    const result=await Promise.all(saved().map(async token=>{try{return {access:{token},entry:await request('status',{token})}}catch{setError('Some entries could not be loaded.');return null}}));
    setList(result.filter(Boolean));
   }
  }catch(ex){setError(ex.message)}
  finally{setBusy(false)}
 }
 async function select(access,entry){
  if(busy)return;
  setBusy(true);setError('');
  try{showEntry(access,member?await request('status',access):entry)}
  catch(ex){setError(ex.message);setBusy(false)}
 }
 useEffect(()=>{load()},[]);
 const underReview=list?.some(({entry})=>entry.review==='waiting');
 useEffect(()=>{
  if(!underReview||busy)return;
  const id=setTimeout(()=>{if(!document.hidden)load()},15000);
  const resume=()=>{if(!document.hidden)load()};
  document.addEventListener('visibilitychange',resume);
  return ()=>{clearTimeout(id);document.removeEventListener('visibilitychange',resume)};
 },[underReview,busy,list]);
 return <>{!list?!error&&<Spinner/>:list.length?<><p className="muted">{member?'Tickets saved to your profile. Tap one to see its details.':'Tickets saved on this device. Tap one to see its details.'}</p>{list.map(({access,entry:e})=>{const st=ticketStatus(e);return <button disabled={busy} key={e.prn} className={'ticket-card st-'+st.key} style={st.key==='approved'?{'--category-color':categoryColor(event,e.category_id)}:undefined} onClick={()=>select(access,e)}>
   {(st.key==='approved')&&<span className="ticket-tick"><Check size={16} strokeWidth={3.4}/>Approved</span>}
   <span className="ticket-stub"><b>{e.distance?e.distance+' KM':(e.category_name||'?').slice(0,1)}</b><small>{e.mode==='live'?'Ticket':'Test'}</small></span>
   <span className="ticket-main"><b>{e.name}</b><small>{entryLabel(e)}</small><StatusBadge entry={e}/><span className="ticket-hint">{st.hint}</span>{ticketIncludes(e)}</span>
   <span className="ticket-side"><b>{money(e.fee)}</b><ChevronRight/></span>
  </button>})}</>:!error&&<div className="empty"><Ticket size={44}/><h3>No tickets yet</h3><p>{member?'Your registrations, payment status and race passes will appear here.':'Once you register, you can find your payment QR and entry pass here on this device.'}</p></div>}
 {error&&<><ErrorText text={error}/><button className="button outline" onClick={load}>Retry</button></>}
 {open&&<button className="button primary full" onClick={register}>{list?.length?'Register another runner':'Register now'}</button>}</>
}
function Organizer({config,update,initialTab,albums,saveAlbum,initialVolume,reviewsOnly}){
 const [tab,setTab]=useState(initialTab||'event'),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [message,setMessage]=useState(''),[entries,setEntries]=useState([]),[filter,setFilter]=useState(reviewsOnly?'review':'all'),[tier,setTier]=useState('all');
 const loading=useRef(false);
 const {event,mode}=config;
 async function load(){
   if(loading.current)return;loading.current=true;setBusy(true);setError('');
   try{
    let rows=[],page;
    do {page=await request('organizer/list',{offset:rows.length});rows.push(...page)}while(page.length===250);
    setEntries(rows)
   }catch(ex){setError(ex.message)}
   finally{loading.current=false;setBusy(false)}
 }
 // Each refresh reads every entry, and the free database allows a fixed number of reads per day.
 useEffect(()=>{load();const t=setInterval(()=>{if(!document.hidden)load()},30000);return ()=>clearInterval(t)},[tab]);
 async function save(e){
   e.preventDefault();setBusy(true);setError('');setMessage('');
   try{
    const saved=await request('organizer/save',await categoryData(e.target));
    update(saved);setTier('all');setMessage('Event saved. Colors apply to all entries. Registration changes apply to new entries.');
   }catch(ex){setError(ex.message)}
   finally{setBusy(false)}
 }
 const selectedEntries=tier==='all'?entries:entries.filter(e=>e.category_id===tier);
 const confirmed=selectedEntries.filter(r=>r.mode==='live'&&r.status==='paid');
 const waiting=selectedEntries.filter(e=>e.review==='waiting'&&e.status==='pending');
 // Registered, but the runner has not pressed Confirm payment. Cancelled and test entries only show in the full list.
 const unpaid=selectedEntries.filter(e=>e.mode==='live'&&e.status==='pending'&&!['waiting','rejected'].includes(e.review));
 const groups=[['paid','Approved',confirmed,BadgeCheck],['review','To approve',waiting,Clock3],['unpaid','Not paid',unpaid,Wallet]];
 // Runners lists only approved runners. Unpaid and waiting ones are handled in Approvals.
 const rows=confirmed;
 const allWaiting=entries.filter(e=>e.review==='waiting'&&e.status==='pending'&&e.mode==='live');
 const approvals=waiting.filter(e=>e.mode==='live').sort((a,b)=>new Date(a.reported_at)-new Date(b.reported_at));
 const stateOf=r=>r.review==='rejected'?['cancelled','Cancelled']:r.mode!=='live'?['test','Test']:r.status==='paid'?['paid','Approved']:r.review==='waiting'?['waiting','To approve']:r.review==='check'?['check','Recheck ID']:['unpaid','Not paid'];
 const card=r=>{const [st,label]=stateOf(r);return <div className={'runner st-'+st} key={r.prn} style={{'--category-color':categoryColor(event,r.category_id)}}>
  <div className="r-head"><span className="runner-category"><i/>{entryLabel(r)}</span><em className={'r-status '+st}>{label}</em></div>
  <b className="r-name">{r.name}</b>
  <dl className="r-grid">
   <div className="r-code"><dt>Remark code</dt><dd><code className="runner-code" title="Code the runner types in payment remarks">{r.prn}</code></dd></div>
   <div><dt>Entry fee</dt><dd>{money(r.fee)}</dd></div>
   <div><dt>Beacon</dt><dd>{r.beacon?'#'+String(r.beacon).padStart(4,'0'):'Not assigned'}</dd></div>
   <div><dt>Phone</dt><dd>{r.phone}</dd></div>
   <div className="r-wide"><dt>Email</dt><dd>{r.email||'Not given'}</dd></div>
  </dl>
  <Review key={r.review+'-'+r.reported_at} r={r} request={request} reload={load}/>
 </div>};
 function download(){
  function cell(v){let s=String(v??'');return '"'+(/^[\s=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'}
  const csv=[Object.keys(rows[0]).join(','),...rows.map(r=>Object.entries(r).map(([key,val])=>cell(key.endsWith('_at')&&val?new Date(val).toISOString():val)).join(','))].join('\r\n');
  saveFile('\uFEFF'+csv,'text/csv;charset=utf-8','mile-plus-'+filter+'.csv')
 }
 return <>
  <div className="tabs">{[['event','Event & fees'],['payments','Payments'],['albums','Albums'],['approvals','Approvals'],['list','Runners'],['brand','Branding']].map(([v,t])=><button key={v} aria-pressed={tab===v} onClick={()=>{setTab(v);setError('');setMessage('')}}>{t}{v==='approvals'&&allWaiting.length>0&&<span className="tab-count" aria-label={allWaiting.length+' pending'}>{allWaiting.length}</span>}</button>)}</div>
  {tab==='albums'?<AlbumManager albums={albums} save={saveAlbum} initial={initialVolume} request={request}/>:tab==='event'?<form onSubmit={save} onChange={()=>setMessage('')}>
    <div className="cols"><label>Event name, first line<input name="title" maxLength={15} required defaultValue={event.title}/></label><label>Second line<input name="subtitle" maxLength={15} required defaultValue={event.subtitle}/></label></div>
    <div className="cols"><label>Race date<input type="date" required name="date" defaultValue={event.date}/></label><label>Start location<input required name="venue" maxLength={56} defaultValue={event.venue}/></label></div>
    <label>Beacon pickup location<input name="pickup" maxLength={120} placeholder="Leave blank to announce later" defaultValue={event.pickup||''}/></label>
    <fieldset className="art-fieldset" disabled={busy}><CategoryEditor key={JSON.stringify([event.categories,event.fees,event.times,event.categoryColors])} event={event}/></fieldset>
    <label className="toggle"><input type="checkbox" name="open" defaultChecked={event.open}/> Accept registrations until the first start</label>
    <p className="muted small">Manual approval only. Set your QR in Payments and approve runners who have paid in Approvals.</p>
    <ErrorText text={error}/>{message&&<p className="notice" role="status">{message}</p>}
    <button disabled={busy} className="button full primary">{busy?<Spinner/>:<Check/>}Save event</button>
  </form>:tab==='payments'?<Payments config={config} request={request} update={update} saveFile={saveFile}/>:tab==='brand'?<Branding event={event} request={request} update={update} role={config.member?.role}/>:tab==='approvals'?<>
    <div className="approvals-top">
    <div className="approvals-head"><div><h3>Pending approvals</h3><p className="muted small">Runners who say they have paid. Match each one to the incoming credit in Fonepay, then approve.</p></div><button aria-label="Refresh" title="Refresh" className="iconbtn" onClick={load} disabled={busy}><RefreshCw size={18} className={busy?'spin':''}/></button></div>
    <CategoryFilter scroll event={event} entries={entries.filter(e=>e.review==='waiting'&&e.status==='pending'&&e.mode==='live')} value={tier} select={setTier}/>
    </div>
    <div className="totals approvals-total"><span>{approvals.length} awaiting approval</span><span>{money(approvals.reduce((n,r)=>n+r.fee,0))} to verify</span></div>
    <ErrorText text={error}/>
    {!approvals.length?<div className="empty approvals-empty"><ShieldCheck size={34}/><h3>No payments to approve</h3><p>{busy?'Checking entries…':'When a runner confirms payment, they appear here.'}</p></div>:<div className="card-grid">{approvals.map(card)}</div>}
  </>:<>
    <CategoryFilter event={event} entries={entries.filter(r=>r.mode==='live'&&r.status==='paid')} value={tier} select={setTier}/>
    <div className="totals"><span>{confirmed.length} approved</span><span>{money(confirmed.reduce((n,r)=>n+r.fee,0))} collected</span></div>
    <div className="controls runner-controls">    <button aria-label="Refresh" title="Refresh payment status" className="iconbtn" onClick={load} disabled={busy}><RefreshCw size={18} className={busy?'spin':''}/></button>
    <button disabled={!rows.length} className="button outline mini" onClick={download}><Download size={17}/>CSV</button><button disabled={!rows.length} className="button outline mini" onClick={()=>window.print()}><Printer size={17}/>PDF</button></div>
    <ErrorText text={error}/>
    <p className="muted small">Only entries you approve count as paid. Confirm the incoming credit in Fonepay before approving.</p>
    {!rows.length?<p className="empty">{busy?'Checking entries…':'No approved runners yet. They appear here after you approve them in Approvals.'}</p>:<div className="cat-groups">{(()=>{
      const order=[...categories(event).map(c=>c.id)];for(const r of rows)if(!order.includes(r.category_id))order.push(r.category_id);
      return order.map(id=>{const list=rows.filter(r=>r.category_id===id);if(!list.length)return null;const first=list[0],c=categories(event).find(x=>x.id===id),title=c?titleFor(c):entryLabel(first)+' (archived)',paid=list.filter(r=>r.mode==='live'&&r.status==='paid');
       return <section className="cat-group" key={id} style={{'--category-color':categoryColor(event,id)}}>
        <h4 className="cat-head"><i/><b>{title}</b><span>{list.length} {list.length===1?'runner':'runners'}</span><span>{paid.length} approved · {money(paid.reduce((n,r)=>n+r.fee,0))}</span></h4>
        <div className="card-grid">{list.map(card)}</div>
       </section>})
     })()}</div>}
    <table className="print-sheet"><caption>{event.title} {event.subtitle} · Approved runners ({rows.length}) · {new Date().toLocaleDateString('en-GB')}</caption>
     <thead><tr>{['#','Beacon','Name','Phone','Category','Remark code'].map(h=><th key={h}>{h}</th>)}</tr></thead>
     <tbody>{[...rows].sort((x,y)=>{const o=categories(event).map(c=>c.id),ix=o.indexOf(x.category_id)<0?99:o.indexOf(x.category_id),iy=o.indexOf(y.category_id)<0?99:o.indexOf(y.category_id);return ix-iy||(x.beacon||0)-(y.beacon||0)}).map((r,i)=><tr key={r.prn} style={{'--fill':categoryColor(event,r.category_id)}}><td>{i+1}</td><td>{r.beacon?'#'+String(r.beacon).padStart(4,'0'):''}</td><td>{r.name}</td><td>{r.phone}</td><td>{entryLabel(r)}</td><td><b>{r.prn}</b></td></tr>)}</tbody></table>
    
   </>}
 </>
}
function RaceDay({event}){
 return <section id="race-day" className="race-day"><div className="wrap info-grid">
  <div><h2>Race day</h2>
  <p><CalendarDays/>{prettyDate(event.date)}</p><p><MapPin/>{event.venue}</p>
  <div className="race-tools"><button className="button outline" onClick={()=>calendar(event)}><CalendarPlus size={19}/>Add to calendar</button><Share event={event}/></div></div>
  <div><h3>Start times</h3>
  <p className="muted">All times are local to Nepal. Plan to arrive 30 minutes before your start.</p>
  {categories(event).map((r,i)=>({...r,t:event.times[i]})).sort((a,b)=>a.t.localeCompare(b.t)).map(r=><div className="time-row" key={r.id}><span>{titleFor(r)}</span><strong>{time(r.t)}</strong></div>)}</div>
 </div></section>
}
function Faq({config}){
 const {event,mode}=config;
 const items=[
 ['How do I register?', 'Choose a category, enter the runner’s details, then proceed to the payment QR. Register each runner separately.'],
 ['How do I pay with Fonepay?', 'Scan the club QR, check the recipient and pay the exact fee. Put the registration code in the payment remarks, then return here and press Confirm payment & register.'],
 ['What if I paid but my entry is still pending?', 'An admin checks every payment manually. Open My ticket on the same account or browser to see the decision. Keep your receipt and do not pay again.'],
 ['Where do I find my ticket?', 'Sign in and open My ticket on any device. For guest entries, use the original browser. You can link older entries from your profile using the phone number you registered with. After approval, print or save your pass as a PDF.'],
 ['Where does the race start?', event.venue==='Chitwan, Nepal'?'The run will take place in Chitwan, Nepal. The exact meeting point is still to be announced. Check Race day for your start time.':'All categories start at '+event.venue+'. Check Race day for your start time and arrive 30 minutes early.']
 ];
 return <section className="wrap info-grid faq" id="faq"><h2>FAQs</h2><div>{items.map(([q,a])=><details key={q}><summary>{q}<Plus size={20}/></summary><p>{a}</p></details>)}</div></section>
}
function Explore({albums,openAlbum,film,close}){
 const [open,setOpen]=useState(false),box=useRef(null);
 useEffect(()=>{
  if(!open)return;
  const away=e=>{if(!box.current?.contains(e.target))setOpen(false)},esc=e=>{if(e.key==='Escape')setOpen(false)};
  document.addEventListener('pointerdown',away);document.addEventListener('keydown',esc);
  return()=>{document.removeEventListener('pointerdown',away);document.removeEventListener('keydown',esc)};
 },[open]);
 const last=presentVolume(albums);
 const has=n=>archive[n]||albums[n]?.photos?.length||albums[n]?.link;
 const volumes=Array.from({length:last},(_,i)=>last-i).filter(has).slice(0,6);
 const reels=Object.keys(archive).filter(n=>archive[n].type==='Recap reel'||archive[n].recap).length;
 const go=fn=>()=>{setOpen(false);close();fn()};
 return <div className={'explore'+(open?' open':'')} ref={box}>
  <button type="button" className="explore-btn" aria-expanded={open} aria-haspopup="true" onClick={()=>setOpen(!open)}><Compass size={17}/>Explore<ChevronDown size={16}/></button>
  {open&&<div className="explore-menu" role="menu">
   <div className="explore-col"><b>Jump to</b>
    {[['distances','Categories'],['prizes','Podium prizes'],['race-day','Race day'],['albums','Albums'],['faq','FAQs']].map(([id,t])=><a key={id} role="menuitem" href={'#'+id} onClick={go(()=>{})}>{t}</a>)}
   </div>
   <div className="explore-col"><b>Volumes</b>
    {volumes.map(n=><button type="button" key={n} role="menuitem" onClick={go(()=>openAlbum(n))}><span>Vol. {n}</span><em>{archive[n]?.type||(albums[n]?.photos?.length?'Photos':'Album')}</em></button>)}
    <a role="menuitem" href="#albums" onClick={go(()=>{})}>All volumes</a>
   </div>
   <div className="explore-col"><b>Media</b>
    <button type="button" role="menuitem" onClick={go(film)}><Play size={15}/>Watch the reel</button>
    <a role="menuitem" href="#albums" onClick={go(()=>{})}><Images size={15}/>Photo albums</a>
    {!!reels&&<a role="menuitem" href="#albums" onClick={go(()=>{})}><Clapperboard size={15}/>Recap reels ({reels})</a>}
   </div>
  </div>}
 </div>
}
function Header({entries,member,profile,loaded,showPrizes,albums,openAlbum,film}){
 const [menu,setMenu]=useState(false),[active,setActive]=useState('overview');
 const links=nav.filter(([id])=>id!=='prizes'||showPrizes);
 useEffect(()=>{
   const track=()=>{
    const anchored=[...links].reverse().find(([id])=>(document.getElementById(id)?.getBoundingClientRect().top??999)<160);
    setActive(window.innerHeight+window.scrollY>=document.body.offsetHeight-10?'faq':anchored?.[0]||'overview');
   };
   const escape=ev=>{if(ev.key==='Escape')setMenu(false)};
   track();window.addEventListener('scroll',track,{passive:true});window.addEventListener('keydown',escape);
   return ()=>{window.removeEventListener('scroll',track);window.removeEventListener('keydown',escape)};
 },[showPrizes]);
 return <header><div className="wrap navbar">
  <Logo/><nav className={menu?'visible':''} aria-label="Main">{links.map(([id,t])=><a href={'#'+id} key={id} aria-current={active===id?'location':undefined} onClick={()=>setMenu(false)}>{t}</a>)}<Explore albums={albums} openAlbum={openAlbum} film={film} close={()=>setMenu(false)}/></nav>
  <div className="account-actions"><button className="my-entry" disabled={!loaded} onClick={()=>{setMenu(false);entries()}}><Ticket size={19}/>My ticket</button>
  <AccountButton member={member} loaded={loaded} open={()=>{setMenu(false);profile()}}/>
  <button className="iconbtn menu" aria-label={menu?'Close menu':'Open menu'} aria-expanded={menu} onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button></div>
 </div></header>
}
function tint(event,id){const c=categoryColor(event,id);return {'--category-color':c,'--on-category':inkOn(c)}}
function Hero({event,open,showFilm,blocked}){
 const text=event.brand?.hero||{},line1=text.line1||event.title,line2=text.line2||event.subtitle;
 const custom=event.brand?.banners||[];
 const items=custom.length?custom.map(id=>[id,line1+' '+line2+' banner','/api/art/'+id]):heroPhotos;
 const slideshow=useSlideshow(items.length,blocked);
 const [widths,setWidths]=useState([1,1]);
 const title=useRef(null);
 useEffect(()=>{
  function resize(){
   const box=title.current;if(!box)return;
   setWidths([...box.children].map(el=>Math.min(1,(box.clientWidth-el.offsetHeight*.075)/el.offsetWidth)));
  }
  resize();document.fonts.ready.then(resize);window.addEventListener('resize',resize);
  return ()=>window.removeEventListener('resize',resize);
 },[line1,line2]);
 const year=/(\d+)\s*(st|nd|rd|th)\b/i.exec(line1+' '+line2),party=event.theme==='celebration';
 return <section className={'hero'+(party?' celebrate':'')} aria-label="Run overview" {...slideshow.swipe}>
  <BannerImages items={items} state={slideshow}/>
  {party&&<><div className="confetti" aria-hidden="true"/>{year&&<div className="anniv-badge" aria-hidden="true"><b>{year[1]}<sup>{year[2].toLowerCase()}</sup></b><span>{text.badge||'Anniversary'}</span></div>}</>}
  <div className="wrap intro">
   <div className={'status'+(!open?' closed':'')}><i/>{open?'Registration open':'Registration closed'}</div>
   <h1 ref={title} aria-label={line1+' '+line2}>{[line1,line2].map((line,i)=><span key={i} style={{transform:'scaleX('+widths[i]+') skewX(-8deg)'}}>{line}</span>)}</h1>
   <div className="meta"><span><CalendarDays/>{prettyDate(event.date,true)}</span><i/><span><MapPin/>{event.venue}</span></div>
   <div className="actions"><a className="button signup" href="#distances">{open?(text.register||'Register now'):'View categories'}</a>
    <button className="watch" onClick={showFilm}><span className="play"><Play fill="currentColor" size={16}/></span>{text.reel||'Watch reel'}</button>
   </div>
   <BannerControls items={items} state={slideshow}/>
  </div>
 </section>
}
function App(){
 const [config,setConfig]=useState(()=>{const event=savedEvent()||defaults;return {event,open:isOpen(event),mode:'offline'}}),[known,setKnown]=useState(()=>!!savedEvent()),[loaded,setLoaded]=useState(false),[failed,setFailed]=useState(false);
 const [modal,setModal]=useState(null);
 const [albumsReady,setAlbumsReady]=useState(false);
 const [albums,setAlbums]=useState({}),[albumError,setAlbumError]=useState(false);
 function loadAlbums(){
  setAlbumError(false);
  request('albums').then(setAlbums).catch(()=>setAlbumError(true)).finally(()=>setAlbumsReady(true));
 }
 useEffect(loadAlbums,[]);
 function saveAlbum(n,data){
  setAlbums(old=>{const next={...old};if(!data.link&&!data.photos.length)delete next[n];else next[n]=data;return next})
 }
 function openAlbum(volume){
  history.replaceState(null,'','#album-'+volume);
  setModal({id:'volume',volume});
 }
 useEffect(()=>{
  if(!albumsReady)return;
  function linkedAlbum(){
   const volume=Number(location.hash.match(/^#album-([1-9]\d{0,2})$/)?.[1]);
   if(volume&&volume<=presentVolume(albums)){
    document.getElementById('albums')?.scrollIntoView?.({block:'start',behavior:'instant'});
    setModal({id:'volume',volume});
   }else if(location.hash==='#albums'){
    document.getElementById('albums')?.scrollIntoView?.({block:'start',behavior:'instant'});
   }
  }
  linkedAlbum();
  window.addEventListener('hashchange',linkedAlbum);
  return ()=>window.removeEventListener('hashchange',linkedAlbum)
 },[albumsReady]);
 const selected=modal?.volume?volumeInfo(modal.volume,albums,photos):null;
 function load(){setFailed(false);loadEvent().then(async data=>{
  // Show the design now. Signing in can take another request.
  setConfig(old=>({...old,event:data.event}));setKnown(true);
  if(data.runnerAuth&&!data.organizer){
   await connect(data.runnerAuth);
   if((await runnerHeaders())['X-Runner-Token'])data=await loadEvent();
  }
  setConfig(data);setLoaded(true)
 }).catch(()=>setFailed(true)).finally(()=>setKnown(true))}
 useEffect(load,[]);
 useEffect(()=>{if(loaded)rememberEvent(config.event)},[loaded,config.event]);
 const {event,organizer,open,mode,member}=config;
 useEffect(()=>{
  if(!loaded)return;
  const openLink=()=>{
   if(location.hash==='#distances')document.getElementById('distances')?.scrollIntoView?.({block:'start',behavior:'instant'});
   if(location.hash==='#entries')setModal({id:'entries'});
   if(organizer&&location.hash==='#categories')setModal({id:'organizer',tab:'event'});
   if(organizer&&location.hash==='#runners')setModal({id:'organizer',tab:'list'});
   if(organizer&&location.hash==='#reviews')setModal({id:'organizer',tab:'approvals'});
   if(location.hash==='#profile')setModal({id:'profile'});
   if(organizer&&location.hash==='#payments')setModal({id:'organizer',tab:'payments'});
  };
  openLink();window.addEventListener('hashchange',openLink);
  return ()=>window.removeEventListener('hashchange',openLink);
 },[loaded,organizer]);
 // Bring a runner who left during payment back to the same QR.
 useEffect(()=>{
  if(!loaded||mode==='offline'||!['','#overview','#profile','#distances','#prizes','#race-day','#faq'].includes(location.hash))return;
  let active=true;
  findUnfinished(member).then(found=>{if(found&&active)setModal(old=>old&&old.id!=='profile'?old:{id:'entry',...found,resumed:true})}).catch(()=>{});
  return()=>{active=false};
 },[loaded]);
 setBrand(event.brand);
 const celebrate=event.theme==='celebration';
 const [burst,setBurst]=useState(0);
 const fireBurst=useCallback(()=>setBurst(n=>n+1),[]);
 useLayoutEffect(()=>{if(known)document.documentElement.dataset.theme=event.theme||'normal'},[known,event.theme]);
 const races=categories(event);
 const preferred=Math.max(0,races.findIndex(r=>r.id===String(member?.distance)));
 const myEntries=()=>setModal({id:'entries'});
 const profile=()=>setModal({id:'profile'});
 const canRegister=open&&loaded&&mode!=='offline';
 useEffect(()=>{document.title=event.title+' '+event.subtitle+' | '+event.venue},[event]);
 // Closes the open window first, because the page behind it cannot scroll until then.
 const chooseCategory=()=>{close();setTimeout(()=>document.getElementById('distances')?.scrollIntoView?.({block:'start'}),80)};
 const register=index=>setModal({id:'register',index}), view=(access,entry)=>setModal({id:'entry',access,entry});
 const close=()=>{
  if(['#runners','#categories','#payments','#profile','#reviews','#entries'].includes(location.hash))history.replaceState(null,'',location.pathname+location.search);
  if(location.hash.startsWith('#album-'))history.replaceState(null,'','#albums');
  setModal(null)
 };
 return <div id="overview">
   <WarnToast/>
   {celebrate&&<ConfettiRain/>}
   {burst>0&&<PopperBurst key={burst}/>}
   {celebrate&&known&&<Welcome event={event} onOpen={fireBurst}/>}
   <Header entries={myEntries} profile={profile} member={member} loaded={loaded} showPrizes={event.brand?.showPrizes===true} albums={albums} openAlbum={openAlbum} film={()=>setModal({id:'film'})}/>
   {loaded&&config.signedIn!==undefined&&<Notifications request={request} member={member} keys={saved} entries={myEntries} paused={!!modal}/>}
   <main>
    <Hero blocked={!!modal} showFilm={()=>setModal({id:'film'})} event={event} open={open&&mode!=='offline'}/>
    <Partners blocked={!!modal}/>
    <section id="distances" className="wrap distances">
     <div className="section-heading"><h2>Choose your category</h2><button className="text-link" onClick={()=>setModal({id:'compare'})}><ListFilter size={19}/><span>Compare<span className="long"> categories</span></span></button></div>
     {organizer&&<button className="text-link manage-categories" onClick={()=>setModal({id:'organizer',tab:'event'})}><Settings2 size={17}/>Manage categories</button>}
     {failed&&<p className="error">Couldn’t load event settings. <button onClick={load}>Retry</button></p>}
     {loaded&&mode==='offline'&&<p className="demo" style={{marginBottom:18}}>{organizer?<button className="text-link" onClick={()=>setModal({id:'organizer',tab:'payments'})}>Set up or resume the club QR in Payments</button>:'Registration is paused until the club activates its QR.'}</p>}
    <div className="cards">
     {races.map((r,i)=><article key={r.id} className={'race-card tinted c'+artIndex(r)} style={tint(event,r.id)}>
      <div className={r.cover?"scene uploaded-scene":"scene"}>{r.cover&&<img src={artUrl(r.cover)} alt=""/>}{r.km&&<b>{r.name}</b>}<h3 className={!r.km||String(r.km).length>4?'long-category':''}>{r.km?r.km+' KM':r.name}</h3></div>
      <div className="card-body">
       <div className="race-stats">
        <div><span><Ticket size={16}/>Entry fee</span><strong>{money(event.fees[i])}</strong></div>
        <div><span><Clock3 size={16}/>Start time</span><strong>{time(event.times[i])}</strong></div>
       </div>
       <Details item={r}/>
       <button onClick={()=>register(i)} disabled={!canRegister} className="button" aria-label={'Register for '+(r.km&&races.filter(a=>a.km===r.km).length===1?r.km+' KM':titleFor(r))}>{open&&mode!=='offline'?'Select '+(r.km?r.km+' KM':'category'):'Closed'}</button>
      </div></article>)}
     </div>
    </section>
    {event.brand?.showPrizes===true&&<Prizes event={event} onReach={celebrate?fireBurst:undefined}/>}
    <RaceDay event={event}/>
    <Albums albums={albums} photos={photos} open={openAlbum} failed={albumError} retry={loadAlbums} instagram={<InstagramLink/>}/>
    <Faq config={config}/>
   </main>
   <footer><div className="wrap"><Logo/><p>{event.title} {event.subtitle} · {event.date.slice(0,4)}</p><p className="powered"><span>Powered by</span><img src="/partner-boho.webp" alt="Boho Basic" width="34" height="34"/></p><a className="text-link" href="/privacy">Privacy policy</a>{organizer?<button className="text-link" onClick={()=>setModal({id:'organizer'})}><Settings2 size={18}/>Organizer</button>:config.signedIn!==undefined&&<button className="text-link" onClick={profile}>{member?'My profile':'Sign in'}</button>}</div></footer>
   {modal?.id==='profile'&&<Profile races={races} Modal={Modal} close={close} member={member} request={request} entries={myEntries}
     update={next=>setConfig(old=>({...old,member:next}))} runnerAuth={config.runnerAuth} offline={config.signedIn===undefined}
     register={canRegister?()=>register(preferred):null} manage={tab=>setModal({id:'organizer',tab})} tokens={saved()} forget={forget}/>}
   {modal?.id==='film'&&<Film onClose={close} url={event.brand?.hero?.reelUrl}/>}
   {modal?.id==='volume'&&<AlbumDetails share={<Share event={event} volume={modal.volume}/>} info={selected} Modal={Modal} InstagramLink={InstagramLink} close={close}
     showFilm={()=>setModal({id:'film'})} showPhoto={index=>setModal({id:'album',index,volume:modal.volume})}
     manage={organizer?()=>setModal({id:'organizer',tab:'albums',volume:modal.volume}):null}/>}
   {modal?.id==='album'&&<PhotoAlbum initial={modal.index} info={selected} back={()=>openAlbum(modal.volume)} onClose={close}/>}
   {modal?.id==='register'&&<Modal title="Runner details" onClose={close}><Registration config={config} initial={modal.index} showEntry={view}/></Modal>}
   {modal?.id==='entry'&&<Checkout initial={modal.entry} access={modal.access} event={event} onClose={close} resumed={modal.resumed}/>}
   {modal?.id==='entries'&&<Modal title="My tickets" onClose={close} variant="full"><MyEntries event={event} member={member} showEntry={view} open={canRegister} register={chooseCategory}/></Modal>}
   {modal?.id==='organizer'&&organizer&&<Modal title="Organizer" onClose={close} wide variant="full"><Organizer key={modal.tab} config={config} update={setConfig} initialTab={modal.tab} albums={albums} saveAlbum={saveAlbum} initialVolume={modal.volume} reviewsOnly={modal.reviewsOnly}/></Modal>}
   {modal?.id==='compare'&&<Modal title="Compare categories" onClose={close} wide><p className="muted">All races start at {event.venue} on {prettyDate(event.date,true)}.</p>
    <div className="comparison">{races.map((r,i)=><div className={'compare c'+artIndex(r)} key={r.id}><strong>{r.km?r.km+' KM':'—'}</strong><div><b>{r.name}</b><span>{time(event.times[i])} · {money(event.fees[i])}</span><Details item={r}/></div><button className="button dark mini" onClick={()=>register(i)} disabled={!open||!loaded||mode==='offline'}>{open&&mode!=='offline'?'Select':'Closed'}</button></div>)}</div></Modal>}
 </div>;
}
createRoot($).render(<App/>);
