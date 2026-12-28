import test from 'node:test';
import assert from 'node:assert/strict';
import {database} from '../scripts/local-data.mjs';
import worker from '../dist/server/index.js';

const admin={'oai-authenticated-user-id':'staff','oai-authenticated-user-email':'club@example.test'};
function site(){
 const DB=database();
 const env={DB,ORGANIZER_EMAIL:'club@example.test',FONEPAY_MODE:'live',FONEPAY_WEBHOOK_SECRET:'unused'.repeat(8)};
 // Existing gateway settings must have no effect after upgrading the site.
 DB.prepare('INSERT INTO gateway_config(id,sealed,updated_at) VALUES(1,?,?)').bind('legacy',Date.now()).run();
 return async(path,data,staff=false)=>{
  const res=await worker.fetch(new Request('https://example.test/api/'+path,{method:data?'POST':'GET',headers:{'content-type':'application/json',...(staff?admin:{})},body:data?JSON.stringify(data):undefined}),env);
  return {code:res.status,data:await res.json()};
 };
}
const qr={action:'configure',confirm:true,payee:'Example Club',payload:'STATIC-SYNTHETIC-NOT-PAYABLE'};
const form={name:'Sample Runner',distance:5,phone:'9800000000',email:'runner@example.test',fee:800,mode:'personal',token:'e'.repeat(64)};
test('No scheduled approver, no automatic checkout, offline until the club sets a static QR',async()=>{
 const call=site();
 assert.equal(worker.scheduled,undefined);
 assert.equal((await call('event')).data.mode,'offline');
 assert.equal((await call('start',form)).code,503);
 assert.equal((await call('organizer/qr',qr,true)).data.mode,'personal');
 for(const mode of ['demo','uat','live'])assert.equal((await call('start',{...form,mode})).code,409);
});
for(const route of ['fonepay/webhook','organizer/fonepay','organizer/import','listen','simulate','claim']){
 test(route+' cannot approve a registration, even with a valid entry key',async t=>{
  const call=site();
  const sent=t.mock.method(globalThis,'fetch',async()=>{throw Error('Unexpected external request')});
  await call('organizer/qr',qr,true);
  const {data:{prn}}=await call('start',form);
  const body={token:form.token,confirm:true,status:'paid',trace:'TEST0001',paymentStatus:'SUCCESS',amount:800,records:[{note:prn,trace:'TEST0001',fee:800,currency:'NPR',direction:'credit',status:'success'}]};
  for(const reported of [false,true]){
   if(reported)assert.equal((await call('report',body)).code,200);
   assert.equal((await call(route,body,route.startsWith('organizer'))).code,404);
   await call('organizer/list',{},true);
   const {data}=await call('status',form);
   assert.equal(data.status,'pending');assert.equal(data.trace,null);assert.equal(data.paid_at,null);
  }
  assert.equal(sent.mock.callCount(),0);
 });
}

test('The organizer can add a reel link, and only safe links are accepted',async()=>{
 const call=site();
 const save=async reelUrl=>call('organizer/brand',{banners:[],partners:[],hero:{line1:'',line2:'',badge:'',register:'',reel:'',reelUrl}},true);
 for(const bad of ['http://www.instagram.com/reel/abc123/','https://evil.example/video','javascript:alert(1)','https://www.instagram.com/accounts/login/'])assert.equal((await save(bad)).code,400,bad);
 for(const good of ['https://www.instagram.com/reel/DhPNT6yPS-N/','https://youtu.be/dQw4w9WgXcQ','https://example.org/clip.mp4','']){
  const r=await save(good);assert.equal(r.code,200,good);
 }
 const url='https://youtu.be/dQw4w9WgXcQ',saved=await save(url);assert.equal(saved.data.event.brand.hero.reelUrl,url);
});
