import {photoStore,storageFull} from './photos.js';
// Only organizer uploads are stored. Each album stores a bounded, ordered
// list of IDs. The first photo is the public cover and can be changed later.
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const fail=(error,status=400)=>reply({error},status);
const maxSize=2*1024*1024;
const photoID=/^[a-f0-9]{32}$/;
const validVolume=v=>Number.isInteger(v)&&v>=1&&v<=999;
const key=(v,id)=>'albums/'+v+'/'+id+'.jpg';

function validLink(value){
  if(value==='')return true;
  if(typeof value!=='string'||value.length>1000)return false;
  try{
    const url=new URL(value);
    if(url.protocol!=='https:'||url.username||url.password||url.port)return false;
    if(['instagram.com','www.instagram.com'].includes(url.hostname))return /^\/(?:[\w.]+\/)?(?:p|reel)\/[\w-]+\/?$/.test(url.pathname);
    if(url.hostname==='drive.google.com')return /^\/drive\/(?:u\/\d+\/)?folders\/[\w-]+\/?$/.test(url.pathname);
    if(url.hostname==='photos.google.com')return /^\/(share|album)\/[\w-]+/.test(url.pathname);
    return url.hostname==='photos.app.goo.gl'&&/^\/[\w-]+\/?$/.test(url.pathname);
  }catch{return false}
}
const publicRow=row=>({link:row.link,photos:JSON.parse(row.photos)});
async function readPhoto(env,v,id){
  const found=await env.DB.prepare('SELECT 1 FROM club_albums, json_each(photos) WHERE volume=? AND value=?').bind(v,id).first();
  if(!found)return fail('Photo not found.',404);
  const item=await photoStore(env).get(key(v,id));
  if(!item)return fail('Photo not found.',404);
  return new Response(item,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, max-age=300',
    'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});
}
async function upload(req,env,volume){
  if(req.headers.get('Content-Type')!=='image/jpeg')return fail('Choose a photo.');
  if(Number(req.headers.get('Content-Length'))>maxSize)return fail('Photo is too large.',413);
  const data=new Uint8Array(await req.arrayBuffer());
  if(data.length>maxSize)return fail('Photo is too large.',413);
  if(data.length<100||data[0]!==255||data[1]!==216||data[2]!==255||data.at(-2)!==255||data.at(-1)!==217)
    return fail('Could not read this image.');
  const id=crypto.randomUUID().replaceAll('-','');
  const path=key(volume,id),store=photoStore(env);
  if(await store.full(data.length))return fail(storageFull,507);
  await store.put(path,data,'image/jpeg');
  let row;
  try{
    row=await env.DB.prepare(`INSERT INTO club_albums(volume,photos) VALUES(?,json_array(?))
      ON CONFLICT(volume) DO UPDATE SET photos=json_insert(photos,'$[#]',?)
      WHERE json_array_length(photos)<80 RETURNING *`).bind(volume,id,id).first();
  }catch(error){await store.delete(path);throw error}
  if(!row){await store.delete(path);return fail('Each volume can have up to 80 uploaded photos.',409)}
  return reply(publicRow(row),201);
}
export async function albumAPI(request,env,path,organizer){
  const {DB}=env;
  if(request.method==='GET'){
    if(path==='/api/albums'){
      const rows=await DB.prepare("SELECT * FROM club_albums WHERE link<>'' OR photos<>'[]'").all();
      return reply(Object.fromEntries(rows.results.map(r=>[r.volume,publicRow(r)])));
    }
    const match=path.match(/^\/api\/albums\/([1-9]\d{0,2})\/([a-f0-9]{32})\.jpg$/);
    return match?readPhoto(env,Number(match[1]),match[2]):fail('Photo not found.',404);
  }
  if(!organizer||request.method!=='POST'||request.headers.get('sec-fetch-site')==='cross-site'||
    (request.headers.has('origin')&&request.headers.get('origin')!==new URL(request.url).origin))
    return fail('Sign in with the organizer account.',403);
  const match=path.match(/^\/api\/albums\/([1-9]\d{0,2})$/);
  if(match)return upload(request,env,Number(match[1]));
  if(path!=='/api/albums'||request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return fail('Unsupported request.');
  if(Number(request.headers.get('content-length'))>2500)return fail('Request too large.',413);
  const {action,volume,id,link}=await request.json().catch(()=>null)||{};
  if(!validVolume(volume))return fail('Use a volume number from 1 to 999.');
  if(action==='link'){
    if(!validLink(link))return fail('Use an Instagram post, Google Photos album or Google Drive folder link.');
    const row=await DB.prepare('INSERT INTO club_albums(volume,link) VALUES(?,?) ON CONFLICT(volume) DO UPDATE SET link=excluded.link RETURNING *').bind(volume,link).first();
    return reply(publicRow(row));
  }
  if(!['cover','remove'].includes(action)||typeof id!=='string'||!photoID.test(id))return fail('Choose a photo.');
  const row=await DB.prepare('SELECT * FROM club_albums WHERE volume=?').bind(volume).first();
  const ids=row?JSON.parse(row.photos):[];
  if(!ids.includes(id))return fail('Photo not found.',404);
  const next=ids.filter(x=>x!==id);
  if(action==='cover')next.unshift(id);
  const saved=await DB.prepare('UPDATE club_albums SET photos=? WHERE volume=? AND photos=? RETURNING *')
    .bind(JSON.stringify(next),volume,row.photos).first();
  if(!saved)return fail('Another photo changed. Refresh before continuing.',409);
  if(action==='remove')await photoStore(env).delete(key(volume,id));
  return reply(publicRow(saved));
}
