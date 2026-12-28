import {useRef,useState} from 'react';
import {Check,ImagePlus,Plus,Trash2,ArrowLeft,ArrowRight,Lock} from 'lucide-react';
import {defaultHero,defaultPrizes,defaultWelcome,themes} from './event.js';
import {runnerHeaders} from './RunnerAuth.jsx';

export const MAX_BANNERS=6,MAX_PARTNERS=12;

// Re-encode in the browser, then store. Logos stay PNG so transparency survives.
async function uploadImage(file,{max,png}){
 if(file.size>20*1024*1024)throw Error('Choose an image smaller than 20 MB.');
 const img=new Image(),url=URL.createObjectURL(file);
 let blob,w,h;
 try{
  img.src=url;await img.decode();
  const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
  w=Math.max(1,Math.round(img.naturalWidth*scale));h=Math.max(1,Math.round(img.naturalHeight*scale));
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  if(!png){ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h)}
  ctx.drawImage(img,0,0,w,h);
  blob=await new Promise(resolve=>canvas.toBlob(resolve,png?'image/png':'image/jpeg',.86));
 }catch{throw Error('Cannot read this image. Try a PNG, JPEG or WebP.')}
 finally{URL.revokeObjectURL(url)}
 if(!blob||blob.size>2097152)throw Error('This image is too detailed. Use a smaller one.');
 const res=await fetch('/api/art',{method:'POST',headers:await runnerHeaders(),body:blob});
 const data=await res.json();
 if(!res.ok||!data.id)throw Error(data.error||'Image upload failed.');
 return {id:data.id,w,h};
}

function move(list,i,by){
 const next=list.slice(),j=i+by;
 if(j<0||j>=next.length)return list;
 [next[i],next[j]]=[next[j],next[i]];return next;
}

export function Branding({event,request,update,role}){
 const saved=event.brand||{};
 const [banners,setBanners]=useState(saved.banners||[]),[partners,setPartners]=useState(saved.partners||[]);
 const [prizes,setPrizes]=useState(saved.prizes||defaultPrizes),[showPrizes,setShowPrizes]=useState(saved.showPrizes===true);
 const [hero,setHero]=useState({...defaultHero,...saved.hero});
 const [welcome,setWelcome]=useState({...defaultWelcome,...saved.welcome});
 const theme=themes.some(t=>t.id===event.theme)?event.theme:'normal',superAdmin=role==='super_admin';
 const [name,setName]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[msg,setMsg]=useState('');
 const bannerInput=useRef(null),logoInput=useRef(null);
 const dirty=JSON.stringify([banners,partners,prizes,showPrizes,welcome,hero])!==JSON.stringify([saved.banners||[],saved.partners||[],saved.prizes||defaultPrizes,saved.showPrizes===true,{...defaultWelcome,...saved.welcome},{...defaultHero,...saved.hero}]);
 const chooseTheme=value=>run(async()=>{update(await request('organizer/theme',{theme:value}));setMsg((themes.find(t=>t.id===value)?.name||'The')+' theme is live for every visitor.')});
 async function run(fn){
  if(busy)return;setBusy(true);setError('');setMsg('');
  try{await fn()}catch(ex){setError(ex.message)}finally{setBusy(false)}
 }
 const addBanners=e=>{
  const files=[...e.target.files];e.target.value='';
  run(async()=>{
   const added=[];
   for(const file of files.slice(0,MAX_BANNERS-banners.length))added.push((await uploadImage(file,{max:1920,png:false})).id);
   setBanners(old=>[...old,...added]);
  });
 };
 const addLogo=e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  if(name.trim().length<2){setError('Enter the sponsor’s name first.');return}
  run(async()=>{
   const {id,w,h}=await uploadImage(file,{max:600,png:true});
   setPartners(old=>[...old,{id,name:name.trim().slice(0,60),w,h}]);setName('');
  });
 };
 function save(){
  run(async()=>{
   const data=await request('organizer/brand',{banners,partners,prizes,showPrizes,welcome,hero});
   update(data);setMsg('Saved. Runners now see these images and logos everywhere.');
  });
 }
 return <div className="branding">
  <section>
   <h3>Site theme</h3>
   <p className="small muted">{superAdmin?'Pick one of 12 looks for the whole website. The change is live for every visitor straight away.':'Only the Super Admin can change the site theme.'}</p>
   <div className="theme-choice" role="radiogroup" aria-label="Site theme">
    {themes.map(t=><button type="button" key={t.id} role="radio" aria-checked={theme===t.id} className={'theme-card '+t.id} disabled={busy||!superAdmin||theme===t.id} onClick={()=>chooseTheme(t.id)}>
     <span className="theme-swatch" aria-hidden="true">{t.colors.map((c,i)=><i key={i} style={{background:c}}/>)}</span><b>{t.name}{theme===t.id&&<em>Live now</em>}</b><small>{t.note}</small>{!superAdmin&&<Lock size={15} className="theme-lock"/>}
    </button>)}
   </div>
  </section>
  <section>
   <h3>Top banner text</h3>
   <p className="small muted">The words on the home page banner. Leave a box empty to use the standard wording. The date and place come from Event &amp; fees.</p>
   <div className="hero-edit">
    <label>Headline, line 1<input value={hero.line1} maxLength={40} placeholder={event.title} onChange={e=>setHero({...hero,line1:e.target.value})}/></label>
    <label>Headline, line 2 <small>(gold)</small><input value={hero.line2} maxLength={40} placeholder={event.subtitle} onChange={e=>setHero({...hero,line2:e.target.value})}/></label>
    <label>Seal caption <small>(Celebration theme)</small><input value={hero.badge} maxLength={20} placeholder="Anniversary" onChange={e=>setHero({...hero,badge:e.target.value})}/></label>
    <label>Register button<input value={hero.register} maxLength={24} placeholder="Register now" onChange={e=>setHero({...hero,register:e.target.value})}/></label>
    <label>Reel button<input value={hero.reel} maxLength={24} placeholder="Watch reel" onChange={e=>setHero({...hero,reel:e.target.value})}/></label>
    <label className="wide-field">Reel link <small>(plays when visitors press the reel button)</small><input type="url" value={hero.reelUrl||''} maxLength={300} placeholder="https://www.instagram.com/reel/… or a YouTube / .mp4 link" onChange={e=>setHero({...hero,reelUrl:e.target.value.trim()})}/><small>Paste an Instagram reel, a YouTube link, or a direct .mp4 link. Leave empty to use the club’s Vol. 48 video.</small></label>
   </div>
  </section>
  <section>
   <h3>Top banner images</h3>
   <p className="small muted">These photos sit behind “{event.title} {event.subtitle}” at the top of the home page and rotate every few seconds. Wide, bright photos work best. {banners.length?'':'Until you add one, the club’s original photos are shown.'}</p>
   <div className="brand-grid">
    {banners.map((id,i)=><figure key={id} className="brand-tile">
     <img src={'/api/art/'+id} alt={'Banner '+(i+1)}/>
     <figcaption>
      <button type="button" aria-label="Move earlier" disabled={i===0||busy} onClick={()=>setBanners(move(banners,i,-1))}><ArrowLeft size={16}/></button>
      <span>{i+1}</span>
      <button type="button" aria-label="Move later" disabled={i===banners.length-1||busy} onClick={()=>setBanners(move(banners,i,1))}><ArrowRight size={16}/></button>
      <button type="button" aria-label={'Remove banner '+(i+1)} disabled={busy} onClick={()=>setBanners(banners.filter(x=>x!==id))}><Trash2 size={16}/></button>
     </figcaption>
    </figure>)}
    {banners.length<MAX_BANNERS&&<button type="button" className="brand-add" disabled={busy} onClick={()=>bannerInput.current.click()}><ImagePlus size={26}/><span>Add banner photo</span></button>}
   </div>
   <input hidden ref={bannerInput} type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label="Add banner photos" onChange={addBanners}/>
  </section>
  <section>
   <h3>Gift partners and sponsor logos</h3>
   <p className="small muted">These logos scroll in the Gift partners strip and also appear on every race pass and album viewer, so they always match. Use a transparent PNG if you can. {partners.length?'Your logos replace the original ones.':'Until you add one, the club’s original logos are shown.'}</p>
   <div className="logo-list">
    {partners.map((p,i)=><div key={p.id} className="logo-row">
     <span className="logo-thumb"><img src={'/api/art/'+p.id} alt=""/></span>
     <input aria-label={'Name of logo '+(i+1)} value={p.name} maxLength={60} onChange={e=>setPartners(partners.map(x=>x.id===p.id?{...x,name:e.target.value}:x))}/>
     <button type="button" className="iconbtn" aria-label="Move earlier" disabled={i===0||busy} onClick={()=>setPartners(move(partners,i,-1))}><ArrowLeft size={16}/></button>
     <button type="button" className="iconbtn" aria-label="Move later" disabled={i===partners.length-1||busy} onClick={()=>setPartners(move(partners,i,1))}><ArrowRight size={16}/></button>
     <button type="button" className="iconbtn" aria-label={'Remove '+p.name} disabled={busy} onClick={()=>setPartners(partners.filter(x=>x.id!==p.id))}><Trash2 size={16}/></button>
    </div>)}
   </div>
   {partners.length<MAX_PARTNERS&&<div className="logo-add">
    <label>Sponsor name<input value={name} maxLength={60} placeholder="e.g. Mayo Takeaway" onChange={e=>setName(e.target.value)}/></label>
    <button type="button" className="button outline" disabled={busy} onClick={()=>logoInput.current.click()}><Plus size={18}/>Choose logo</button>
    <input hidden ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp" aria-label="Choose logo" onChange={addLogo}/>
   </div>}
  </section>
  <section>
   <h3>Podium prizes</h3>
   <p className="small muted">Shown to runners in the Podium prizes section for 1st, 2nd and 3rd place. The section stays hidden until you enter the real prizes and tick the box below.</p>
   <div className="prize-edit">
    {['1st place','2nd place','3rd place'].map((label,i)=><div key={label} className={'prize-row p'+(i+1)}>
     <b>{label}</b>
     <label>Prize<input value={prizes[i].reward} maxLength={70} required onChange={e=>setPrizes(prizes.map((p,j)=>j===i?{...p,reward:e.target.value}:p))}/></label>
     <label>Details <small>(optional)</small><input value={prizes[i].note} maxLength={140} onChange={e=>setPrizes(prizes.map((p,j)=>j===i?{...p,note:e.target.value}:p))}/></label>
    </div>)}
   </div>
   <label className="toggle"><input type="checkbox" checked={showPrizes} onChange={e=>setShowPrizes(e.target.checked)}/>Show the Podium prizes section on the home page</label>
  </section>
  <section>
   <h3>Instagram welcome</h3>
   <p className="small muted">The full-screen greeting with the logo and poppers that visitors from Instagram see once. It only appears on the Celebration theme. Leave the heading empty to use “Happy 1st Anniversary!” from the event title.</p>
   <div className="welcome-edit">
    <label>Heading <small>(optional)</small><input value={welcome.heading} maxLength={40} placeholder="Happy 1st Anniversary!" onChange={e=>setWelcome({...welcome,heading:e.target.value})}/></label>
    <label>Message<textarea rows={3} value={welcome.message} maxLength={240} required onChange={e=>setWelcome({...welcome,message:e.target.value})}/></label>
    <label>Button label<input value={welcome.button} maxLength={24} required onChange={e=>setWelcome({...welcome,button:e.target.value})}/></label>
   </div>
   <label className="toggle"><input type="checkbox" checked={welcome.enabled!==false} onChange={e=>setWelcome({...welcome,enabled:e.target.checked})}/>Show the welcome to visitors from Instagram</label>
   <a className="text-link" href="/?welcome=1" target="_blank" rel="noopener noreferrer">Preview the welcome in a new tab</a>
  </section>
  {error&&<p role="alert" className="error">{error}</p>}
  {msg&&<p role="status" className="notice">{msg}</p>}
  <button type="button" className="button full primary" disabled={busy||!dirty} onClick={save}><Check size={19}/>{busy?'Working…':dirty?'Save branding':'Saved'}</button>
 </div>
}
