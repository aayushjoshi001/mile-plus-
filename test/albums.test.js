import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {database} from '../scripts/local-data.mjs';
import worker from '../dist/server/index.js';

const host='https://club.example.test';
const auth={'oai-authenticated-user-id':'one','oai-authenticated-user-email':'owner@example.test'};
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function setup(){
 const store=new Map();
 const BUCKET={
  put:async (k,body)=>{store.set(k,body)},
  get:async k=>store.has(k)?{body:store.get(k)}:null,
  delete:async k=>store.delete(k)
 };
 const env={DB:database(),BUCKET,ORGANIZER_EMAIL:auth['oai-authenticated-user-email']};
 const get=(path,opts={})=>worker.fetch(new Request(host+path,opts),env);
 const post=(body,headers=auth)=>get('/api/albums',{method:'POST',body:JSON.stringify(body),headers:{...headers,'Content-Type':'application/json'}});
 const upload=(v,body,headers=auth)=>get('/api/albums/'+v,{method:'POST',body,headers:{...headers,'Content-Type':'image/jpeg'}});
 return {get,post,upload,store};
}
async function browser(t,reduced=false){
 const {get}=setup();
 const dom=new JSDOM(await (await get('/')).text(),{url:host,runScripts:'outside-only'});
 const w=dom.window,d=w.document;
 t.after(()=>w.close());
 w.fetch=(url,init={})=>get(url,{...init,headers:{...auth,...init.headers}});
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.matchMedia=()=>({matches:reduced});
 d.fonts={ready:Promise.resolve()};
 Object.defineProperty(d,'hidden',{value:false,configurable:true});
 const timers=new Map(),native=w.setTimeout.bind(w),stop=w.clearTimeout.bind(w);
 w.setTimeout=(fn,ms,...args)=>{
  if(ms!==6000)return native(fn,ms,...args);
  const id=Symbol('timer');timers.set(id,fn);return id;
 };
 w.clearTimeout=id=>typeof id==='symbol'?timers.delete(id):stop(id);
 w.eval(await (await get('/app.js')).text());
 for(let n=0;n<100&&!d.querySelector('footer button');n++)await delay(10);
 const click=async sel=>{const el=d.querySelector(sel);assert.ok(el,sel);el.click();await delay(21)};
 const select=async(sel,value)=>{const el=d.querySelector(sel);if(el.tagName==='BUTTON'){el.click();await delay(20);d.querySelector('[role=listbox] [data-value="'+value+'"]').click();await delay(20);return}el.value=value;el.dispatchEvent(new w.Event('change',{bubbles:true}));await delay(20)};
 return {timers,d,w,get,click,select};
}
test('Six-second banner timer loops, pauses and stops for an open dialog. Only nine partner marks are announced.',async t=>{
 const {d,timers,click}=await browser(t);
 assert.equal(d.querySelectorAll('.marks[aria-hidden=false] [role=img]').length,9);
 assert.equal(d.querySelectorAll('.marks').length,4);
 assert.equal(d.querySelectorAll('.partners img[src="/synergy.png"]').length,4);
 for(const expected of ['chitwan-run','briefing','high-five']){
  for(let tries=0;tries<60&&timers.size===0;tries++)await delay(10);
  assert.equal(timers.size,1);
  const [id,fn]=[...timers][0];timers.delete(id);fn();
  for(let tries=0;tries<60&&!d.querySelector('.banner-frame.current img').src.endsWith('/'+expected+'.webp');tries++)await delay(10);
  assert.equal(d.querySelector('.banner-frame.current img').getAttribute('src'),'/'+expected+'.webp');
 }
 assert.equal(d.querySelectorAll('.motion-button').length,0);
 await click('.watch');assert.equal(timers.size,0);
 await click('.x');assert.equal(timers.size,1);
});
test('Reduced motion defaults to stationary, manually controlled media',async t=>{
 const {d,timers,click}=await browser(t,true);
 assert.equal(timers.size,0);
 assert.ok(d.querySelector('.logo-window.stationary'));
 await click('.slides button:nth-child(2)');
 assert.ok(d.querySelector('.shot-1.current'));
});
test('Verified album covers and all 48 volume slots. Sorting, jumping and organizer links work.',async t=>{
 const {get,d,click,select,w}=await browser(t);
 const covers=new Set();
 const published=[...d.querySelectorAll('.volume-card')];
 assert.deepEqual(published.map(card=>card.querySelector('b').textContent),[48,47,46,45,40,27].map(n=>'Vol. '+n));
 for(const card of published){
  const res=await get(card.querySelector('img').getAttribute('src'));
  assert.equal(res.status,200);
  assert.equal(res.headers.get('content-type'),'image/webp');
  covers.add(Buffer.from(await res.arrayBuffer()).toString('base64'));
 }
 assert.equal(covers.size,6);
 await select('[aria-label="Album order"]','newest');
 for(let page=0;page<6;page++){
  const cards=[...d.querySelectorAll('.volume-card')];assert.equal(cards.length,8);
  for(const [i,card] of cards.entries()){
   assert.equal(card.querySelector('b').textContent,'Vol. '+(48-page*8-i));
   if(!card.querySelector('img'))assert.match(card.textContent,/No photos yet/);
  }
  if(page<5)await click('.album-pages button:last-child');
 }

 await select('[aria-label="Album order"]','oldest');
 assert.equal(d.querySelector('.volume-card b').textContent,'Vol. 1');
 await click('.volume-card');assert.match(d.querySelector('.album-details p').textContent,/Vol. 1/);
 await click('.detail-tools button.text-link');
 assert.equal(d.querySelector('.manage-album select').value,'1');
 const field=d.querySelector('.manage-album input[type=url]');
 Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(field,'https://www.instagram.com/p/AlbumOne/');
 field.dispatchEvent(new w.Event('input',{bubbles:true}));await delay(25);
 await click('.manage-album form button');
 for(let n=0;n<120&&!d.querySelector('.manage-album .notice');n++)await delay(10);
 assert.ok(d.querySelector('.manage-album .notice'));
 await click('dialog .x');
 await click('.volume-card');
 assert.equal(d.querySelector('.detail-tools .ig').href,'https://www.instagram.com/p/AlbumOne/');
 await click('dialog .x');await select('[aria-label="Jump to volume"]','47');
 assert.match(d.querySelector('.detail-tools .ig').href,/DhIG5mHCEI5/);
 assert.match(d.querySelector('.detail-tools a:nth-child(2)').href,/DhKsRYUyAoq/);
 await click('dialog .x');await select('[aria-label="Jump to volume"]','48');
 assert.equal(d.querySelectorAll('.photo-grid .tile').length,20);
});
test('Organizer uploads persist by volume and support distinct covers, removal, links and the next edition',async()=>{
 const {get,post,upload,store}=setup();
 const jpeg=await readFile('assets/mile-plus.jpg');
 assert.equal((await upload(4,jpeg,{})).status,403);
 assert.equal((await upload(4,jpeg,{...auth,origin:'https://unrelated.test'})).status,403);
 assert.equal((await upload(4,'<html>')).status,400);
 assert.equal((await upload(4,new Uint8Array(2097153))).status,413);
 assert.equal((await post({action:'link',volume:1,link:'https://instagram.com.invalid/p/id/'})).status,400);
 assert.equal((await post({action:'link',volume:1,link:''},{})).status,403);
 const link='https://photos.app.goo.gl/Album49';
 assert.equal((await post({action:'link',volume:49,link})).status,200);
 const one=await upload(4,jpeg);assert.equal(one.status,201);
 const two=await (await upload(4,jpeg)).json();
 const [a,b]=two.photos;
 assert.equal(store.size,2);
 const src='/api/albums/4/'+a+'.jpg';
 assert.deepEqual(Buffer.from(await (await get(src)).arrayBuffer()),jpeg);
 assert.equal((await get(src.replace('/4/','/3/'))).status,404);
 const reordered=await post({action:'cover',volume:4,id:b});
 assert.deepEqual((await reordered.json()).photos,[b,a]);
 assert.equal((await post({action:'remove',volume:4,id:a})).status,200);
 assert.equal((await get(src)).status,404);
 assert.equal(store.size,1);
 const all=await (await get('/api/albums')).json();
 assert.equal(all[49].link,link);
 assert.deepEqual(all[4].photos,[b]);
});
test('Album links open the matching volume and share its exact location',async t=>{
 const {get,w,d,click}=await browser(t);
 w.location.hash='album-3';await delay(65);
 assert.equal(d.querySelector('.album-details h2').textContent,'Vol. 3');
 let copied;
 w.navigator.share=async data=>{copied=data.url};
 await click('[aria-label="Share album"]');
 assert.equal(copied,host+'/#album-3');
 await click('dialog .x');
 assert.equal(w.location.hash,'#albums');
 assert.equal((await get('/covers/3.svg')).status,404);
});
test('Vol. 46 and 47 photo grids keep each carousel together, with dedicated stills for 27, 40 and 45',async t=>{
 const {d,get,click,select}=await browser(t);
 const images=new Set();
 for(const [volume,total,shortcode] of [[46,12,'Dg4iZEeCL4R'],[47,19,'DhIG5mHCEI5'],[40,0,'DfPy9OphmcA'],[45,0,'DgsODpgh3u2'],[27,0,'DbFO47pD_Jd']]){
  await select('[aria-label="Jump to volume"]',String(volume));
  assert.equal(d.querySelector('.album-details h2').textContent,'Vol. '+volume);
  assert.ok(d.querySelector('.detail-tools .ig').href.includes(shortcode));
  assert.equal(d.querySelectorAll('.photo-grid .tile').length,total);
  for(const img of d.querySelectorAll('.photo-grid .tile img, .cover-preview')){
   const src=img.getAttribute('src');
   assert.ok(src.startsWith('/club/'+volume+'-'));
   assert.equal((await get(src)).status,200);
   images.add(src);
  }
  if(total){
   await click('.photo-grid .tile');
   assert.equal(d.querySelector('.album-photo').getAttribute('src'),'/club/'+volume+'-00.webp');
   assert.match(d.querySelector('.frame-brand').textContent,/Powered byBoho Basic/);
   assert.equal(d.querySelectorAll('.frame-partners img[src="/synergy.png"]').length,4);
   assert.equal(d.querySelectorAll('.frame-partners .marks[aria-hidden=false] [role=img]').length,10);
   await click('.album-tools button:last-child');
   assert.equal(d.querySelector('.album-photo').getAttribute('src'),'/club/'+volume+'-01.webp');
  }
  await click('dialog .x');
 }
 assert.equal(images.size,34);
});
test('Mobile viewer loads the same club frontend at three widths and provides shortcuts',async t=>{
 const {get}=setup();
 const html=await (await get('/mobile')).text();
 const dom=new JSDOM(html,{url:host+'/mobile'});
 t.after(()=>dom.window.close());
 const d=dom.window.document;
 assert.equal(d.querySelectorAll('input[type=radio]').length,3);
 assert.equal(d.querySelector('input:checked').id,'standard');
 assert.equal(d.querySelector('iframe').name,'club');
 assert.equal(d.querySelectorAll('a[target=club]').length,4);
 assert.ok(d.querySelector('a[href$="#profile"]'));
 for(const a of d.querySelectorAll('a[target=club]')){
  const res=await get(a.getAttribute('href'));
  assert.equal(res.status,200);
  assert.match(await res.text(),/app\.js/);
 }
});

test('Without a bucket, photos and club images are stored in the database and stay readable after one is connected',async()=>{
 const env={DB:database(),ORGANIZER_EMAIL:auth['oai-authenticated-user-email']};
 const call=(path,init={},e=env)=>worker.fetch(new Request(host+path,init),e);
 const send=(path,body,headers=auth)=>call(path,{method:'POST',body,headers:{...headers,'Content-Type':'image/jpeg'}});
 const jpg=size=>{const d=new Uint8Array(size);for(let i=0;i<size;i++)d[i]=i*7%251;d.set([255,216,255]);d.set([255,217],size-2);return d};
 const rows=()=>env.DB.prepare('SELECT count(*) AS n FROM photo_files').first().n;
 assert.equal((await send('/api/albums/50',jpg(500),{})).status,403);
 assert.equal((await send('/api/art',jpg(500),{})).status,403);
 for(const size of [500,900000,900001,2097152]){
  const body=jpg(size),res=await send('/api/art',body);assert.equal(res.status,201);
  const {id}=await res.json(),file=await call('/api/art/'+id);
  assert.equal(file.headers.get('Content-Type'),'image/jpeg');
  assert.deepEqual(Buffer.from(await file.arrayBuffer()),Buffer.from(body));
 }
 const before=rows(),big=jpg(1500000);
 const {photos:[id]}=await (await send('/api/albums/50',big)).json(),path='/api/albums/50/'+id+'.jpg';
 assert.deepEqual(Buffer.from(await (await call(path)).arrayBuffer()),Buffer.from(big));
 const BUCKET={get:async()=>null,put:async()=>{},delete:async()=>{}};
 assert.equal((await call(path,{},{...env,BUCKET})).status,200);
 await call('/api/albums',{method:'POST',body:JSON.stringify({action:'remove',volume:50,id}),headers:{...auth,'Content-Type':'application/json'}});
 assert.equal((await call(path)).status,404);assert.equal(rows(),before);
 env.DB.prepare("INSERT INTO photo_files VALUES('x',0,350000000,'')").run();
 assert.equal((await send('/api/albums/50',jpg(500))).status,507);
 assert.equal((await send('/api/art',jpg(700))).status,507);
});
