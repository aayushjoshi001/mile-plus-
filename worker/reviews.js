import {gmailUrl,sendGmail} from './gmail.js';
import {encrypt,decrypt} from './connection.js';

// Set PUBLIC_URL on every host except the original site.
const site=env=>env.PUBLIC_URL?.trim().replace(/\/*$/,'/')||'https://mile-plus-run-club-chitwan.binayak-gaut-6211.chatgpt.site/';
const clean=v=>typeof v==='string'?v.trim():'';
export const validEmail=v=>!!v&&v.length<=254&&/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(v);
const transaction=v=>/^[A-Z0-9][A-Z0-9_.:/-]{3,79}$/.test(v);
const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const fail=(error,status=400)=>response({error},status);
const getEntry=(db,prn)=>db.prepare("SELECT * FROM entries WHERE prn=? AND mode='live' AND channel='personal'").bind(prn).first();
async function mailConfig(env){
 const row=await env.DB.prepare('SELECT sealed FROM notification_config WHERE id=1').first();
 return row?decrypt(env,row.sealed,'notifications'):null;
}
const testSender=config=>config.provider!=='gmail'&&config.from.toLowerCase().endsWith('@resend.dev');
export async function runnerMail(env){
 try{const config=await mailConfig(env);return !!config&&!testSender(config)}catch{return false}
}
async function send(config,to,subject,text,id){
 if(config.provider==='gmail')return sendGmail(config,to,subject,text,id);
 const result=await fetch('https://api.resend.com/emails',{
  method:'POST',redirect:'manual',signal:AbortSignal.timeout(8000),
  headers:{Authorization:'Bearer '+config.key,'Content-Type':'application/json','Idempotency-Key':id},
  body:JSON.stringify({from:'Mile Plus Run Club <'+config.from+'>',to:[to],subject,text})
 });
 return result.ok&&!!(await result.json()).id;
}
async function setup(env,body){
 if(body.action==='read'){
  const config=await mailConfig(env);
  return response(config?{enabled:true,provider:config.provider||'resend',url:config.url,testOnly:testSender(config),from:config.from,to:config.to}:{enabled:false});
 }
 if(body.confirm!==true)return fail('Confirm email settings.');
 if(body.action==='disable'){
  await env.DB.prepare('DELETE FROM notification_config WHERE id=1').run();
  return response({enabled:false});
 }
 const gmail=body.provider==='gmail';
 const config={to:clean(body.to),key:clean(body.key),...(gmail?{provider:'gmail',url:clean(body.url)}:{from:clean(body.from)})};
 if(gmail){
  if(body.action!=='connect'||!validEmail(config.to)||!gmailUrl.test(config.url)||!/^\w{64}$/.test(config.key))return fail('Check the admin inbox, Google web app URL and 64-character pairing key.');
 }else
 if(body.action!=='connect'||!validEmail(config.to)||!validEmail(config.from)||!/^re_[A-Za-z0-9_-]{8,200}$/.test(config.key))return fail('Check the inbox, verified sender and Resend API key.');
 const sealed=await encrypt(env,config,'notifications');
 let sent=false;
 try{sent=await send(config,config.to,'Mile Plus • Payment alerts test','This inbox will receive manual payment alerts. Review credits in Fonepay before approving registrations.\n'+site(env)+'#reviews',crypto.randomUUID())}catch{}
 if(!sent&&gmail)return fail('Gmail did not confirm the test. Check your pairing key, deployment access and daily quota. Previous settings are unchanged.',502);
 if(!sent&&testSender(config))return fail('Use your Resend account email as the admin inbox and check your sending key. Previous settings are unchanged.',502);
 if(!sent)return fail('Test email failed. Check the verified sender, recipient and Resend key. Previous settings are unchanged.',502);
 await env.DB.prepare('INSERT INTO notification_config VALUES(1,?) ON CONFLICT(id) DO UPDATE SET sealed=excluded.sealed').bind(sealed).run();
 return response({enabled:true,provider:config.provider||'resend',url:config.url,testOnly:testSender(config),to:config.to,from:config.from});
}
async function deliver(env,row){
 const waiting=row.review==='waiting',paid=row.status==='paid';
 if(!row.review||(waiting&&paid))return 'skipped';
 const amount=[row.category_name,row.distance?row.distance+'K':''].filter(Boolean).join(' · ')+' · NPR '+row.fee.toLocaleString('en-US');
 const subject='Mile Plus • '+(waiting?'Payment review':paid?'Registration approved':row.review==='rejected'?'Registration cancelled':'Check payment details')+' • '+amount;
 const text=waiting?
  'A runner reported a payment.\nCategory and expected fee: '+amount+'\nRegistration: '+row.prn+'\n\nConfirmed by: '+row.name+'\nPhone: '+row.phone+'\nEmail: '+(row.email||'Not given')+'\nRemark typed by runner: '+(row.reported_remark||'Not given')+
  '\nReported transaction: '+(row.reported_trace||'Not given. Check the payment remarks for the registration code')+'\n\nCompare the incoming credit and reference in your Fonepay account. Approve only from Organizer → Runners.\n'+site(env)+'#reviews':
  (paid?'Congratulations! Your registration is approved. Open My ticket for your race pass and beacon pickup details.':row.review==='rejected'?'Your registration was cancelled by the club because the payment could not be matched. Contact the organizer if you believe this is a mistake.':'We could not match your payment. Open My entry to check your transaction ID. Do not pay again.')+
  '\n'+amount+'\nRegistration: '+row.prn+'\nUse your original account or browser.\n'+site(env)+'#entries';
 let state='failed';
 try{
  const config=await mailConfig(env);
  if(!waiting&&!validEmail(row.email))state='in-app only';
  else if(!config)state='not configured';
  else if(!waiting&&testSender(config))state='in-app only';
  else if(await send(config,waiting?config.to:row.email,subject,text,[row.prn,row.reported_at,row.review].join('-')))state='accepted';
 }catch{}
 await env.DB.prepare("UPDATE entries SET notice_state=? WHERE prn=? AND reported_at=? AND review=? AND notice_state IS NOT 'accepted'").bind(state,row.prn,row.reported_at,row.review).run();
 return state;
}
export async function notifyReview(env,prn,ctx){
 const run=async()=>{
  const row=await getEntry(env.DB,prn);
  if(row?.review)await deliver(env,row);
 };
 const job=run().catch(()=>{});
 if(ctx?.waitUntil)ctx.waitUntil(job);else await job;
}
export async function report(env,row,body,ctx){
 if(row.channel!=='personal'||row.mode!=='live'||row.status!=='pending')return fail('This entry cannot be submitted for manual review.',409);
 const trace=clean(body.transaction).toUpperCase();
 const remark=clean(body.remark).replace(/[\p{C}\s]+/gu,' ').trim();
 if(remark.length>80)return fail('Keep the payment remark under 80 characters.');
 if(body.confirm!==true||(trace&&!transaction(trace))||(row.review==='check'&&!trace))return fail('Check the transaction ID from your receipt.');
 if(row.review==='waiting')return row.reported_trace===trace?response({review:'waiting'}):fail('This payment is already in review.',409);
 const now=Date.now();
 const result=await env.DB.prepare(`UPDATE entries SET review='waiting',reported_at=?,reported_trace=?,reported_remark=?,notice_state='queued'
  WHERE prn=? AND status='pending' AND (review IS NULL OR review='check')
  AND EXISTS(SELECT 1 FROM payment_profile WHERE id=1 AND account_key=entries.merchant)`).bind(now,trace,remark,row.prn).run();
 if(!result.meta.changes)return fail('The entry or receiving account changed. Refresh and contact the club.',409);
 await notifyReview(env,row.prn,ctx);
 return response({review:'waiting'});
}

export async function reviewAction(env,user,action,body,ctx){
 if(action==='mail'){
  if(body.action!=='read'&&user.role!=='super_admin')return fail('Only the Super Admin can change payment emails.',403);
  return setup(env,body);
 }
 const db=env.DB,row=await getEntry(db,clean(body.prn));
 if(!row||!row.review||body.reportedAt!==row.reported_at||body.review!==row.review)return fail('Review changed. Refresh the list.',409);
 if(action==='retry'){
  if(!['failed','not configured','queued'].includes(row.notice_state))return fail('No email needs a retry.',409);
  return response({delivery:await deliver(env,row)});
 }
 if(row.status!=='pending'||row.review!=='waiting'||body.confirm!==true)return fail('Refresh and confirm the pending review.',409);
 const approve=body.decision==='approve',reject=body.decision==='reject';
 if(!approve&&!reject&&body.decision!=='check')return fail('Select a decision.');
 const given=clean(body.transaction).toUpperCase();
 if(approve&&(body.amount!==row.fee||body.distance!==row.distance||(row.reported_trace&&given!==row.reported_trace)||(given&&!transaction(given))))return fail('Amount, category and transaction ID must match the entry and the received credit.');
 const trace=approve?(row.reported_trace||given||null):null,outcome=approve?'approved':reject?'rejected':'check';
 const now=Date.now();
 const result=await db.prepare(`UPDATE OR IGNORE entries SET review=?,reviewed_at=?,reviewed_by=?,notice_state='queued',status=?,paid_at=?,trace=?
  WHERE prn=? AND status='pending' AND channel='personal' AND mode='live' AND review='waiting' AND reported_at=? AND fee=? AND reported_trace=?
  AND EXISTS(SELECT 1 FROM payment_profile WHERE id=1 AND account_key=entries.merchant)
  AND NOT EXISTS(SELECT 1 FROM entries WHERE mode='live' AND upper(trace)=?)`)
  .bind(outcome,now,user.id,approve?'paid':'pending',approve?now:null,trace,row.prn,row.reported_at,row.fee,row.reported_trace,trace).run();
 if(!result.meta.changes)return fail('Transaction already used, receiving account changed or another organizer reviewed this entry.',409);
 await notifyReview(env,row.prn,ctx);
 return response({review:outcome});
}
