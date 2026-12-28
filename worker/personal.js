import {hash} from './payment.js';
const clean=v=>typeof v==='string'?v.trim():'';

export const getProfile=db=>db.prepare('SELECT * FROM payment_profile WHERE id=1').first();
export const checkoutMode=profile=>profile?.enabled?'personal':'offline';
export function publicConfig(env,event,organizer,open,profile,member) {
  return {event,organizer,signedIn:!!member,member,mode:checkoutMode(profile),open,
    ...(organizer?{profile:profile?{payee:profile.payee,enabled:!!profile.enabled,key:profile.account_key}:null}:{})};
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
