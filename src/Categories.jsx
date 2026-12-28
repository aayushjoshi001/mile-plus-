import {runnerHeaders} from './RunnerAuth.jsx';
import {useEffect,useRef,useState} from 'react';
import {Check,Plus,Trash2,ImagePlus} from 'lucide-react';
import {anniversaryPreset,artUrl,categories,races,titleFor,categoryColor,categoryPalette,entryLabel} from './event.js';

export function Details({item}){
 const lines=(item.includes||'').split('\n').map(line=>line.trim()).filter(Boolean);
 return <div className="category-info">
  {item.description&&<p>{item.description}</p>}
  {!!lines.length&&<><b>What’s included</b><ul>{lines.map((line,i)=><li key={i}><Check size={15}/>{line}</li>)}</ul></>}
 </div>
}

function ImageSlot({field,label,initial,hint}){
 const input=useRef(null);
 const [preview,show]=useState(''),[stored,keep]=useState(initial||'');
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview]);
 const src=preview||(stored&&artUrl(stored));
 return <div className={'art-slot '+field}>
  <b>{label}</b>
  <input type="hidden" name={field} value={stored}/>
  <input hidden ref={input} aria-label={label} name={field+'File'} type="file" accept="image/jpeg,image/webp,image/png" onChange={e=>{
   const file=e.target.files[0];show(file?URL.createObjectURL(file):'');
  }}/>
  <button type="button" className="art-upload" onClick={()=>input.current.click()}>
   {src?<img src={src} alt={label+' preview'}/>:<ImagePlus size={26}/>}
   <span>{src?'Replace image':'Upload image'}</span>
  </button>
  <small>{hint}</small>
  {src&&<button type="button" className="text-link remove-category" onClick={()=>{input.current.value='';show('');keep('')}}>Remove image</button>}
 </div>
}

async function upload(file,beacon){
 if(file.size>20*1024*1024)throw Error('Choose an image smaller than 20 MB.');
 const img=new Image(),url=URL.createObjectURL(file);
 let blob;
 try{
  img.src=url;await img.decode();
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,(beacon?680:1500)/Math.max(img.naturalWidth,img.naturalHeight));
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
  canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext('2d');
  if(!beacon){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)}
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  blob=await new Promise(resolve=>canvas.toBlob(resolve,beacon?'image/png':'image/jpeg',.86));
 }catch{throw Error('Cannot read this image. Try a PNG, JPEG or WebP.')}
 finally{URL.revokeObjectURL(url)}
 if(!blob||blob.size>2097152)throw Error('Use a smaller category image.');
 const res=await fetch('/api/art',{method:'POST',headers:await runnerHeaders(),body:blob});
 const data=await res.json();
 if(!res.ok||!data.id)throw Error(data.error||'Image upload failed.');
 return data.id;
}

function ColorField({value,change}){
 return <div className="category-color">
  <b>Runner list color</b>
  <div role="group" aria-label="Category colors">
   {categoryPalette.map((hex,i)=><button type="button" key={hex} aria-label={['Green','Violet','Orange','Blue','Pink','Gold','Teal','Purple'][i]} aria-pressed={value===hex} onClick={()=>change(hex)} style={{backgroundColor:hex}}>{value===hex&&<Check size={16}/>}</button>)}
   <label><input aria-label="Custom category color" name="color" type="color" value={value} onChange={e=>change(e.target.value)}/>Custom</label>
  </div>
 </div>
}

export function CategoryFilter({event,entries,value,select,scroll}){
 const options=new Map(categories(event).map(r=>[r.id,{title:titleFor(r),count:0}]));
 for(const entry of entries){
  const id=entry.category_id;
  if(!options.has(id))options.set(id,{title:entryLabel(entry)+' (archived)',count:0});
  options.get(id).count++;
 }
 const list=[['all',{title:'All categories',count:entries.length}],...options];
 return <div className={'runner-filter'+(scroll?' scroll':'')} role="group" aria-label="Filter by category">
  <b>Filter by category</b>
  {options.size>6&&!scroll?<select aria-label="Category" value={value} onChange={e=>select(e.target.value)}>
   {list.map(([id,{title,count}])=><option key={id} value={id}>{title} ({count})</option>)}
  </select>:<div>{list.map(([id,{title,count}])=><button type="button" key={id} data-category={id} aria-pressed={value===id} onClick={()=>select(id)}>
    {id!=='all'&&<i style={{backgroundColor:categoryColor(event,id)}}/>}{title}<span>{count}</span>
  </button>)}</div>}
 </div>
}

export function CategoryEditor({event}){
 const [editing,setEditing]=useState(null);
 const [items,set]=useState(()=>categories(event).map((r,i)=>({...r,color:categoryColor(event,r.id),fee:event.fees[i],time:event.times[i]})));
 function add(){
  const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  set(old=>[...old,{id,color:categoryPalette.find(c=>!old.some(r=>r.color===c))||categoryColor(event,id),name:'',artwork:races[old.length%3].km,description:'',includes:'',time:'07:00'}]);
  setEditing(id);
  requestAnimationFrame(()=>document.getElementById('category-'+id)?.focus());
 }
 return <div className="category-editor" id="category-editor">
  <h3>Run categories</h3>
  <button type="button" className="text-link" onClick={e=>{
   const form=e.currentTarget.closest('form');
   for(const k of ['title','subtitle','venue']){const f=form?.elements[k];if(f)f.value=anniversaryPreset[k]}
   set(anniversaryPreset.categories.map(c=>({...c})));
  }}>Use the 1st Anniversary template</button>
  <p className="small muted">Create a category for each distance or entry package. Changes apply to new registrations when you save the event.</p>
  {items.map((r,i)=><details className={'category-form'+(editing===r.id?' editing':'')} key={r.id} open={!r.name||editing===r.id}>
   <summary><span style={{borderLeft:'5px solid '+r.color}}>{String(i+1).padStart(2,'0')}</span>{r.name?titleFor(r):'New category'}<Plus size={17}/></summary>
   <div className="category-fields" role={editing===r.id?'dialog':undefined} aria-label={editing===r.id?'New category':undefined}>
    {editing===r.id&&<h3 className="popup-title">New category</h3>}
    <input type="hidden" name="id" value={r.id}/>
    <label>Category name<input id={'category-'+r.id} required name="category" maxLength={40} defaultValue={r.name} placeholder="Community run"/></label>
    <div className="cols"><label>Distance in km (optional)<input type="number" name="km" min=".001" step=".001" max="9999" defaultValue={r.km??''} placeholder="e.g. 3.5"/></label>
    <label>Entry fee (NPR)<input type="number" name={'fee'+i} required min="1" max="999999" defaultValue={r.fee}/></label></div>
    <div className="cols"><label>Start time (Nepal)<input type="time" required name="time" defaultValue={r.time}/></label>
    <label>Fallback theme<select name="artwork" defaultValue={r.artwork}>{races.map(a=><option key={a.km} value={a.km}>{a.name}</option>)}</select></label></div>
    <ColorField value={r.color} change={color=>set(old=>old.map(item=>item.id===r.id?{...item,color}:item))}/>
    <div className="art-slots">
     <ImageSlot field="cover" label="Category image" initial={r.cover} hint="Landscape · 3:2 recommended"/>
     <ImageSlot field="beaconImage" label="Beacon image" initial={r.beaconImage} hint="Full image · transparent PNG works best"/>
    </div>
    <p className="small muted">Images upload when you save. Empty slots use the selected theme.</p>
    <label>Description<textarea rows={2} name="description" maxLength={300} defaultValue={r.description} placeholder="Who is this category for?"/></label>
    <label>What’s included <small>One item per line</small><textarea rows={3} name="includes" maxLength={400} defaultValue={r.includes} placeholder={'Race beacon\nWater stations\nFinisher medal'}/></label>
    {editing===r.id&&<div className="popup-actions"><button type="button" className="button primary" onClick={e=>{const box=e.currentTarget.closest('.category-fields');for(const f of box.querySelectorAll('input,select,textarea'))if(!f.checkValidity()){f.reportValidity();return}setEditing(null)}}><Check size={18}/>Add category</button><button type="button" className="button outline" onClick={()=>{set(old=>old.filter(a=>a.id!==r.id));setEditing(null)}}>Cancel</button></div>}
    {editing!==r.id&&items.length>1&&<button type="button" className="text-link remove-category" onClick={()=>{if(!r.name||window.confirm('Remove '+titleFor(r)+' from new signups when you save? Existing entries will be kept.'))set(old=>old.filter(a=>a.id!==r.id))}}><Trash2 size={15}/>Remove category</button>}
   </div>
  </details>)}
  {items.length<40&&<button type="button" className="button full outline add-category" onClick={add}><Plus size={18}/>Add category</button>}
 </div>
}

export async function categoryData(form){
 const data=new FormData(form);
 const items=data.getAll('id').map((id,i)=>{
  const field=k=>data.getAll(k)[i];
  return {id,name:field('category'),km:Number(field('km'))||null,artwork:Number(field('artwork')),description:field('description'),includes:field('includes')};
 });
 for(const [i,item] of items.entries()){
  for(const field of ['cover','beaconImage']){
   const file=data.getAll(field+'File')[i];
   item[field]=file?.size?await upload(file,field==='beaconImage'):data.getAll(field)[i];
  }
 }
 const {title,subtitle,venue,date,pickup}=Object.fromEntries(data);
 return {title,subtitle,venue,date,pickup,open:data.has('open'),categoryColors:Object.fromEntries(items.map((r,i)=>[r.id,data.getAll('color')[i]])),categories:items,fees:items.map((_,i)=>Number(data.get('fee'+i))),times:data.getAll('time')};
}
