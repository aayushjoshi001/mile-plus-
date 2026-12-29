import {categories} from '../src/event.js';
import {hash} from './payment.js';

const clean=v=>typeof v==='string'?v.trim():'';
const normalize=v=>clean(v).toLowerCase();
const reply=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const fail=(error,status=400)=>reply({error},status);
const developer=env=>normalize(env.SUPER_ADMIN_EMAIL||env.ORGANIZER_EMAIL);
const validPhone=phone=>/^9[678]\d{8}$/.test(phone);

// Roles follow a verified sign-in email. Callers must have proved who owns it.
export async function staffAccess(env,email){
  const stored=await env.DB.prepare('SELECT email,revision,additional FROM club_admin WHERE id=1').first();
  const admin=stored?{email:stored.email,revision:stored.revision}:{email:normalize(env.CLUB_ADMIN_EMAIL),revision:0};
  const additional=JSON.parse(stored?.additional||'[]');
  if(additional.length)admin.additional=additional;
  const role=email&&email===developer(env)?'super_admin':email&&(email===admin.email||additional.includes(email))?'admin':'runner';
  return {role,admin};
}
// Only the Sites gateway sets these headers. Never infer permissions or entry
// ownership from a runner's editable contact fields.
export async function identity(request,env){
  const headers=request.headers;
  const id=clean(headers.get('oai-authenticated-user-id'));
  if(!id)return null;
  const email=normalize(headers.get('oai-authenticated-user-email'));
  let name=clean(headers.get('oai-authenticated-user-full-name'));
  if(['percent-encoded-utf-8','percent-encoded'].includes(headers.get('oai-authenticated-user-full-name-encoding'))){
    try{name=decodeURIComponent(name)}catch{name=''}
  }
  return {id,email,name:name.trim().slice(0,80),...await staffAccess(env,email)};
}
export async function memberView(db,user){
  if(!user)return null;
  const profile=await db.prepare('SELECT display_name AS name,phone,city,COALESCE(preferred_category,preferred_distance) AS distance FROM club_profiles WHERE user_id=?').bind(user.id).first();
  return {role:user.role,email:user.email,...(user.provider?{provider:user.provider}:{}),...(profile||{name:user.name,phone:'',city:'',distance:null}),
    ...(user.role==='super_admin'?{admin:user.admin}:{})};
}

async function changeAdmin(env,user,body){
  if(user.role!=='super_admin')return fail('Only the Super Admin can change club access.',403);
  if(body.confirm!==true||typeof body.email!=='string')return fail('Confirm the change first.');
  const email=normalize(body.email);
  if(email && (email.length>254||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)))return fail('Enter a valid Admin sign-in email.');
  if(email && email===developer(env))return fail('The developer already has Super Admin access.');
  const stale=()=>fail('The admin list changed. Refresh the page and try again.',409);
  const {revision}=user.admin;
  if(body.revision!==revision)return stale();
  const current=[user.admin.email,...(user.admin.additional||[])].filter(Boolean);
  let list;
  if(body.action==='add'){
    if(!email||current.includes(email))return fail('Enter a new Admin email.');
    list=[...current,email];
  }else if(body.action==='remove'){
    if(!current.includes(email))return stale();
    list=current.filter(value=>value!==email);
  }else if(body.action===undefined&&current.length<=1){
    // Older clients only understand one seat. Never overwrite a team.
    list=email?[email]:[];
  }else return fail('Choose an admin to add or remove.');
  const [primary='',...additional]=list;
  const result=revision===0?
    await env.DB.prepare('INSERT INTO club_admin(id,email,revision,additional) VALUES(1,?,1,?) ON CONFLICT(id) DO NOTHING').bind(primary,JSON.stringify(additional)).run():
    await env.DB.prepare('UPDATE club_admin SET email=?,additional=?,revision=revision+1 WHERE id=1 AND revision=?').bind(primary,JSON.stringify(additional),revision).run();
  if(!result.meta.changes)return stale();
  return reply({email:primary,revision:revision+1,...(additional.length?{additional}:{})});
}

export async function accountAPI(path,env,user,body){
  if(!user)return fail('Sign in to open your profile.',401);
  const db=env.DB;
  if(path==='/api/account/admin')return changeAdmin(env,user,body);
  if(path==='/api/account/save'){
    if(Object.keys(body).some(k=>!['name','city','phone','distance'].includes(k)))return fail('Only profile details can be edited.');
    const name=clean(body.name),city=clean(body.city),phone=clean(body.phone),distance=body.distance??null;
    const event=await db.prepare('SELECT config FROM race_settings WHERE id=1').first();
    const list=categories(event?JSON.parse(event.config):{});
    if(name.length<2||name.length>80||!/\p{L}/u.test(name)||city.length>60||/[\u0000-\u001f]/.test(name+city)||
        (phone&&!validPhone(phone))||(distance!==null&&!list.some(r=>r.id===String(distance))))
      return fail('Check your name, city, Nepal mobile number and preferred distance.');
    await db.prepare(`INSERT INTO club_profiles(user_id,display_name,phone,city,preferred_distance,preferred_category) VALUES (?,?,?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name,phone=excluded.phone,
      city=excluded.city,preferred_distance=excluded.preferred_distance,preferred_category=excluded.preferred_category`).bind(user.id,name,phone,city,typeof distance==='number'?distance:null,typeof distance==='string'?distance:null).run();
    return reply(await memberView(db,user));
  }
  if(path==='/api/account/entries'){
    const offset=Number.isSafeInteger(body.offset)&&body.offset>=0?body.offset:0;
    const {results}=await db.prepare('SELECT prn,name,distance,category_id,category_name,category_includes,fee,mode,status,review,created_at FROM entries WHERE owner_id=? ORDER BY created_at DESC,prn LIMIT 50 OFFSET ?').bind(user.id,offset).all();
    return reply(results);
  }
  if(path==='/api/account/link'){
    const {tokens,phone}=body;
    if(!validPhone(phone)||typeof phone!=='string'||!Array.isArray(tokens)||!tokens.length||tokens.length>30||
       !tokens.every(t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t)))return fail('Use the original browser and registration phone number.');
    const hashes=await Promise.all(tokens.map(hash));
    const marks=hashes.map(()=>'?').join(',');
    const {results}=await db.prepare('UPDATE entries SET owner_id=? WHERE owner_id IS NULL AND phone=? AND access_hash IN ('+marks+') RETURNING access_hash').bind(user.id,phone,...hashes).all();
    // Return only indexes of submitted keys, never their stored hashes.
    return reply({linked:results.map(row=>hashes.indexOf(row.access_hash))});
  }
  return fail('Unknown profile action.',404);
}
