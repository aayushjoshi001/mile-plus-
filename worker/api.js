import {imageId,uploadArt,readArt,knownArt} from './art.js';
import {report,reviewAction,runnerMail,validEmail} from './reviews.js';
import {runnerIdentity,authSettings,configureAuth,standalone} from './supabase.js';
import {identity,memberView,accountAPI} from './accounts.js';
import {albumAPI} from './albums.js';
import { defaults, isOpen, races, categories, themes, presetCovers, ticketLimit } from '../src/event.js';
import { hash, hex } from './payment.js';

import {checkoutMode, getProfile, publicConfig, setProfile, profileProblem} from './personal.js';

const reply=(object,status=200)=>Response.json(object,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const fail=(message,status=400)=>reply({error:message},status);
const str=v=>typeof v==='string'?v.trim():'';
const query=(db,s,...args)=>args.length?db.prepare(s).bind(...args):db.prepare(s);
const get=(db,s,...args)=>query(db,s,...args).first();
const mutate=(db,s,...args)=>query(db,s,...args).run();
async function settings(db){
  const row=await get(db,'SELECT config FROM race_settings WHERE id=1');
  return row?JSON.parse(row.config):defaults;
}
function reelOk(v){try{const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password)return false;if(['instagram.com','www.instagram.com'].includes(u.hostname))return /^\/(?:[\w.]+\/)?(?:p|reel|reels)\/[\w-]+/.test(u.pathname);if(['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname))return u.pathname.startsWith('/shorts/')||(u.pathname==='/watch'&&!!u.searchParams.get('v'));if(u.hostname==='youtu.be')return /^\/[\w-]{6,20}$/.test(u.pathname);return /\.(mp4|webm)$/i.test(u.pathname)}catch{return false}}
function parseSettings(data){
  const {date,open,fees,times}=data;
  const list=categories(data);
  if(!Array.isArray(list)||!list.length||list.length>40)return null;
  const normalized=[];
  for(const r of list){
    if(!r||typeof r.id!=='string'||!/^(5|10|21|[a-f0-9]{32})$/.test(r.id)||
       !str(r.name)||r.name.length>40||!races.some(a=>a.km===r.artwork)||
       !(r.km===null||Number.isFinite(r.km)&&r.km>0&&r.km<=9999&&Math.abs(r.km*1000-Math.round(r.km*1000))<1e-6)||
       str(r.description).length>300||str(r.includes).length>400||
       normalized.some(c=>c.id===r.id||c.km===r.km&&c.name.toLowerCase()===str(r.name).toLowerCase()))return null;
    if((r.cover&&!imageId(r.cover)&&!presetCovers.includes(r.cover))||(r.beaconImage&&!imageId(r.beaconImage)))return null;
    normalized.push({...(r.cover?{cover:r.cover}:{}),...(r.beaconImage?{beaconImage:r.beaconImage}:{}),id:r.id,km:r.km,name:str(r.name),artwork:r.artwork,description:str(r.description),includes:str(r.includes)});
  }
  const title=str(data.title),subtitle=str(data.subtitle),venue=str(data.venue);
  if (!title || title.length>15 || !subtitle || subtitle.length>15 || !venue || venue.length>56 ||
      !/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date ||
      typeof open!=='boolean' || !Array.isArray(fees) || fees.length!==list.length || (!data.categories&&new Set(fees).size!==list.length) ||
      !fees.every(v=>Number.isSafeInteger(v)&&v>0&&v<=999999) ||
      !Array.isArray(times) || times.length!==list.length || !times.every(v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v))) return null;
  return {date,open,fees,times,categories:normalized,title,subtitle,venue,pickup:str(data.pickup).slice(0,120)};
}
function entryView(row,profile=null){
  const {prn,mode,name,distance,fee,status,paid_at,trace,beacon,review,channel}=row;
  const current=channel==='personal'&&profile?.account_key===row.merchant;
  // Historical passes remain readable. Old gateway orders never initiate a payment.
  return {created_at:row.created_at,beacon_image:row.beacon_image,artwork:row.artwork,category_id:row.category_id,category_name:row.category_name,category_time:row.category_time,category_description:row.category_description,category_includes:row.category_includes,prn,mode,name,distance,fee,status,paid_at,trace,beacon,review,channel,
    payee:current?profile.payee:null,
    qr:current&&profile.enabled&&status==='pending'&&!review?profile.payload:null};
}
// Mobile networks and event Wi-Fi put many runners behind one address. Signed-in runners are counted by
// account instead, and guests share a higher limit per address.
async function rateLimit(request,db,ownerId){
  const period=10*60*1000;
  const key = await hash((ownerId?'user:'+ownerId:request.headers.get('cf-connecting-ip')||'shared')+':'+Math.floor(Date.now()/period));
  await mutate(db,'DELETE FROM attempts WHERE expires < ?', Date.now());
  const row=await get(db,'INSERT INTO attempts VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1 RETURNING count',key,Date.now()+period);
  return row.count>(ownerId?40:200);
}
// A short code per runner, typed into the payment remarks so the admin can match the payment. No 0/O/1/I mix-ups.
const codeLetters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
async function newCode(db){
  for(let i=0;i<10;i++){
    const code='MP'+Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>codeLetters[b%32]).join('');
    if(!await get(db,'SELECT 1 AS found FROM entries WHERE prn=?',code))return code;
  }
  throw Error('Could not create a registration code.');
}
async function start(request,env,config,body,access,ownerId,memberEmail=''){
  const db=env.DB, profile=await getProfile(db), current=checkoutMode(profile);
  if(current==='offline')return fail('Payments are unavailable. Please check back later.',503);
  const existing=await get(db,'SELECT * FROM entries WHERE access_hash=?', access);
  if(existing)return existing.owner_id===ownerId?reply(entryView(existing,profile)):fail('Entry not found.',404);
  if (!isOpen(config))return fail('Registration is closed.',409);
  const name=str(body.name),phone=str(body.phone).replace(/[\s-]/g,'').replace(/^(\+?977)(?=9\d{9}$)/,''),email=str(body.email)||str(memberEmail);
  const list=categories(config);
  const index=list.findIndex(r=>r.id===(body.categoryId??String(body.distance))&&r.km===body.distance);
  const category=list[index];
  if(index<0&&body.categoryId)return fail('This category changed. Refresh to see current options.',409);
  if(category&&body.categoryId&&body.categoryVersion!==undefined&&body.categoryVersion!==JSON.stringify([category,config.times[index]]))return fail('Category details changed. Refresh before registering.',409);
  if(index<0 || name.length<2 || name.length>80 || !/\p{L}/u.test(name) || !/^9[678]\d{8}$/.test(phone) ||
    email.length>128 || (email && !validEmail(email)))return fail('Check your name, Nepal mobile number and email address.');
  if(!email)return fail('Enter your email address to continue.');
  const fee=config.fees[index];
  if(body.fee!==fee||body.mode!==current)return fail('The price or payment mode changed. Refresh this page to see the current options.',409);
  if(await rateLimit(request,db,ownerId))return fail('Too many registrations. Wait a few minutes before trying again.',429);
  const prn=await newCode(db);
  await mutate(db,`INSERT INTO entries (prn,access_hash,mode,merchant,name,email,phone,distance,fee,created_at,channel,owner_id,artwork,category_id,category_name,category_time,category_description,category_includes,beacon_image,beacon)
    SELECT ?,?,'live',?,?,?,?,?,?,?,'personal',?,?,?,?,?,?,?,?,(SELECT COALESCE(MAX(beacon),0)+1 FROM entries)
    WHERE (SELECT COUNT(*) FROM entries WHERE (owner_id=? OR phone=? OR lower(email)=?) AND mode='live'
     AND review IS NOT 'rejected' AND (status='paid' OR review IS NOT NULL OR created_at>?))<? ON CONFLICT(access_hash) DO NOTHING`,
    prn,access,profile.account_key,name,email,phone,body.distance,fee,Date.now(),ownerId,category.artwork,category.id,category.name,config.times[index],category.description,category.includes,category.beaconImage||null,
    // One person is the same account, phone or email. Cancelled entries do not count, nor do unconfirmed ones after a day.
    ownerId,phone,email.toLowerCase(),Date.now()-86400000,ticketLimit);
  const row=await get(db,'SELECT * FROM entries WHERE access_hash=?',access);
  if(!row)return fail('You have reached the limit of '+ticketLimit+' tickets per person, or this email or phone number is already used for '+ticketLimit+' tickets. Use the runner’s own email and phone number, or remove an unpaid registration you do not need.',409);
  return row.owner_id===ownerId?reply(entryView(row,profile)):fail('Entry not found.',404);

}
export async function api(request,ownerEnv,ctx){
  const path=new URL(request.url).pathname;
  if(request.method!=='GET'){
    const origin=request.headers.get('origin');
    const site=request.headers.get('sec-fetch-site');
    if((site&&site!=='same-origin'&&site!=='none')||(origin&&origin!==new URL(request.url).origin))return fail('Unsupported request.',403);
  }
  if(request.method==='GET'&&path.startsWith('/api/albums'))return albumAPI(request,ownerEnv,path,false);
  if(request.method==='GET'&&path.startsWith('/api/art/'))return readArt(ownerEnv,path.slice(9));
  const bearer=request.headers.get('x-runner-token');
  // Gateway headers can be forged on any host where Supabase is the sign-in.
  const user=bearer!==null?await runnerIdentity(ownerEnv,bearer):standalone(ownerEnv)?null:await identity(request,ownerEnv);
  if(bearer!==null&&!user)return fail('Your session expired. Sign in again.',401);
  const organizer=user?.role==='super_admin'||user?.role==='admin';
  if(path==='/api/art'&&request.method==='POST')return organizer?uploadArt(request,ownerEnv):fail('Admin access required.',403);
  if(path==='/api/albums'||path.startsWith('/api/albums/'))return albumAPI(request,ownerEnv,path,organizer);
  const db=ownerEnv.DB;
  const configReply=async(env,saved)=>{
    // Together, not in turn: every page waits for this before it can show the club's design.
    const [event,profile,member,emailRequired,runnerAuth]=await Promise.all([saved,getProfile(db),memberView(db,user),runnerMail(ownerEnv),authSettings(ownerEnv)]);
    return reply({...publicConfig(env,event,organizer,isOpen(event),profile,member),emailRequired,runnerAuth});
  };
  if(request.method==='GET' && path==='/api/event'){
    return configReply(ownerEnv,settings(db));
  }
  if(request.method!=='POST' || request.headers.get('content-type')?.split(';')[0]!=='application/json')return fail('Unsupported request.',403);
  const limit=organizer&&path==='/api/organizer/save'?131072:4096;
  if(Number(request.headers.get('content-length'))>limit)return fail('Request too large.',413);
  const raw=await request.text();
  if(raw.length>limit)return fail('Request too large.',413);
  let body;
  try{body=JSON.parse(raw)}catch{}
  if(!body || typeof body!=='object')return fail('Invalid registration.');
  if(path==='/api/account/supabase'){
    if(user?.role!=='super_admin')return fail('Super Admin required.',403);
    const settings=await configureAuth(ownerEnv,body);
    return settings?reply({connected:true}):fail('Check the URL, publishable key, and that signups and email are enabled. A connected project cannot be replaced here.');
  }
  if(path==='/api/notifications'){
    const sql="SELECT prn,distance,category_name,review,reviewed_at FROM entries WHERE review IN ('approved','check','rejected') AND ";
    const end=' ORDER BY reviewed_at DESC LIMIT 20';
    if(user)return reply((await query(db,sql+'owner_id=?'+end,user.id).all()).results);
    if(!Array.isArray(body.tokens)||!body.tokens.length||body.tokens.length>30||!body.tokens.every(t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t)))return fail('Missing entry keys.');
    const hashes=await Promise.all(body.tokens.map(hash));
    return reply((await query(db,sql+'owner_id IS NULL AND access_hash IN ('+hashes.map(()=>'?').join(',')+')'+end,...hashes).all()).results);
  }
  if(path.startsWith('/api/account/'))return accountAPI(path,ownerEnv,user,body);
  const env=ownerEnv;
  if(path.startsWith('/api/organizer/')){
    if(!organizer)return fail('Sign in with the organizer account.',403);
    const action=path.slice('/api/organizer/'.length);
    if(['mail','review','retry'].includes(action)){
      if(action==='mail'&&body.action==='connect'&&await rateLimit(request,db,user.id))return fail('Too many requests.',429);
      return reviewAction(ownerEnv,user,action,body,ctx);
    }
    if(path==='/api/organizer/qr'){
      if(!await setProfile(db,body))return fail(profileProblem(body));
      const event=await settings(db);
      return configReply(env,event);
    }
    if(path==='/api/organizer/save'){
      const event=parseSettings(body);
      if(!event)return fail('Check your event details. Give each category a unique name and distance combination, a positive whole-rupee fee and a start time.');
      const previous=await settings(db);
      event.categoryColors={...previous.categoryColors};
      if(previous.brand)event.brand=previous.brand;
      if(previous.theme)event.theme=previous.theme;
      for(const {id} of event.categories){
        const color=body.categoryColors?.[id];
        if(color===undefined)continue;
        if(typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color))return fail('Select a valid category color.');
        event.categoryColors[id]=color.toLowerCase();
      }
      if(!await knownArt(db,event.categories))return fail('Upload the selected images again.');
      await mutate(db,'INSERT INTO race_settings VALUES (1,?) ON CONFLICT(id) DO UPDATE SET config=excluded.config',JSON.stringify(event));
      return configReply(env,event);
    }
    if(path==='/api/organizer/brand'){
      const ids=Array.isArray(body.banners)?body.banners:null,logos=Array.isArray(body.partners)?body.partners:null;
      if(!ids||!logos||ids.length>6||logos.length>12||!ids.every(imageId)||new Set(ids).size!==ids.length)return fail('Check the banner photos.');
      const partners=[];
      for(const p of logos){
        const name=str(p?.name),w=Number(p?.w),h=Number(p?.h);
        if(!imageId(p?.id)||name.length<2||name.length>60||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>4000||h>4000)return fail('Give every logo a name and image.');
        partners.push({id:p.id,name,w,h});
      }
      if(!await knownArt(db,[...ids.map(id=>({cover:id})),...partners.map(p=>({cover:p.id}))]))return fail('Upload the images again.');
      let prizes;
      if(body.prizes!==undefined){
        if(!Array.isArray(body.prizes)||body.prizes.length!==3)return fail('Fill in the three prizes.');
        prizes=body.prizes.map(p=>({reward:str(p?.reward).slice(0,70),note:str(p?.note).slice(0,140)}));
        if(prizes.some(p=>!p.reward))return fail('Give every prize a name.');
      }
      let welcome;
      if(body.welcome!==undefined){
        const w=body.welcome;
        welcome={heading:str(w?.heading).slice(0,40),message:str(w?.message).slice(0,240),button:str(w?.button).slice(0,24),enabled:w?.enabled!==false};
        if(!welcome.message||!welcome.button)return fail('Give the welcome a message and a button label.');
      }
      let hero;
      if(body.hero!==undefined){
        const h=body.hero,t=(v,n)=>str(v).slice(0,n);
        hero={line1:t(h?.line1,40),line2:t(h?.line2,40),badge:t(h?.badge,20),register:t(h?.register,24),reel:t(h?.reel,24),reelUrl:t(h?.reelUrl,300)};
        if(hero.reelUrl&&!reelOk(hero.reelUrl))return fail('The reel link must be an https Instagram reel, a YouTube link or a direct .mp4 link.');
      }
      const previous=await settings(db);
      const event={...previous,brand:{...previous.brand,banners:ids,partners,...(hero?{hero}:{}),...(welcome?{welcome}:{}),...(prizes?{prizes}:{}),...(typeof body.showPrizes==='boolean'?{showPrizes:body.showPrizes}:{})}};
      await mutate(db,'INSERT INTO race_settings VALUES (1,?) ON CONFLICT(id) DO UPDATE SET config=excluded.config',JSON.stringify(event));
      return configReply(env,event);
    }
    if(path==='/api/organizer/theme'){
      if(user?.role!=='super_admin')return fail('Only the Super Admin can change the site theme.',403);
      if(!themes.some(t=>t.id===body.theme))return fail('Choose one of the listed themes.');
      const event={...await settings(db),theme:body.theme};
      await mutate(db,'INSERT INTO race_settings VALUES (1,?) ON CONFLICT(id) DO UPDATE SET config=excluded.config',JSON.stringify(event));
      return configReply(env,event);
    }
    if(path==='/api/organizer/list'){
      const rows=await query(db,'SELECT prn,beacon,name,phone,email,distance,category_id,category_name,category_time,category_description,category_includes,fee,mode,status,created_at,paid_at,trace,review,reported_trace,reported_remark,reported_at,reviewed_at,notice_state FROM entries ORDER BY created_at DESC,prn LIMIT 250 OFFSET ?',Number.isSafeInteger(body.offset)&&body.offset>=0?body.offset:0).all();
      return reply(rows.results);
    }
    return fail('Unknown action.',404);
  }
  let row;
  if(path!=='/api/start'&&typeof body.prn==='string'){
    if(!user)return fail('Sign in to view this entry.',401);
    row=await get(db,'SELECT * FROM entries WHERE prn=? AND owner_id=?',body.prn,user.id);
  }else{
    if(typeof body.token!=='string'||!/^[a-f0-9]{64}$/.test(body.token))return fail('Invalid entry key.',400);
    const access=await hash(body.token);
    if(path==='/api/start')return start(request,env,await settings(db),body,access,user?.id??null,user?.email);
    row=await get(db,'SELECT * FROM entries WHERE access_hash=?',access);
  }
  if(!row||(row.owner_id!==null&&row.owner_id!==user?.id))return fail('Entry not found.',404);
  if(path==='/api/report')return report(ownerEnv,row,body,ctx);
  if(path==='/api/cancel'){
    // Only an entry nobody has confirmed. Once a payment is reported the club decides.
    if(body.confirm!==true)return fail('Confirm that you want to remove this registration.');
    const result=await mutate(db,"DELETE FROM entries WHERE prn=? AND status='pending' AND review IS NULL",row.prn);
    return result.meta.changes?reply({removed:true}):fail('This payment was already confirmed. Check My ticket.',409);
  }
  if(path==='/api/status')return reply(entryView(row,await getProfile(db)));
  return fail('Unknown action.',404);
}
