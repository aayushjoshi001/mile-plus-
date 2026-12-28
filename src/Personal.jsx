import {ReportPayment} from './Reviews.jsx';
import {entryLabel} from './event.js';
import {useState,useRef} from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import {Copy,Check,Download,RefreshCw,ScanLine,Pause} from 'lucide-react';

async function readQr(file){
 if(file.size>12*1024*1024)throw Error('Choose an image under 12 MB.');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  const scale=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight));
  canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const data=ctx.getImageData(0,0,canvas.width,canvas.height);
  const code=jsQR(data.data,data.width,data.height);
  if(!code?.data||code.data.includes('\uFFFD'))throw Error('No readable QR found. Crop a clear screenshot around the QR and try again.');
  const preview=await QRCode.toDataURL(code.data,{width:660,margin:4,errorCorrectionLevel:'M'});
  return {preview,payload:code.data};
 }finally{URL.revokeObjectURL(url)}
}
export function PersonalCheckout({entry,access,request,refresh,qr,busy,check,simple}){
 const [copied,setCopied]=useState(false);
 async function copy(){
  try{await navigator.clipboard.writeText(entry.prn);setCopied(true);setTimeout(()=>setCopied(false),2000)}
  catch{window.prompt('Copy your payment note',entry.prn)}
 }
 if(simple)return <div className="personal pay-simple">
  <p className="pay-cat"><b>{entryLabel(entry)}</b><span>{entry.name}</span></p>
  <div className="note-box"><small>Enter this code in payment remarks</small><button className="copy-note" title="Copy code" onClick={copy}>{entry.prn}{copied?<Check size={18}/>:<Copy size={18}/>}</button></div>
  <div className="qr">{qr?<img src={qr} alt="Organizer’s Fonepay receiving QR"/>:'Preparing QR…'}</div>
  <p className="pay-payee">Pay to <strong>{entry.payee}</strong></p>
  <div className="pay-total"><span>Amount to pay</span><strong>{'NPR '+entry.fee.toLocaleString('en-US')}</strong></div>
  <ReportPayment key="new" {...{entry,access,request,refresh}}/>
 </div>
 return <div className="personal">
  {entry.review?null:entry.qr?
   <><div className="qr">{qr?<img src={qr} alt="Organizer’s Fonepay receiving QR"/>:'Preparing QR…'}</div>
   <p>Scan or save this QR. Check that the recipient is <strong>{entry.payee}</strong> and enter the exact fee.</p>
   <div className="note-box"><small>Enter this code in payment remarks</small><button className="copy-note" title="Copy payment note" onClick={copy}>{entry.prn}{copied?<Check size={18}/>:<Copy size={18}/>}</button>{copied&&<small role="status">Copied</small>}</div>
   {qr&&<a className="button outline full" href={qr} download={'Mile-Plus-'+entry.prn+'.png'}><Download size={17}/> Save QR</a>}
   <p className="small muted">After paying, return here and press Confirm payment & register. The club will review your payment manually.</p>
   </>:<p className="demo">This QR is no longer active. Keep your entry reference and contact the organizer before paying.</p>}
  {entry.payee&&<ReportPayment key={entry.review||'new'} {...{entry,access,request,refresh}}/>}
  <button disabled={busy} className="button outline full" onClick={check}><RefreshCw size={16}/>Refresh admin decision</button>
 </div>
}

export function Payments({config,request,update}){
 const {profile}=config;
 const [image,setImage]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[msg,message]=useState('');
 const running=useRef(false);
 function reset(){setError('');message('')}
 async function execute(fn){
  if(running.current)return;
  running.current=true;setBusy(true);reset();
  try{await fn()}catch(ex){setError(ex.message)}finally{running.current=false;setBusy(false)}
 }
 function upload(e){
  const file=e.target.files?.[0];if(!file)return;
  setImage(null);e.target.value='';
  execute(async()=>setImage(await readQr(file)));
 }
 function setup(e){
  e.preventDefault();
  const payee=e.currentTarget.elements.payee.value;
  execute(async()=>{
    const data=await request('organizer/qr',{action:'configure',payee,payload:image.payload,confirm:true});
    setImage(null);update(data);message('Receiving QR saved. New registrations will use this account.');
  });
 }
 function toggle(){
  execute(async()=>{
   const data=await request('organizer/qr',{key:profile.key,action:profile.enabled?'pause':'resume'});
   update(data);message(profile.enabled?'QR payments paused.':'QR payments active.');
  });
 }
 return <div className="payments">
  <h3>Manual Fonepay payments</h3>
  <p className="small muted">Upload your receiving QR. Runners pay in their banking app and confirm on this site. Only an admin can approve an entry.</p>
  <p className="small muted">Check each incoming credit in Fonepay before approving the runner.</p>
  {profile&&<div className="profile"><span><b>{profile.payee}</b><small>{profile.enabled?'Personal QR active':'Payments paused'}</small></span>
   <button className="button outline mini" disabled={busy} onClick={toggle}>{profile.enabled?<><Pause size={16}/>Pause</>:'Resume'}</button></div>
  }
  <label className={'file-label '+((busy)?'disabled':'')}><ScanLine size={19}/>{profile?'Replace QR image':'Choose QR image'}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={upload}/></label>
  {image&&<form onSubmit={setup}>
    <img className="qr-preview" src={image.preview} alt="Check your QR in your banking app"/>
    <label>Recipient shown by the banking app<input name="payee" required minLength={2} maxLength={80} placeholder="Exact account name"/></label>
    <label className="toggle"><input type="checkbox" required/>I scanned this preview and verified the recipient. The QR accepts any amount.</label>
    <p className="muted small">Saving makes this QR available to registered runners. Changing it hides the old QR on pending entries.</p>
    <button disabled={busy} className="button primary full">Save and activate QR</button>
    <button type="button" className="button outline full" onClick={()=>setImage(null)}>Cancel</button>
  </form>}
  {error&&<p role="alert" className="error">{error}</p>}
  {msg&&<p role="status" className="notice">{msg}</p>}
 </div>
}
