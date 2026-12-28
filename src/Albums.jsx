import {runnerHeaders} from './RunnerAuth.jsx';
import {useState,useEffect,useRef} from 'react';
import {Images,Play,Camera,Upload,Check,Link2,ChevronDown} from 'lucide-react';

import {archive,assetPath} from './archive.js';

const latest=48;
const photoURL=(volume,id)=>'/api/albums/'+volume+'/'+id+'.jpg';
export const presentVolume=albums=>Math.max(latest,...Object.keys(albums).map(Number));
const fromInstagram=url=>url&&new URL(url).hostname.endsWith('instagram.com');
export function volumeInfo(volume,albums,photos){
 const entry=albums[volume]||{};
 const extra=(entry.photos||[]).map((id,i)=>[photoURL(volume,id),'Vol. '+volume+' · Club photo '+(i+1)]);
 const source=archive[volume];
 const local=volume===48?photos.map(([name,alt])=>['/'+name+'.webp',alt]):
   (source?.photos||[]).map((alt,i)=>[assetPath(volume,i),alt]);
 const items=[...extra,...local];
 const link=entry.link||source?.link||'';
 const label=items.length?items.length+(items.length===1?' photo':' photos'):entry.link?'View album':source?.type||'No photos yet';
 const cover=extra[0]?.[0]||local[source?.cover||0]?.[0]||(source?.type?assetPath(volume):null);
 return {volume,items,link,label,cover,source};
}

// A themed dropdown in place of the device's own select list, so it matches the site on every phone and browser.
function Pick({label,value,options,onPick,placeholder}){
 const [open,setOpen]=useState(false),[at,setAt]=useState(-1),box=useRef(null),list=useRef(null);
 const current=options.find(o=>String(o.value)===String(value));
 useEffect(()=>{
  if(!open)return;
  const away=e=>{if(!box.current?.contains(e.target))setOpen(false)};
  document.addEventListener('pointerdown',away);
  list.current?.querySelector('[aria-selected=true]')?.scrollIntoView?.({block:'nearest'});
  return()=>document.removeEventListener('pointerdown',away);
 },[open]);
 const choose=o=>{setOpen(false);onPick(o.value)};
 function key(e){
  if(e.key==='Escape'){setOpen(false);return}
  if(['ArrowDown','ArrowUp'].includes(e.key)){
   e.preventDefault();
   if(!open){setAt(Math.max(0,options.findIndex(o=>String(o.value)===String(value))));setOpen(true);return}
   const n=(at+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;setAt(n);
   list.current?.children[n]?.scrollIntoView?.({block:'nearest'});
  }
  if(e.key==='Enter'&&open&&at>=0){e.preventDefault();choose(options[at])}
 }
 return <div className={'pick'+(open?' open':'')} ref={box} onKeyDown={key}>
  <button type="button" className="pick-btn" aria-label={label} aria-haspopup="listbox" aria-expanded={open} onClick={()=>{setAt(options.findIndex(o=>String(o.value)===String(value)));setOpen(!open)}}>
   <span>{current?.label||placeholder}</span><ChevronDown size={17}/>
  </button>
  {open&&<ul className="pick-list" role="listbox" aria-label={label} ref={list}>
   {options.map((o,i)=><li key={o.value} data-value={o.value} role="option" aria-selected={String(o.value)===String(value)} className={i===at?'active':''} onClick={()=>choose(o)} onMouseEnter={()=>setAt(i)}>{o.label}{String(o.value)===String(value)&&<Check size={15}/>}</li>)}
  </ul>}
 </div>
}

export function Albums({albums,photos,open,failed,retry,instagram}){
 const last=presentVolume(albums);
 const [order,setOrder]=useState('available'),[page,setPage]=useState(0);
 const count=8;
 const all=Array.from({length:last},(_,i)=>order==='oldest'?i+1:last-i);
 const volumes=order==='available'?all.filter(n=>archive[n]||albums[n]?.photos?.length||albums[n]?.link):all;
 const pages=Math.max(1,Math.ceil(volumes.length/count));
 const current=Math.min(page,pages-1);
 const visible=volumes.slice(current*count,(current+1)*count);
 const section=useRef(null);
 function go(next){
  setPage(next);
  if(section.current?.getBoundingClientRect().top<0)section.current.scrollIntoView?.({block:'start'});
 }
 return <section className="club wrap" id="albums" ref={section}>
  <div className="section-heading">
   <h2>Run albums</h2>
   <div className="sort-tools">
    <Pick label="Album order" value={order} onPick={v=>{setOrder(v);setPage(0)}} options={[{value:'available',label:'With media'},{value:'newest',label:'All · newest first'},{value:'oldest',label:'All · oldest first'}]}/>
    <Pick label="Jump to volume" value="" placeholder="Go to volume" options={all.map(n=>({value:n,label:'Vol. '+n}))} onPick={v=>{const n=Number(v);if(n){if(!volumes.includes(n))setOrder('newest');setPage(Math.floor((volumes.includes(n)?volumes:all).indexOf(n)/count));open(n)}}}/>
   </div>
  </div>
  {failed&&<p className="error">Couldn’t load organizer uploads. <button onClick={retry}>Try again</button></p>}
  <div className="volume-grid">
   {visible.map(n=>{
    const {cover,label,items,link,source}=volumeInfo(n,albums,photos);
    return <button className="volume-card" key={n} onClick={()=>open(n)} aria-label={'Vol. '+n+' · '+label}>
     {cover?<span className={'album-art'+(label==='Event poster'?' poster':'')}><img src={cover} alt="" loading="lazy"/></span>:
      <span className="unknown-cover"><b>Vol. {n}</b></span>}
     <span className="album-label">{cover&&<b>Vol. {n}</b>}<span>{items.length?<Images/>:source?.type==='Recap reel'?<Play/>:link?<Link2/>:null}{label}</span></span>
    </button>
   })}
  </div>
  <div className="archive-footer">
   {instagram}
   {pages>1&&<div className="album-pages" role="group" aria-label="Album pages">
    <button disabled={!current} onClick={()=>go(current-1)}>Previous</button>
    <span aria-live="polite">{current+1} / {pages}</span>
    <button disabled={current+1===pages} onClick={()=>go(current+1)}>Next</button>
   </div>}
  </div>
 </section>
}

export function AlbumDetails({info,share,Modal,InstagramLink,close,showPhoto,showFilm,manage}){
 const {volume:n,items,link,cover,source}=info;
 return <Modal title={'Vol. '+n} onClose={close} variant="album-details">
  {items.length>0?<div className="photo-grid">
   {n===48&&<button className="film-tile" onClick={showFilm} aria-label="Watch the Vol. 48 invitation">
    <img src="/film.webp" loading="lazy" alt=""/><span className="play"><Play fill="currentColor" size={18}/></span><span className="film-title">Invitation</span>
   </button>}
   {items.map(([src,alt],i)=><button key={src} className="tile" onClick={()=>showPhoto(i)} aria-label={'View photo '+(i+1)+' of '+items.length}>
    <img loading="lazy" src={src} alt={alt}/>
   </button>)}
  </div>:<>
   {cover&&link&&<a href={link} target="_blank" rel="noopener noreferrer" className={'linked-cover'+(source?.type==='Event poster'?' poster':'')}><img className="cover-preview" src={cover} alt={source?.description||'Vol. '+n+' cover'}/></a>}
   {source?.type&&<p className="muted">{source.type==='Event poster'?'Original event poster · July 25, 2026':'Vol. '+n+' recap · Watch on Instagram'}</p>}
   {!link&&<p className="muted">Photos from Vol. {n} haven’t been added yet.</p>}
  </>}
  <div className="detail-tools">
   {link?(fromInstagram(link)?<InstagramLink href={link}>{link.includes('/reel/')?'Watch recap on Instagram':'View on Instagram'}</InstagramLink>:<a className="text-link" href={link} target="_blank" rel="noopener noreferrer"><Link2 size={18}/>Open shared album</a>):<InstagramLink/>}
   {source?.recap&&<a className="text-link" href={source.recap} target="_blank" rel="noopener noreferrer"><Play size={16}/>Watch recap</a>}
   {share}
   {manage&&<button className="text-link" onClick={manage}><Camera size={18}/>Manage album</button>}
  </div>
 </Modal>
}

// Re-encode browser-decoded images, keeping the longest side at 1600px
// and dropping phone location metadata before transfer.
export async function resizePhoto(file){
 if(!file.type.startsWith('image/')||file.size>20000000)throw Error('Choose a photo no larger than 20 MB.');
 const image=new Image();
 const url=URL.createObjectURL(file);
 try{
  image.src=url;
  await image.decode();
  const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));
  if(!blob)throw Error();
  return blob;
 }catch{throw Error('Could not read the photo. Try a JPEG, PNG or WebP file.')}
 finally{URL.revokeObjectURL(url)}
}

export function AlbumManager({albums,initial,request,save}){
 const last=presentVolume(albums);
 const [volume,setVolume]=useState(initial||last);
 const [link,setLink]=useState(albums[volume]?.link||'');
 const [busy,setBusy]=useState(false),[note,setNote]=useState(''),[error,setError]=useState('');
 const [removing,setRemoving]=useState(null);
 const ids=albums[volume]?.photos||[];
 function choose(n){setVolume(n);setLink(albums[n]?.link||'');setNote('');setError('');setRemoving(null)}
 async function update(action,id){
  setBusy(true);setNote('');setError('');
  try{
   const data=await request('albums',{action,volume,id,link:link.trim()});
   save(volume,data);setLink(data.link);setRemoving(null);
   setNote(action==='remove'?'Photo removed.':action==='cover'?'Album cover updated.':'Album link saved.');
  }catch(ex){setError(ex.message)}finally{setBusy(false)}
 }
 async function upload(e){
  const files=Array.from(e.target.files);e.target.value='';
  if(!files.length||busy)return;
  setError('');setNote('');setRemoving(null);
  if(ids.length+files.length>80){setError('You can add up to '+(80-ids.length)+' more photos to this volume.');return}
  setBusy(true);
  let done=0;
  try{
   for(const file of files){
    setNote('Uploading '+(done+1)+' of '+files.length+'… Keep this window open.');
    const body=await resizePhoto(file);
    const res=await fetch('/api/albums/'+volume,{method:'POST',body,headers:{...await runnerHeaders(),'Content-Type':'image/jpeg'}});
    const result=await res.json();
    if(!res.ok)throw Error(result.error||'Photo upload failed.');
    save(volume,result);done++;
   }
   setNote(done+' photo'+(done===1?'':'s')+' added to Vol. '+volume+'.');
  }catch(err){setNote('');setError((done?done+' saved. ':'')+err.message)}
  finally{setBusy(false)}
 }
 return <section className="manage-album">
  <label>Album<select value={volume} disabled={busy} onChange={e=>choose(+e.target.value)}>
   {last<999&&<option value={last+1}>New volume · Vol. {last+1}</option>}
   {Array.from({length:last},(_,i)=><option key={i} value={last-i}>Vol. {last-i}</option>)}
  </select></label>
  <p className="muted small">Select photos from this run. The first upload becomes the cover. Each photo is visible to everyone with site access.</p>
  <label className={'file-label'+(busy?' disabled':'')}><Upload size={18}/>Add photos to Vol. {volume}<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={upload} disabled={busy}/></label>
  {error&&<p className="error" role="alert">{error}</p>}{note&&<p className="notice" role="status">{note}</p>}
  {ids.length>0&&<div className="manage-grid">{ids.map((id,i)=><div key={id}>
   <img src={photoURL(volume,id)} alt={'Uploaded photo '+(i+1)}/>
   {i===0?<span><Check size={14}/>Cover</span>:<button disabled={busy} onClick={()=>update('cover',id)}>Set cover</button>}
   {removing===id?<div><button disabled={busy} onClick={()=>update('remove',id)}>Confirm removal</button><button disabled={busy} onClick={()=>setRemoving(null)}>Cancel</button></div>:<button disabled={busy} onClick={()=>setRemoving(id)}>Remove</button>}
  </div>)}</div>}
  <form onSubmit={e=>{e.preventDefault();update('link')}}>
   <label>Album link (optional)<input type="url" maxLength={1000} placeholder="https://" value={link} onChange={e=>setLink(e.target.value)} disabled={busy}/></label>
   <p className="muted small">Use an Instagram post or reel, shared Google Photos album or Google Drive folder. Clear the field to remove an added link.</p>
   <button disabled={busy||link.trim()===(albums[volume]?.link||'')} className="button full outline"><Link2 size={17}/>Save link</button>
  </form>
 </section>
}
