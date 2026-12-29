import {pairedScript} from './gmail.js';
import {useEffect,useRef,useState} from 'react';
import {Bell,Mail,Check,Clock3,ShieldCheck,X,TriangleAlert} from 'lucide-react';
import {entryLabel} from './event.js';

const money=v=>'NPR '+v.toLocaleString('en-US');
const labels={waiting:'Awaiting review',check:'Check transaction ID',approved:'Approved',rejected:'Cancelled'};
// Asked before a payment is reported, because the runner cannot undo it.
function ConfirmPaid({entry,busy,error,yes,no}){
 const ref=useRef(null),back=useRef(null);
 useEffect(()=>{const d=ref.current;d.showModal();back.current.focus();return()=>d.close()},[]);
 return <dialog ref={ref} className="leave-payment confirm-paid" role="alertdialog" aria-labelledby="paid-title" onCancel={e=>{e.preventDefault();if(!busy)no()}}>
  <ShieldCheck size={30}/><h3 id="paid-title">Have you completed your payment?</h3>
  <p>Please confirm only if the money has already been sent from your bank or wallet.</p>
  <ul>
   <li><Check size={17}/><span>Amount: <b>{money(entry.fee)}</b></span></li>
   {entry.payee&&<li><Check size={17}/><span>Paid to: <b>{entry.payee}</b></span></li>}
   <li><Check size={17}/><span>Remarks: <b>{entry.prn}</b></span></li>
  </ul>
  <p className="paid-note">The club checks every payment. If yours can’t be found, your registration may be cancelled.</p>
  {error&&<p role="alert" className="error">{error}</p>}
  <button type="button" className="button full primary" disabled={busy} onClick={yes}>{busy?'Submitting…':'Yes, I have paid'}</button>
  <button type="button" ref={back} className="button full outline" disabled={busy} onClick={no}>Not yet, go back</button>
 </dialog>
}
export function ReportPayment({entry,access,request,refresh}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[sent,setSent]=useState(false),[asking,setAsking]=useState(null);
 function ask(e){
  e.preventDefault();if(busy)return;
  setError('');setAsking({transaction:new FormData(e.currentTarget).get('transaction')||''});
 }
 async function report(){
  if(busy)return;
  const {transaction}=asking,remark=entry.prn;
  setBusy(true);setError('');
  try{
   await request('report',{...access,transaction,remark,confirm:true});
   setSent(true);await refresh();
  }catch(ex){setError(ex.message)}finally{setBusy(false)}
 }
 if(sent||entry.review==='waiting')return <div className="report-box" role="status"><Clock3/><h3>Payment under review</h3><p>Your request is in the admin queue. An admin will check your {entryLabel(entry)} payment of {money(entry.fee)}. You can close this screen and check My ticket later.</p><b>Keep your receipt. Please don’t pay again.</b></div>
 return <><form className="report-box" onSubmit={ask}>
  {entry.review==='check'?<p role="alert" className="error">The club couldn’t match your payment. Check the ID on your receipt or contact the organizer. Don’t pay again.</p>:null}
  {entry.review==='check'&&<label>Fonepay transaction ID<input name="transaction" required autoComplete="off" placeholder="ID on your payment receipt" minLength={4} maxLength={80}/></label>}
  <button className="button primary full" disabled={busy}><Check size={18}/>Confirm payment & register</button>
 </form>
 {asking&&<ConfirmPaid {...{entry,busy,error}} yes={report} no={()=>{setAsking(null);setError('')}}/>}</>
}

// Not shown for now: the club reviews payments in the admin panel without email.
// To bring it back, render it above the runner list in app.jsx.
export function MailSetup({request,expanded,onChange,superAdmin}){
 const [pair,setPair]=useState('');
 const [provider,choose]=useState('gmail'),[copied,copy]=useState(false);
 const [info,set]=useState(null),[busy,lock]=useState(false),[error,fail]=useState(''),[note,say]=useState('');
 useEffect(()=>{request('organizer/mail',{action:'read'}).then(data=>{choose(data.provider||"gmail");set(data)}).catch(ex=>fail(ex.message))},[]);
 async function save(e){
  e.preventDefault();if(busy)return;
  const form=e.currentTarget,action=e.nativeEvent.submitter?.value||'connect';
  if(action==='disable'&&!window.confirm('Stop all payment emails and remove the saved connection?'))return;
  lock(true);fail('');say('');
  try{
   const data=await request('organizer/mail',{...Object.fromEntries(new FormData(form)),action,confirm:true});
   setPair("");copy(false);set(data);onChange(data.enabled&&!data.testOnly);form.reset();say(data.enabled?'Test email accepted. Check your inbox and spam folder.':'Email alerts disabled.');
  }catch(ex){fail(ex.message)}finally{lock(false)}
 }
 return <details className="mail-setup" open={expanded||undefined}><summary><Mail size={18}/> Payment emails <small>{info?.enabled?(info.testOnly?'Admin test only':info.provider==='gmail'?'Gmail connected':'Resend connected'):'Set up email'}</small></summary>
  {info&&!superAdmin&&<p className="small muted">{info.enabled?'Payment alerts go to '+info.to+'.':'Payment emails are off.'} Only the Super Admin can change this.</p>}
  {info&&superAdmin&&<form key={info.enabled?info.to+(info.url||info.from):'off'} onSubmit={save} autoComplete="off">
   <p className="small muted">When runners confirm payment, this inbox gets an email with their name, phone, category, fee and payment remark. Only an admin can approve payment.</p>
   <label>Send with<select name="provider" value={provider} onChange={e=>choose(e.target.value)}><option value="gmail">Gmail · No domain needed</option><option value="resend">Resend</option></select></label>
   <label>Admin inbox<input required name="to" type="email" defaultValue={info.to} placeholder="club@gmail.com"/></label>
   {provider==='gmail'?<>
    <p className="small muted">Send admin alerts and runner decisions from the Google account you use below. Google limits personal accounts to about 100 recipients per day. Each completed entry normally uses two.</p>
    <ol className="gmail-guide">
     <li>Keep this tab open. Copy the private script and open <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener noreferrer">a new Google Apps Script project</a> with the club’s Gmail account. Replace all starter code and save. Keep the project private because the script includes your pairing key.
      <button className="button full outline" type="button" onClick={async e=>{const area=e.currentTarget.nextElementSibling;const key=pair||Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');setPair(key);const script=pairedScript(key);try{await navigator.clipboard.writeText(script);copy(true)}catch{area.value=script;area.hidden=false;area.select()}}}>{copied?'Script copied':'Copy Gmail script'}</button>
      <textarea hidden readOnly aria-label="Gmail script" defaultValue=""/>
     </li>
     <li>Choose <b>Deploy → New deployment → Web app</b>. Execute as <b>Me</b> and allow <b>Anyone</b>. The script accepts only requests signed with your private key. Click Deploy, authorize sending mail and paste the web app URL below.</li>
    </ol>
    <label>Google web app URL<input required type="url" name="url" defaultValue={info.url} placeholder="https://script.google.com/macros/s/…/exec"/></label>
    {pair?<><input type="hidden" name="key" value={pair}/><p className="small muted">Pairing key filled automatically. Never share the script or enter your Google password here.</p></>:<details><summary>Already deployed a script?</summary><label>Private pairing key<input name="key" type="password" autoComplete="new-password" placeholder="MILE_PLUS_KEY" maxLength={64}/></label><p className="small muted">Use the key near the top of your private script or, for older installations, in Script properties.</p></details>}
   </>:<>
   <p className="small muted">Resend requires a <a href="https://resend.com/domains" target="_blank" rel="noopener noreferrer">verified domain</a> for runner emails. With onboarding@resend.dev only your Resend account inbox can receive test alerts.</p>
   <label>Resend sender<input required name="from" type="email" defaultValue={info.from||'onboarding@resend.dev'} placeholder="runs@yourdomain.com"/></label>
   <label>Resend API key<input name="key" type="password" autoComplete="new-password" placeholder="re_…" required/></label>
   <p className="small muted">Use a sending-only key from <a target="_blank" rel="noopener noreferrer" href="https://resend.com/api-keys">Resend</a>. Keep your Gmail password private.</p>
   </>}
   <button className="button full primary" disabled={busy} value="connect">{busy?'Please wait…':'Send test email & save'}</button>
   {info.enabled&&<button className="button full outline" disabled={busy} formNoValidate value="disable">Disconnect email</button>}
  </form>}
  {error&&<p className="error" role="alert">{error}</p>}{note&&<p className="notice" role="status">{note}</p>}
 </details>
}

export function Review({r,request,reload}){
 const [open,toggle]=useState(false),[busy,lock]=useState(false),[error,fail]=useState('');
 if(!r.review)return null;
 const waiting=r.review==='waiting';
 async function submit(e){
  e.preventDefault();if(busy)return;
  const decision=e.nativeEvent.submitter?.value;
  if(!decision)return;
  const data=new FormData(e.currentTarget),retry=decision==='retry';
  lock(true);fail('');
  try{
   const resp=await request('organizer/'+(retry?'retry':'review'),{prn:r.prn,review:r.review,reportedAt:r.reported_at,decision,distance:r.distance,amount:r.fee,transaction:r.reported_trace||'',confirm:true});
   toggle(false);await reload();
   if(resp.delivery&&!['accepted','in-app only'].includes(resp.delivery))fail('Email was not accepted.');
  }catch(ex){fail(ex.message)}finally{lock(false)}
 }
 return <form className={'review-box '+r.review} onSubmit={submit}>
  <p className="small muted">Payment confirmed by runner {new Date(r.reported_at).toLocaleString('en-GB',{timeZone:'Asia/Kathmandu'})} NPT{r.reported_trace?' · Transaction ID '+r.reported_trace:''}</p>
  {['accepted','failed'].includes(r.notice_state)&&<p className="small muted">{waiting?'Admin':'Runner'} email · {r.notice_state==='accepted'?'Accepted for sending':r.notice_state}</p>}
  {!open&&r.notice_state==='failed'&&<button disabled={busy} value="retry" formNoValidate className="text-link">Retry email</button>}
  {waiting&&!open&&<div className="decide"><button type="button" className="button primary" onClick={()=>toggle('approve')}><Check size={19}/>Approve</button><button type="button" className="button outline cancel" onClick={()=>toggle('reject')}><X size={18}/>Cancel</button></div>}
  {waiting&&open&&<div className={'decide-confirm '+open}>
   <TriangleAlert size={34}/><h3>{open==='approve'?'Approve':'Cancel'} {r.name}?</h3><p>{open==='approve'?'Their payment is confirmed and their pass is issued.':'Their registration is cancelled.'}</p><p className="final">This is final. It cannot be changed afterwards.</p>
   <div className="decide"><button disabled={busy} className="button primary" value={open}><Check size={19}/>Confirm {open==='approve'?'approval':'cancel'}</button><button type="button" disabled={busy} className="button outline" onClick={()=>toggle(false)}>Back</button></div>
  </div>}
  {error&&<p className="error" role="alert">{error}</p>}
 </form>
}

export function Notifications({request,member,keys,entries,paused}){
 const [notice,set]=useState(null);
 useEffect(()=>{
  if(paused)return;
  let active=true;
  async function poll(){
   if(document.hidden)return;
   const tokens=member?[]:keys();
   if(!member&&!tokens.length)return;
   try{
    const items=await request('notifications',{tokens});
    if(active)set(items.find(x=>{try{return localStorage.getItem('mp-seen-'+x.prn)!==String(x.reviewed_at)}catch{return true}})||null);
   }catch{}
  }
  poll();const timer=setInterval(poll,20000);document.addEventListener('visibilitychange',poll);
  return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',poll)};
 },[paused,member]);
 if(!notice||paused)return null;
 function dismiss(){try{localStorage.setItem('mp-seen-'+notice.prn,String(notice.reviewed_at))}catch{}set(null)}
 return <div className="payment-alert" role="status"><Bell size={20}/><button onClick={()=>{dismiss();entries()}}>{entryLabel(notice)} · {notice.review==='approved'?'Registration approved! View pass':notice.review==='rejected'?'Registration cancelled. See My ticket':'Check your transaction ID in My ticket'}</button><button aria-label="Dismiss notification" onClick={dismiss}>×</button></div>
}
