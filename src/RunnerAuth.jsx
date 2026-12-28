import {AuthClient} from '@supabase/auth-js';
import {useEffect,useState} from 'react';

let client,settingsUrl,publicKey,recovering=false,linkError='';
export async function connect(settings){
 if(!settings||client)return;
 const {url,key}=settings;
 settingsUrl=url+'/auth/v1/settings';publicKey=key;
 client=new AuthClient({url:url+'/auth/v1',headers:{apikey:key},
   flowType:'pkce',storageKey:'mile-plus-'+new URL(url).hostname,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true});
 client.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY')recovering=true});
 const query=new URLSearchParams(location.search);
 const callback=query.has('code')||query.has('error_description');
 const {error}=await client.initialize();
 // The library announces a password reset link just after it initializes.
 if(callback&&!error)await new Promise(resolve=>setTimeout(resolve,20));
 if(callback||error)history.replaceState(null,'','/#profile');
 if(callback&&error)linkError='We couldn’t sign you in from that link. If you were confirming your email, try logging in below. Otherwise request a new link and open it in this browser.';
}
export const isRecovering=()=>recovering;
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
const errors={
 invalid_credentials:'That email and password don’t match. Try again or reset your password.',
 email_not_confirmed:'Confirm your email first. Open the link we sent you, or request a new one below.',
 user_already_exists:'You already have an account with this email. Log in instead.',
 email_exists:'You already have an account with this email. Log in instead.',
 email_address_invalid:'Enter a valid email address.',
 same_password:'Choose a password you haven’t used for this account.',
 user_banned:'This account has been disabled. Contact the club.',
 signup_disabled:'New accounts are turned off right now. Contact the club.',
 email_provider_disabled:'Email sign-in is turned off right now. Contact the club.',
 over_email_send_rate_limit:'Too many emails requested. Wait a while and try again.',
 over_request_rate_limit:'Too many attempts. Wait a few minutes and try again.'
};
function explain(error){
 if(error.code==='weak_password')return error.message||'Choose a stronger password.';
 if(error.name==='AuthRetryableFetchError')return 'Couldn’t connect. Check your internet connection and try again.';
 return errors[error.code]||'Something went wrong. Please try again.';
}
const check=({data,error})=>{if(error)throw error;return data};
const titles={login:'Log in',signup:'Sign up'};
const actions={login:'Log in',signup:'Create account',reset:'Send reset link'};

export function RunnerAuth(){
 const [mode,setMode]=useState('login'),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(linkError);
 const [email,setEmail]=useState(''),[unconfirmed,setUnconfirmed]=useState(false),[google,setGoogle]=useState(true);
 const redirectTo=location.origin+'/';
 useEffect(()=>{
  linkError='';
  // Hide Google until it has been turned on in Supabase.
  let live=true;
  fetch(settingsUrl,{headers:{apikey:publicKey}}).then(r=>r.json()).then(s=>{if(live&&s.external?.google===false)setGoogle(false)}).catch(()=>{});
  return ()=>{live=false};
 },[]);
 const change=next=>{setMode(next);setMessage('');setError('');setUnconfirmed(false)};
 async function run(action){
  if(busy)return;
  setBusy(true);setError('');setMessage('');setUnconfirmed(false);
  try{await action()}
  catch(ex){setError(explain(ex));setUnconfirmed(ex.code==='email_not_confirmed')}
  finally{setBusy(false)}
 }
 const withGoogle=()=>run(async()=>check(await client.signInWithOAuth({provider:'google',options:{redirectTo,queryParams:{prompt:'select_account'}}})));
 const resend=()=>run(async()=>{
  check(await client.resend({type:'signup',email,options:{emailRedirectTo:redirectTo}}));
  setMessage('We’ve sent a new confirmation link. Open it in this browser.');
 });
 function submit(event){
  event.preventDefault();
  const form=new FormData(event.currentTarget),password=form.get('password'),name=form.get('name')?.trim();
  run(async()=>{
   if(mode==='reset'){
    check(await client.resetPasswordForEmail(email,{redirectTo}));
    setMode('login');setMessage('If that email has an account, a reset link is on its way. Open it in this browser.');return;
   }
   const data=check(mode==='signup'?
    await client.signUp({email,password,options:{emailRedirectTo:redirectTo,data:{full_name:name}}}):
    await client.signInWithPassword({email,password}));
   if(data.session){location.hash='profile';location.reload();return}
   // Supabase does not reveal whether the address was already registered.
   setMode('login');setMessage('Check your email to confirm your account. Open the link in this browser. If you already have an account, log in instead.');
  });
 }
 return <form className="runner-login" onSubmit={submit}>
  {mode!=='reset'?<>
   {google&&<button type="button" className="button full outline" disabled={busy} onClick={withGoogle}>Continue with Google</button>}
   <div className="tabs">{Object.entries(titles).map(([id,title])=><button key={id} type="button" disabled={busy} aria-pressed={mode===id} onClick={()=>change(id)}>{title}</button>)}</div>
  </>:<><h3>Reset password</h3><p className="small muted">We’ll email you a link to choose a new password.</p></>}
  {mode==='signup'&&<label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={80} pattern=".*\S.*\S.*" title="Enter your full name"/></label>}
  <label>Email<input type="email" name="email" autoComplete="email" required maxLength={128} value={email} onChange={e=>setEmail(e.target.value)}/></label>
  {mode!=='reset'&&<label key={mode}>Password{mode==='signup'&&<small> (at least 8 characters)</small>}<input type="password" name="password" autoComplete={mode==='signup'?'new-password':'current-password'} minLength={mode==='signup'?8:1} required/></label>}
  {message&&<p className="notice" role="status">{message}</p>}
  {error&&<p role="alert" className="error">{error}</p>}
  {unconfirmed&&<button type="button" className="member-logout" disabled={busy} onClick={resend}>Send a new confirmation link</button>}
  <button disabled={busy} className="button full primary">{busy?'Please wait…':actions[mode]}</button>
  {mode!=='signup'&&<button type="button" className="member-logout" disabled={busy} onClick={()=>change(mode==='reset'?'login':'reset')}>{mode==='reset'?'Back to log in':'Forgot password?'}</button>}
 </form>
}

export function NewPassword({done}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(event){
  event.preventDefault();if(busy)return;
  const form=new FormData(event.currentTarget);
  if(form.get('password')!==form.get('repeat')){setError('The passwords don’t match.');return}
  setBusy(true);setError('');
  try{check(await client.updateUser({password:form.get('password')}));recovering=false;done()}
  catch(ex){setError(explain(ex));setBusy(false)}
 }
 return <form className="member-form" onSubmit={submit}>
  <label>New password <small>(at least 8 characters)</small><input type="password" name="password" autoComplete="new-password" minLength={8} required/></label>
  <label>Repeat new password<input type="password" name="repeat" autoComplete="new-password" minLength={8} required/></label>
  {error&&<p role="alert" className="error">{error}</p>}
  <button disabled={busy} className="button full primary">{busy?'Saving…':'Save new password'}</button>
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
  {settings?<p>Runner sign-in uses {settings.url}.</p>:<form onSubmit={save}>
   <p>Enable email and new signups in Supabase. Google is optional. Add <b>{location.origin}/</b> to the allowed redirect URLs. For Google, use the callback URL from Supabase in Google OAuth.</p>
   <label>Project URL<input type="url" required name="url" placeholder="https://project.supabase.co"/></label>
   <label>Publishable key<input required name="key" placeholder="sb_publishable_…" pattern="sb_publishable_[A-Za-z0-9_-]+" autoComplete="off"/></label>
   <p className="small muted">Use only the public key. Never enter a secret or service role key.</p>
   <label className="toggle"><input required name="confirm" type="checkbox"/>I own this project and want it to manage runner accounts. This connection is locked after setup.</label>
   {error&&<p className="error" role="alert">{error}</p>}
   <button className="button primary full" disabled={busy}>{busy?'Checking…':'Connect Supabase'}</button>
  </form>}
 </details>
}
