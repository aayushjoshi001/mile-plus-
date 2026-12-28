import {RunnerAuth,logout,SupabaseSetup} from './RunnerAuth.jsx';
import {useState} from 'react';
import {CalendarDays,Check,ChevronRight,Code2,Footprints,Images,Link2,LogIn,LogOut,MapPin,Pencil,QrCode,ShieldCheck,Ticket,UserRound,UsersRound,UserRoundCog} from 'lucide-react';
import {titleFor} from './event.js';

const roles={
 super_admin:{label:'Super Admin',job:'Developer',Icon:Code2},
 admin:{label:'Admin',job:'Club organizer',Icon:ShieldCheck},
 runner:{label:'Runner',job:'Mile Plus Run Club',Icon:Footprints}
};
const signIn='/signin-with-chatgpt?return_to=%2F%23profile';
function Avatar({member}){
 const words=member?.name.trim().split(/\s+/).filter(Boolean)||[];
 const letters=(words.length>1?[words[0],words.at(-1)]:words).map(w=>Array.from(w)[0]).join('');
 return <span className="member-avatar" aria-hidden="true">{letters||<UserRound size={20}/>}</span>;
}
export function AccountButton({member,open,loaded}){
 return <button className={'account-button'+(member?'':' account-guest')} aria-haspopup="dialog" aria-label={member?'Open '+roles[member.role].label+' profile':'Sign in'} disabled={!loaded} onClick={open}>
   <Avatar member={member}/><span>{member?'Profile':'Sign in'}</span>
 </button>
}

function EditProfile({races,member,request,done}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e){
  e.preventDefault();if(busy)return;
  setBusy(true);setError('');
  const data=Object.fromEntries(new FormData(e.currentTarget));
  try{done(await request('account/save',{...data,distance:data.distance.length===32?data.distance:Number(data.distance)||null}),'Profile saved.')}
  catch(ex){setError(ex.message);setBusy(false)}
 }
 return <form onSubmit={submit} className="member-form">
  <p className="muted small">These details will fill in your next registration. Existing entries stay the same.</p>
  <label>Full name<input name="name" required minLength={2} maxLength={80} defaultValue={member.name} autoComplete="name" placeholder="Your full name"/></label>
  <label>Mobile number <small>(optional)</small><div className="phone"><span>+977</span><input name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="9[678][0-9]{8}" maxLength={10} defaultValue={member.phone} placeholder="98XXXXXXXX" title="Enter your 10-digit Nepal mobile number"/></div></label>
  <label>City <small>(optional)</small><input name="city" maxLength={60} defaultValue={member.city} autoComplete="address-level2" placeholder="Chitwan"/></label>
  <label>Preferred category<select name="distance" defaultValue={member.distance||''}><option value="">No preference</option>{races.map(r=><option key={r.id} value={r.id}>{titleFor(r)}</option>)}</select></label>
  {error&&<p role="alert" className="error">{error}</p>}
  <button disabled={busy} className="button full primary"><Check size={19}/>{busy?'Saving…':'Save profile'}</button>
 </form>
}

function PortalTabs({selected,choose,allowed=Object.keys(roles)}){
 return <div className="portal-switch" role="group" aria-label="Account portals">
  {Object.entries(roles).reverse().filter(([role])=>allowed.includes(role)).map(([role,{label,Icon}])=>
   <button type="button" key={role} aria-pressed={selected===role} onClick={()=>choose(role)}><Icon size={17}/>{label}</button>)}
 </div>
}
function Access({member,request,done}){
 const {admin}=member;
 const [proposal,setProposal]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [email,setEmail]=useState('');
 const admins=[admin.email,...(admin.additional||[])].filter(Boolean);
 async function confirm(){
  if(busy)return;
  setBusy(true);setError('');
  try{
   const next=await request('account/admin',{...proposal,revision:admin.revision,confirm:true});
   done({...member,admin:next},proposal.action==='add'?'Admin added. They’ll also need access to the private site.':'Admin access removed.');
  }catch(ex){setError(ex.message);setBusy(false)}
 }
 return <div className="admin-access">
   {proposal===null?<>
    <p className="small muted">Admins can manage categories, albums and payments, and view runner contact details. Only the Super Admin can change roles.</p>
    <h3>Club admins ({admins.length})</h3>
    {admins.map(address=><div className="admin-item" key={address}><ShieldCheck size={18}/><span>{address}</span>
      <button type="button" className="button mini outline" aria-label={'Remove '+address} onClick={()=>{setProposal({action:'remove',email:address});setError('')}}>Remove</button></div>)}
    {!admins.length&&<p className="small muted">No admins assigned yet.</p>}
    <form onSubmit={e=>{e.preventDefault();setProposal({action:'add',email:email.trim().toLowerCase()});setError('')}}>
     <label>New admin’s ChatGPT email<input name="ownerEmail" type="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="admin@example.com" autoComplete="off"/></label>
     <p className="small muted">Share the private site separately. Adding a role does not send an invitation.</p>
     <button className="button full primary" disabled={!email.trim()||admins.includes(email.trim().toLowerCase())}>Add admin<ChevronRight size={18}/></button>
    </form>
   </>:<>
    <p>{proposal.action==='add'?<>Give <b>{proposal.email}</b> Admin access to club settings, payments and runner details?</>:<>Remove Admin access for <b>{proposal.email}</b>? They’ll keep their runner profile and entries.</>}</p>
    {error&&<p className="error" role="alert">{error}</p>}
    <button type="button" className="button full primary" disabled={busy} onClick={confirm}>{busy?'Updating…':proposal.action==='add'?'Confirm Admin':'Confirm removal'}</button>
    <button type="button" className="button full outline" disabled={busy} onClick={()=>setProposal(null)}>Cancel</button>
   </>}
 </div>
}

function LinkEntries({member,tokens,request,done,forget}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e){
  e.preventDefault();if(busy)return;setBusy(true);setError('');
  const phone=new FormData(e.currentTarget).get('phone');
  try{
   const {linked}=await request('account/link',{tokens,phone});
   if(!linked.length)throw Error('No matching unlinked entries on this device. Check the mobile number.');
   forget(linked.map(i=>tokens[i]));
   done(member,linked.length===1?'One entry linked to your profile.':linked.length+' entries linked to your profile.');
  }catch(ex){setError(ex.message);setBusy(false)}
 }
 return <form onSubmit={submit}>
   <p className="small muted">Use the mobile number you registered with in this browser. Matching guest entries will move to your profile and require your sign-in.</p>
   <label>Registration mobile number<div className="phone"><span>+977</span><input required type="tel" inputMode="numeric" name="phone" pattern="9[678][0-9]{8}" maxLength={10} placeholder="98XXXXXXXX"/></div></label>
   {error&&<p className="error" role="alert">{error}</p>}
   <button className="button full primary" disabled={busy}>{busy?'Linking…':'Link matching entries'}</button>
 </form>
}
const tools=[['event','Event & fees',CalendarDays],['payments','Payments',QrCode],['albums','Albums',Images],['approvals','Approvals',ShieldCheck],['brand','Branding',Images],['list','Runners',UsersRound]];
export function Profile({races,Modal,close,member,update,request,entries,register,manage,tokens,forget,offline,runnerAuth}){
 const category=races.find(r=>r.id===String(member?.distance));
 const preference=category?.km&&races.filter(r=>r.km===category.km).length===1?category.km+'K':category?.name;
 const [portal,setPortal]=useState(member?.role||'runner');
 const [section,setSection]=useState('home'),[message,setMessage]=useState('');
 if(!member)return <Modal title="Sign in" variant="member-dialog" onClose={close}>
  <PortalTabs selected={portal} choose={setPortal}/>
  <div className={'member-banner guest-banner '+portal}><span className="member-badge">Mile Plus Run Club</span><strong>{roles[portal].label} portal</strong><span>Chitwan, Nepal</span></div>
  <p>{portal==='runner'?'Register, track your payments and open your race passes.':portal==='admin'?'Manage categories, approve payments and publish albums. Use the ChatGPT account assigned by the Super Admin.':'Manage admin access, sign-in settings and club operations. Use the registered developer account.'}</p>
  {portal==='runner'&&runnerAuth&&<RunnerAuth/>}
  {offline?<p className="notice">Sign in on the hosted Mile Plus website. This offline copy is a preview.</p>:<a className={runnerAuth&&portal==='runner'?'member-logout':'button primary full'} href={signIn} target="_top"><LogIn size={19}/>{portal==='runner'?'Sign in with ChatGPT':'Continue with ChatGPT'}</a>}
  {portal!=='runner'&&<p className="small muted">Your verified account determines which portal opens.</p>}
 </Modal>
 const allowed=member.role==='super_admin'?['runner','admin','super_admin']:member.role==='admin'?['runner','admin']:['runner'];
 const active=allowed.includes(portal)?portal:member.role;
 const {label,job,Icon}=roles[active];
 const titles={home:label+' profile',edit:'Edit profile',access:'Manage admins',link:'Link older entries'};
 const change=section=>{setMessage('');setSection(section)};
 const done=(next,feedback)=>{update(next);setMessage(feedback);setSection('home')};
 const personal=active==='runner';
 return <Modal key={section} title={titles[section]} variant="member-dialog" onClose={close}>
  {section!=='home'?<>
   <button className="member-back" onClick={()=>change('home')}><UserRound size={16}/>Back to profile</button>
   {section==='edit'&&<EditProfile {...{races,member,request,done}}/>}
   {section==='link'&&<LinkEntries {...{member,tokens,request,done,forget}}/>}
   {section==='access'&&member.role==='super_admin'&&<Access {...{member,request,done}}/>}
  </>:<>
   {allowed.length>1&&<PortalTabs selected={active} choose={role=>{setMessage('');setPortal(role)}}/>}
   <div className={'member-banner '+active}>
    <div className="member-identity"><Avatar member={member}/><div><span className="member-badge"><Icon size={16}/>{job}</span>
    <strong>{member.name||member.email?.split('@')[0]||label}</strong>{member.email&&<span className="member-email">{member.email}</span>}</div></div>
    <div className="member-meta"><span>{member.city&&<><MapPin size={15}/>{member.city}</>}{member.city&&preference?' · ':''}{preference}</span><button className="edit-account" onClick={()=>change('edit')}><Pencil size={14}/>Edit profile</button></div>
   </div>
   {message&&<p role="status" className="notice">{message}</p>}
   {active==='super_admin'&&<button className="access-link" onClick={()=>change('access')}><UserRoundCog/><span><b>Manage admins</b><small>{member.admin.additional?.length?1+member.admin.additional.length+' admins':member.admin.email||'Add an admin'}</small></span><ChevronRight size={19}/></button>}
   {active==='super_admin'&&!offline&&<SupabaseSetup settings={runnerAuth} request={request}/>}
   {!personal&&<section className="club-tools"><h3>Manage club</h3><div>{tools.map(([tab,text,Symbol])=><button key={tab} onClick={()=>manage(tab)}><Symbol size={19}/>{text}</button>)}</div></section>}
   {personal&&<button className="entry-row member-entries" onClick={entries}><Ticket size={22}/><span><b>My entries</b><small>Payment status and race passes</small></span><ChevronRight size={19}/></button>}
   {personal&&tokens.length>0&&<button className="member-back link-entries" onClick={()=>change('link')}><Link2 size={17}/>Link older entries from this device</button>}
   {member.role==="runner"&&runnerAuth&&!member.provider&&<details><summary>Switch to a runner account</summary><p>Google and email accounts have their own entries.</p><RunnerAuth/></details>}
   {personal&&register&&<button className="button full primary member-register" onClick={register}>Register for {preference||'a run'}</button>}
   {member.provider==='supabase'?<button className="member-logout" onClick={logout}>Sign out</button>:<a className="member-logout" href="/signout-with-chatgpt?return_to=%2F" target="_top"><LogOut size={17}/>Sign out</a>}
  </>}
 </Modal>
}
