// Only public Supabase configuration is exposed. Never forward staff identity.
function parse(env){
 const url=env.SUPABASE_URL?.trim().replace(/\/$/,'');
 const key=env.SUPABASE_PUBLISHABLE_KEY?.trim();
 return /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)&&/^sb_publishable_[\w-]+$/.test(key)?{url,key}:null;
}
export async function authSettings(env){
 const preset=parse(env);
 if(preset)return preset;
 const row=await env.DB.prepare('SELECT url,public_key FROM runner_auth WHERE id=1').first();
 return row?parse({SUPABASE_URL:row.url,SUPABASE_PUBLISHABLE_KEY:row.public_key}):null;
}
export async function configureAuth(env,body){
 if(typeof body.url!=='string'||typeof body.key!=='string')return null;
 const settings=parse({SUPABASE_URL:body.url,SUPABASE_PUBLISHABLE_KEY:body.key});
 if(!settings||body.confirm!==true||await authSettings(env))return null;
 const {url,key}=settings;
 try{
  const res=await fetch(url+'/auth/v1/settings',{headers:{apikey:key},redirect:'error'});
  if(!res.ok)return null;
  const providers=await res.json();
  if(!providers.external?.email||providers.disable_signup||!providers.external.google)return null;
  const result=await env.DB.prepare('INSERT INTO runner_auth(id,url,public_key) VALUES(1,?,?) ON CONFLICT(id) DO NOTHING').bind(url,key).run();
  return result.meta.changes?settings:null;
 }catch{return null}
}
export async function runnerIdentity(env,token){
 const settings=await authSettings(env);
 if(!settings||!token||token.length>12000)return null;
 const {url,key}=settings;
 const response=await fetch(url+'/auth/v1/user',{headers:{apikey:key,Authorization:'Bearer '+token},redirect:'error'});
 if(!response.ok)return null;
 const user=await response.json();
 if(!user.email_confirmed_at||!user.email||!user.id||user.is_anonymous)return null;
 const name=user.user_metadata?.full_name;
 return {id:'supabase:'+new URL(url).hostname+':'+user.id,email:user.email,role:'runner',provider:'supabase',name:typeof name==='string'?name.slice(0,80):''};
}
