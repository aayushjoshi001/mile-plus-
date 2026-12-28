import {hash} from './payment.js';
const clean=v=>typeof v==='string'?v.trim():'';

export const getProfile=db=>db.prepare('SELECT * FROM payment_profile WHERE id=1').first();
export const checkoutMode=profile=>profile?.enabled?'personal':'offline';
export function publicConfig(env,event,organizer,open,profile,member) {
  return {event,organizer,signedIn:!!member,member,mode:checkoutMode(profile),open,
    ...(organizer?{profile:profile?{payee:profile.payee,enabled:!!profile.enabled,key:profile.account_key}:null}:{})};
}
// Tells the admin which check failed. The checks themselves are in setProfile.
export function profileProblem(body){
  if(body.action!=='configure')return 'The payment settings changed. Refresh the page and try again.';
  const payee=clean(body.payee),payload=typeof body.payload==='string'?body.payload.trim():'';
  if(payee.length<2||payee.length>80)return 'Type the account name your banking app shows, 2 to 80 characters.';
  if(body.confirm!==true)return 'Tick the box to confirm you checked the QR.';
  if(/^https?:/i.test(payload)){
    let host='a website';try{host=new URL(payload).hostname}catch{}
    return 'This QR opens a website link ('+host.slice(0,80)+'), not a payment. Save your receiving QR from your banking or Fonepay app and choose that image.';
  }
  if(payload.length<12)return 'This QR has too little information to be a payment QR. Choose your receiving QR from your banking or Fonepay app.';
  if(new TextEncoder().encode(payload).length>1800)return 'This QR holds too much information to be a payment QR. Choose your receiving QR from your banking or Fonepay app.';
  return 'This does not look like a payment QR. Choose your receiving QR from your banking or Fonepay app.';
}
export async function setProfile(db,body) {
  if(body.action==='pause'||body.action==='resume'){
    const res=await db.prepare('UPDATE payment_profile SET enabled=? WHERE id=1 AND account_key=?').bind(body.action==='resume'?1:0,clean(body.key)).run();
    return Boolean(res.meta.changes);
  }
  const payee=clean(body.payee),payload=body.payload;
  if(body.action!=='configure'||body.confirm!==true||payee.length<2||payee.length>80||typeof payload!=='string'||
     payload.length<12||new TextEncoder().encode(payload).length>1800||/[\x00-\x08\x0E-\x1F]/.test(payload)||/^(?:https?:|data:|javascript:|Mile Plus checkout demo|Stride checkout demo)/i.test(payload.trim()))return false;
  const key=await hash(payload);
  await db.prepare(`INSERT INTO payment_profile(id,payload,payee,account_key,enabled) VALUES(1,?,?,?,1)
    ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,payee=excluded.payee,account_key=excluded.account_key,enabled=1`).bind(payload,payee,key).run();
  return true;
}
