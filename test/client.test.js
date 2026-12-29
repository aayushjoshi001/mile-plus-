import {JSDOM} from 'jsdom';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import assert from 'node:assert/strict';
import test from 'node:test';
import {database} from '../scripts/local-data.mjs';
import worker from '../dist/server/index.js';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const local='https://stride.example.test';
async function run(t,width,personal=false){
 const env={DB:database(),ORGANIZER_EMAIL:'owner@example.test'};
 const get=(path,options)=>worker.fetch(new Request(local+path,options),env);
 const html=await (await get('/')).text();
 const script=await (await get('/app.js')).text();
 const dom=new JSDOM(html,{url:local,runScripts:'outside-only'});
 const w=dom.window,d=w.document;
 t.after(()=>w.close());
 Object.defineProperty(w,'innerWidth',{value:width});
 w.fetch=(path,options={})=>get(path,{...options,headers:{...options.headers,'oai-authenticated-user-id':'user','oai-authenticated-user-email':env.ORGANIZER_EMAIL}});
 d.fonts={ready:Promise.resolve()};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false};
 const canvases=new WeakMap();
 w.HTMLCanvasElement.prototype.getContext=function(){
  const c=createCanvas(660,660);canvases.set(this,c);return c.getContext('2d');
 };
 w.HTMLCanvasElement.prototype.toDataURL=function(){return canvases.get(this).toDataURL()};
 w.eval(script);
 async function find(selector){
  for(let i=0;i<100;i++){if(d.querySelector(selector))return d.querySelector(selector);await sleep(12)}
  throw Error('Missing '+selector+' '+d.body.textContent.slice(-350))
 }
 const click=async s=>{(await find(s)).click();await sleep(25)};
 await find('footer button');
 assert.equal(d.querySelectorAll('.race-card').length,3);
 assert.equal(d.querySelector('h1').textContent,'Mile PlusRun Club');
 assert.match(d.querySelector('.meta').textContent,/Chitwan/);
 assert.equal(d.querySelector('header .logo img').getAttribute('src'),'/mile-plus.jpg');
 assert.equal(d.querySelector('video'),null);
 await click('.slides button:nth-child(2)');
 assert.equal(d.querySelector('.banner-frame.current img').getAttribute('src'),'/briefing.webp');
 await click('.slides button:first-child');
 if(personal)await click('.volume-card');
 await click(personal?'.film-tile':'.watch');
 const video=await find('dialog[open] video');
 assert.equal(video.getAttribute('src'),'/vol48.mp4');
 assert.ok(video.hasAttribute('playsinline')&&video.controls);
 assert.equal(d.querySelector('.film a').hostname,'www.instagram.com');
 await click('dialog .x');
 assert.equal(d.querySelector('video'),null);
 await click('.volume-card');
 await click('.photo-grid .tile');
 const sources=new Set();
 for(let i=0;i<20;i++){
  const src=(await find('.album-photo')).getAttribute('src');
  sources.add(src);
  const res=await get(src);assert.equal(res.status,200);
  assert.equal(res.headers.get('Content-Type'),'image/webp');
  await click('.album-tools button:last-child');
 }
 assert.equal(sources.size,20);
 assert.equal(d.querySelector('.album-photo').getAttribute('src'),'/friends.webp');
 w.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowLeft'}));await sleep(25);
 assert.equal(d.querySelector('.album-photo').getAttribute('src'),'/prize-three.webp');
 await click('dialog .x');
 {
  const qrUrl=await QRCode.toDataURL('TEST-ONLY-SAMPLE-PERSONAL-CODE',{width:660,margin:4});
  const decoded=await loadImage(qrUrl);
  w.URL.createObjectURL=()=>qrUrl;w.URL.revokeObjectURL=()=>{};
  w.Image=function(){return decoded};
  Object.defineProperty(decoded,'src',{set() {}, get(){return qrUrl}});decoded.decode=async()=>{};
  await click('footer button');await click('.tabs button:nth-child(2)');
  const img=await find('.payments input[type=file]');
  Object.defineProperty(img,'files',{value:[{size:5555}]});
  img.dispatchEvent(new w.Event('change',{bubbles:true}));
  await find('.qr-preview');
  const payee=d.querySelector('input[name=payee]');payee.value='Sample Account';
  await click('.payments input[type=checkbox]');
  await click('.payments .primary');
  assert.match((await find('.profile')).textContent,/Sample Account/);
  await click('dialog .x');
 }
 for(const km of [5,10,21]){
  await click('[aria-label="Register for '+km+' KM"]');
  assert.equal(d.querySelector('.pick-card .scene h3').textContent,km+' KM');
  await click('dialog .x');
 }
 await click('.distances .text-link');
 assert.equal(d.querySelectorAll('dialog[open] .compare').length,3);
 await click('dialog .x');
 await click('[aria-label="Register for 10 KM"]');
 assert.equal(d.querySelector('.pick-card .scene h3').textContent,'10 KM');
 const fill=(sel,v)=>{const el=d.querySelector(sel);el.value=v;el.dispatchEvent(new w.Event('input',{bubbles:true}))};
 await click('.next-step');fill('[name=name]','Demo Runner');fill('[name=phone]','9800000000');fill('[name=email]','demo@example.test');
 await click('dialog form .primary');await click('.warn-ok');
 const image=await find('.qr img');
 const decoded=await loadImage(image.src);
 const c=createCanvas(660,660).getContext('2d');c.drawImage(decoded,0,0);
 const code=jsQR(c.getImageData(0,0,660,660).data,660,660);
 if(personal){
  assert.equal(code.data,'TEST-ONLY-SAMPLE-PERSONAL-CODE');
  const note=d.querySelector('.copy-note').textContent.trim();
  assert.match(note,/^MP[A-HJ-NP-Z2-9]{6}$/);
  await click('dialog .x');await click('footer button');await click('.tabs button:nth-child(2)');
  assert.equal(d.querySelector('.gateway,.statement-box'),null);
  await click('dialog .x');await click('.my-entry');await click('.ticket-card');
 }
 assert.equal(d.querySelector('.ticket-pass'),null);
 await click('.report-box .primary');await click('.confirm-paid .primary');await find('.ticket-summary.st-review');
 assert.equal(d.querySelector('.ticket-pass'),null);
 await click('dialog .x');await click('footer button');await click('.tabs button:nth-child(4)');
 assert.match((await find('.runner')).textContent,/Demo Runner/);
 await click('.tabs button:nth-child(5)');
 assert.equal(d.querySelector('.runner'),null);
 assert.match(d.querySelector('.totals').textContent,/0 approved/);
 await click('.tabs button:first-child');fill('[name=fee1]','1750');await click('dialog .primary');
 await find('.notice');assert.equal(d.querySelector('.race-card.c1 strong').textContent,'NPR 1,750');
}
test('Client DOM and Worker integration for registration, QR decoding, receipt recovery and organizer edits',t=>run(t,390));
test('Worker serves packaged fonts, artwork and CSS, excludes private files and organizer controls by default',async()=>{
 const env={DB:database()};
 assert.match(await (await worker.fetch(new Request(local+'/mobile/distances'),env)).text(),/phone=distances#distances/);
 for(const path of ['/distance-5.webp','/distance-10.webp','/distance-21.webp','/style.css','/chitwan-run.webp','/city.webp','/high-five.webp','/start.webp','/film.webp','/partners.webp','/synergy.png','/club/47-08.webp','/anton.woff2','/sans.woff2','/mile-plus.jpg']){
  const r=await worker.fetch(new Request(local+path),env);assert.equal(r.status,200);
  assert.ok((await r.arrayBuffer()).byteLength>100);
 }
 for(const path of ['/.env','/worker/api.js','/drizzle/0000_run.sql','/.openai/hosting.json']){
  assert.equal((await worker.fetch(new Request(local+path),env)).status,404);
 }
 assert.equal((await (await worker.fetch(new Request(local+'/api/event'),env)).json()).organizer,false);
});

test('Personal QR upload, re-scan and pending manual review without a receipt ID',t=>run(t,1280,true));
test('Club reel supports initial Safari requests, seeking, retries, suffixes and past-end ranges',async()=>{
 const get=(range,method='GET')=>worker.fetch(new Request(local+'/vol48.mp4',{method,headers:range?{range}:{}}),{});
 const full=await get();
 const data=Buffer.from(await full.arrayBuffer());
 const size=data.length;
 assert.equal(full.status,200);
 assert.equal(full.headers.get('Content-Type'),'video/mp4');
 assert.equal(full.headers.get('Accept-Ranges'),'bytes');
 assert.equal(data.toString('ascii',4,8),'ftyp');
 assert.ok(data.indexOf('moov')<data.indexOf('mdat'));
 const head=await get(null,'HEAD');
 assert.equal(Number(head.headers.get('Content-Length')),size);
 assert.equal((await head.arrayBuffer()).byteLength,0);
 for(const [range,start,end] of [['0-1',0,1],['1712-9867',1712,9867],['-117',size-117,size-1],['984-',984,size-1],['1-9999999',1,size-1]]){
  const r=await get('bytes='+range);
  assert.equal(r.status,206);
  assert.equal(r.headers.get('Content-Range'),'bytes '+start+'-'+end+'/'+size);
  assert.equal(Number(r.headers.get('Content-Length')),end-start+1);
  assert.ok(data.subarray(start,end+1).equals(Buffer.from(await r.arrayBuffer())));
 }
 assert.equal((await get('bytes='+size+'-')).status,416);
 assert.equal((await get('bytes=25-3')).status,416);
});

test('Pages cannot be framed by other sites',async()=>{
 const {security}=await import('../worker/headers.js');
 assert.match(security['Content-Security-Policy'],/frame-ancestors 'self'/);
 assert.equal(security['X-Frame-Options'],'SAMEORIGIN');
});
