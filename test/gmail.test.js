import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHmac,randomUUID} from 'node:crypto';
import {database} from '../scripts/local-data.mjs';
import {api} from '../worker/api.js';
import {gmailScript,pairedScript} from '../src/gmail.js';

for(const paired of [false,true])test((paired?'Quick setup ':'')+'Gmail script signs receipts, rejects incorrect keys and sends each review stage once',async t=>{
 const env={DB:database(),ORGANIZER_EMAIL:'club@example.test',FONEPAY_CONFIG_KEY:'3'.repeat(64)};
 const props=new Map(),cache=new Map(),messages=[];
 const key='f'.repeat(64);
 const script=vm.runInNewContext(paired?pairedScript(key)+'\n;({doPost})':gmailScript+'\n;({setup,doPost})',{
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)})},
  MailApp:{getRemainingDailyQuota:()=>100,sendEmail:m=>messages.push(m)},
  Utilities:{getUuid:randomUUID,Charset:{UTF_8:'utf8'},computeHmacSha256Signature:(s,k)=>createHmac('sha256',k).update(s).digest(),base64Encode:v=>v.toString('base64')},
  ContentService:{MimeType:{JSON:'json'},createTextOutput:value=>({setMimeType:()=>value})},
  CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}
 });
 script.setup?.();
 const url='https://script.google.com/macros/s/'+'a'.repeat(50)+'/exec';
 const redirect='https://script.googleusercontent.com/macros/echo?mock=true';
 let receipt;
 t.mock.method(globalThis,'fetch',async (target,options)=>{
  if(String(target)===redirect)return new Response(receipt);
  assert.equal(target,url);
  const e={postData:{contents:options.body}};
  receipt=script.doPost(e);
  assert.equal(script.doPost(e),receipt);
  return Response.redirect(redirect,302);
 });
 async function post(path,body,code=200){
  const headers={'content-type':'application/json'};
  if(path.startsWith('organizer/'))headers['oai-authenticated-user-email']=env.ORGANIZER_EMAIL,headers['oai-authenticated-user-id']='owner';
  const r=await api(new Request('https://example.test/api/'+path,{method:'POST',headers,body:JSON.stringify(body)}),env);
  const data=await r.json();assert.equal(r.status,code,JSON.stringify(data));return data;
 }
 const settings={action:'connect',provider:'gmail',key:paired?key:props.get('MILE_PLUS_KEY'),url,to:'admin@example.test',confirm:true};
 await post('organizer/mail',{...settings,url:'https://example.test'},400);
 await post('organizer/mail',{...settings,key:'a'.repeat(64)},502);
 assert.equal(messages.length,0);
 assert.equal((await post('organizer/mail',settings)).provider,'gmail');
 assert.ok(!JSON.stringify(await post('organizer/mail',{action:'read'})).includes(settings.key));
 await post('organizer/qr',{action:'configure',confirm:true,payee:'Sample Club',payload:'NOT-A-PAYABLE-QR'});
 const token='a'.repeat(64);
 const entry={token,distance:10,fee:1500,mode:'personal',name:'Test Runner',phone:'9800000000'};
 await post('start',entry,400);
 await post('start',{...entry,email:'runner@example.test'});
 for(let i=0;i<2;i++)await post('report',{token,confirm:true});
 assert.equal(messages.length,2);
 assert.match(messages[1].subject,/10K.*1,500/);
 const [row]=await post('organizer/list',{});
 assert.equal(row.status,'pending');
 await post('organizer/review',{prn:row.prn,distance:10,amount:1500,review:'waiting',reportedAt:row.reported_at,confirm:true,decision:'approve',transaction:'BANK-1234'});
 assert.deepEqual(messages.map(m=>m.to),[settings.to,settings.to,'runner@example.test']);
 assert.match(messages[2].subject,/approved/);
});
