import {AuthClient} from '@supabase/auth-js';
import {useState} from 'react';

let client;
export async function connect(settings){
 if(!settings||client)return;
 const {url,key}=settings;
 client=new AuthClient({url:url+'/auth/v1',headers:{apikey:key},
   flowType:'pkce',storageKey:'mile-plus-'+new URL(url).hostname,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true});
 const callback=new URLSearchParams(location.search).has("code");
 const {error}=await client.initialize();
 if(callback||error)history.replaceState(null,'','/#profile');
 if(error)throw Error('Sign-in could not be completed. Try again in the same browser.');
}
export async function runnerHeaders(){
 if(!client)return {};
 const {data,error}=await client.getSession();
 if(error)throw error;
 return data.session?{'X-Runner-Token':data.session.access_token}:{};
}
export async function logout(){
 if(client)await client.signOut({scope:'local'});
 location.replace('/#profile');location.reload();
}
export function RunnerAuth(){
 const [signup,setSignup]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 async function submit(event,google=false){
  event.preventDefault();if(busy)return;
  setBusy(true);setError('');setMessage('');
  try{
   const redirectTo=location.origin+'/';
   if(google){
    const {error}=await client.signInWithOAuth({provider:'google',options:{redirectTo}});
    if(error)throw error;
    return;
   }
   const values=Object.fromEntries(new FormData(event.currentTarget));
   const {data,error}=signup?await client.signUp({...values,options:{emailRedirectTo:redirectTo}}):await client.signInWithPassword(values);
   if(error)throw error;
   if(data.session){location.hash='profile';location.reload();return}
   setSignup(false);setMessage('Check your email to confirm your account. Open the link in this browser.');
  }catch(ex){setError(ex.message)}
  finally{setBusy(false)}
 }
 return <form className="runner-login" onSubmit={submit}>
  <button type="button" className="button full outline" disabled={busy} onClick={e=>submit(e,true)}>Continue with Google</button>
  <div className="tabs">{['Log in','Sign up'].map((t,i)=><button key={t} type="button" aria-pressed={signup===!!i} onClick={()=>{setSignup(!!i);setMessage('');setError('')}}>{t}</button>)}</div>
  <label>Email<input type="email" name="email" autoComplete="email" required/></label>
  <label>Password<input type="password" name="password" autoComplete={signup?'new-password':'current-password'} minLength={signup?8:1} required/></label>
  {message&&<p className="notice" role="status">{message}</p>}
  {error&&<p role="alert" className="error">{error}</p>}
  <button disabled={busy} className="button full primary">{busy?'Please wait…':signup?'Create runner account':'Log in'}</button>
 </form>
}

export function SupabaseSetup({settings,request}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function save(e){
  e.preventDefault();setBusy(true);setError('');
  const form=new FormData(e.currentTarget);
  try{
   await request('account/supabase',{url:form.get('url'),key:form.get('key'),confirm:form.has('confirm')});
   location.reload();
  }catch(ex){setError(ex.message);setBusy(false)}
 }
 return <details className="auth-setup">
  <summary>Runner sign-in · {settings?'Connected':'Set up Supabase'}</summary>
  {settings?<p>Google and email sign-in use {settings.url}.</p>:<form onSubmit={save}>
   <p>Enable email, Google and new signups in Supabase. Add <b>{location.origin}/</b> to the allowed redirect URLs. Use the callback URL from Supabase in Google OAuth.</p>
   <label>Project URL<input type="url" required name="url" placeholder="https://project.supabase.co"/></label>
   <label>Publishable key<input required name="key" placeholder="sb_publishable_…" pattern="sb_publishable_[A-Za-z0-9_-]+" autoComplete="off"/></label>
   <p className="small muted">Use only the public key. Never enter a secret or service role key.</p>
   <label className="toggle"><input required name="confirm" type="checkbox"/>I own this project and want it to manage runner accounts. This connection is locked after setup.</label>
   {error&&<p className="error" role="alert">{error}</p>}
   <button className="button primary full" disabled={busy}>{busy?'Checking…':'Connect Supabase'}</button>
  </form>}
 </details>
}
