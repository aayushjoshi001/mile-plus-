import test from 'node:test';
import assert from 'node:assert/strict';
import {database} from '../scripts/local-data.mjs';
import {api} from '../worker/api.js';

const owner={'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'club@example.test'};
for(const [distance,fee,sandbox=false] of [[5,800],[10,1500],[21,2500],[5,800,true]]){
 test((sandbox?'Admin-only test sender ':'')+distance+'K confirmation without bank ID emails staff once and stays pending until explicit approval',async t=>{
  const env={DB:database(),ORGANIZER_EMAIL:'club@example.test',FONEPAY_CONFIG_KEY:'3'.repeat(64)};
  const mail=[];
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
   assert.equal(url,'https://api.resend.com/emails');
   mail.push(JSON.parse(opts.body));return Response.json({id:'mock'});
  });
  async function post(path,body,code=200){
   const r=await api(new Request('https://example.test/api/'+path,{method:'POST',headers:{'content-type':'application/json',...(path.startsWith('organizer/')?owner:{})},body:JSON.stringify(body)}),env);
   const data=await r.json();assert.equal(r.status,code,JSON.stringify(data));return data;
  }
  await post('organizer/qr',{action:'configure',confirm:true,payee:'Sample Club',payload:'NOT-A-PAYABLE-QR'});
  await post('organizer/mail',{action:'connect',to:'staff@example.test',from:sandbox?'onboarding@resend.dev':'sender@example.test',key:'re_fakeexample',confirm:true});
  mail.length=0;
  const token='d'.repeat(64);
  const config=await (await api(new Request('https://example.test/api/event'),env)).json();
  assert.equal(config.emailRequired,!sandbox);
  if(!sandbox)await post('start',{distance,fee,token,name:'Test Runner',phone:'9800000000',mode:'personal'},400);
  const entry=await post('start',{distance,fee,token,name:'Test Runner',phone:'9800000000',mode:'personal',email:'runner@example.test'});
  assert.equal(mail.length,0);
  await post('report',{token,confirm:false},400);
  for(let i=0;i<2;i++)await post('report',{token,confirm:true});
  assert.equal(mail.length,1);
  assert.deepEqual(mail[0].to,['staff@example.test']);
  assert.ok(mail[0].text.includes(entry.prn));assert.ok(mail[0].subject.includes(distance+'K'));
  assert.ok(mail[0].subject.includes(fee.toLocaleString('en-US')));
  const [row]=await post('organizer/list',{});
  assert.equal(row.status,'pending');assert.equal(row.review,'waiting');
  const review={prn:row.prn,distance,amount:fee,review:'waiting',reportedAt:row.reported_at,confirm:true,decision:'approve'};
  await post('organizer/review',review,400);
  assert.equal((await post('status',{token})).status,'pending');
  await post('organizer/review',{...review,transaction:'BANK-1234'});
  assert.equal((await post('status',{token})).status,'paid');
  if(sandbox)assert.equal(mail.length,1);
  else {assert.equal(mail.length,2);assert.deepEqual(mail[1].to,['runner@example.test']);assert.match(mail[1].subject,/approved/);}
  assert.equal((await post('notifications',{tokens:[token]}))[0].review,'approved');
 });
}

test('A refused receiving QR says which check failed',async()=>{
 const {setProfile,profileProblem}=await import('../worker/personal.js');
 const good={action:'configure',confirm:true,payee:'Sample Club',payload:'NOT-A-PAYABLE-QR'};
 for(const [change,reason] of [[{payload:'https://pay.example.test/club'},/website link \(pay\.example\.test\)/],[{payload:'short'},/too little/],
  [{payload:'x'.repeat(1801)},/too much/],[{payload:'payment\u0001code-here'},/does not look like/],[{payee:' A '},/account name/],[{confirm:false},/Tick the box/],[{action:'resume',key:'old'},/Refresh/]]){
  const body={...good,...change},db={prepare:()=>({bind:()=>({run:async()=>({meta:{changes:0}})})})};
  assert.equal(await setProfile(db,body),false);
  assert.match(profileProblem(body),reason);
 }
});
