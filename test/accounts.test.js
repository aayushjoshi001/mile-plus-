import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {database} from '../scripts/local-data.mjs';
import worker from '../dist/server/index.js';

const url='https://club.example.test';
const user=(id,email=id+'@example.test')=>({'oai-authenticated-user-id':id,'oai-authenticated-user-email':email});
const dev=user('dev'),owner=user('owner'),runner=user('sam'),other=user('someone');
const reg=()=>({token:crypto.randomUUID().replaceAll('-','').repeat(2),phone:'9812345678',email:'dev@example.test',name:'Test Runner',mode:'personal',fee:800,distance:5});
function setup(override={}){
 const env={DB:database(),SUPER_ADMIN_EMAIL:'Dev@example.test',ORGANIZER_EMAIL:'retired@example.test',...override};
 const get=(path,options={})=>worker.fetch(new Request(url+path,options),env);
 async function call(path,auth={},data,expected=200){
  const headers={'Content-Type':'application/json',...auth};
  const response=await get('/api/'+path,{headers,method:data?'POST':'GET',body:JSON.stringify(data)});
  const body=await response.json();
  assert.equal(response.status,expected,path+' '+JSON.stringify(body));
  return body;
 }
 return {call,get,env};
}
const assign={email:'Owner@EXAMPLE.test',revision:0,confirm:true};
test('Only the developer can delegate, replace or revoke Admin. All staff routes recheck access.',async()=>{
 const {call}=setup();
 const anon=await call('event',{'oai-authenticated-user-email':'dev@example.test'});
 assert.equal(anon.member,null);assert.equal(anon.organizer,false);
 await call('account/admin',{},assign,401);
 for(const visitor of [runner,owner,user('retired'),{'oai-authenticated-user-id':'anonymous'}]){
  const info=await call('event',visitor);
  assert.equal(info.member.role,'runner');assert.equal(info.organizer,false);
  for(const name of ['profile','connection'])assert.ok(!(name in info));
  assert.ok(!('admin' in info.member));
  await call('account/admin',visitor,assign,403);
 }
 const info=await call('event',dev);
 assert.equal(info.member.role,'super_admin');assert.equal(info.member.admin.email,'');
 for(const bad of [{confirm:false},{email:null},{email:'OWNER'},{email:'dev@EXAMPLE.test'}])
   await call('account/admin',dev,{...assign,...bad},400);
 await call('account/admin',{...dev,origin:'https://elsewhere.test'},assign,403);
 await call('account/admin',{...dev,'sec-fetch-site':'cross-site'},assign,403);
 assert.deepEqual(await call('account/admin',dev,assign),{email:'owner@example.test',revision:1});
 await call('account/admin',dev,assign,409);
 const active=await call('event',owner);
 assert.equal(active.member.role,'admin');assert.ok(active.organizer);assert.ok(!('admin' in active.member));
 assert.equal((await call('organizer/save',owner,info.event)).member.role,'admin');
 await call('organizer/list',owner,{});
 await call('albums',owner,{action:'link',volume:3,link:'https://photos.app.goo.gl/sample'});
 await call('account/admin',owner,{...assign,revision:1},403);
 await call('account/admin',dev,{...assign,email:'sam@example.test',revision:1});
 for(const action of ['organizer/list','organizer/qr','organizer/save','organizer/fonepay','organizer/import','albums'])
   await call(action,owner,{},403);
 assert.equal((await call('event',owner)).member.role,'runner');
 assert.equal((await call('event',runner)).member.role,'admin');
 await call('account/admin',dev,{...assign,email:'',revision:2});
 await call('organizer/list',runner,{},403);
 assert.deepEqual((await call('event',dev)).member.admin,{email:'',revision:3});
});
test('Profiles persist by trusted ID and cannot edit sign-in identity or privileges',async()=>{
 const {call}=setup({CLUB_ADMIN_EMAIL:'owner@example.test'});
 const headers={...runner,'oai-authenticated-user-full-name':encodeURIComponent('बिनय श्रेष्ठ'),'oai-authenticated-user-full-name-encoding':'percent-encoded-utf-8'};
 const initial=await call('event',headers);
 assert.equal(initial.member.name,'बिनय श्रेष्ठ');
 const details={name:'Sam Rana',phone:'9800000000',city:'Chitwan',distance:10};
 for(const bad of [{email:'dev@example.test'},{id:'dev'},{role:'admin'},{name:' '},{phone:'777'},{distance:7},{city:'x'.repeat(61)}])
  await call('account/save',runner,{...details,...bad},400);
 await call('account/save',{},details,401);
 const saved=await call('account/save',runner,details);
 assert.deepEqual(saved,{...details,role:'runner',email:'sam@example.test'});
 assert.deepEqual((await call('event',runner)).member,saved);
 assert.equal((await call('event',user('other','sam@example.test'))).member.phone,'');
 assert.equal((await call('event',user('sam','new@example.test'))).member.city,'Chitwan');
 assert.equal((await call('event',owner)).member.role,'admin');
 await call('account/admin',dev,{...assign,email:''});
 assert.equal((await call('event',owner)).member.role,'runner');
});
test('Account entries follow their creator on different devices. A token, PRN or matching contact email cannot cross accounts.',async()=>{
 const {call}=setup();
 await call('organizer/qr',dev,receiver);
 const form=reg(),entry=await call('start',runner,form);
 const {prn}=entry;
 const list=await call('account/entries',runner,{});
 assert.equal(list.length,1);assert.equal(list[0].prn,prn);
 for(const field of ['access_hash','owner_id','socket_url','qr','merchant','phone'])assert.ok(!(field in list[0]));
 for(const headers of [dev,other,user('someone','sam@example.test')]){
  assert.deepEqual(await call('account/entries',headers,{}),[]);
  await call('start',headers,form,404);
  for(const action of ['claim','status','listen','simulate']){
   await call(action,headers,{prn},404);
   await call(action,headers,{token:form.token},404);
  }
 }
 await call('account/entries',{},{},401);
 await call('status',{},{prn},401);
 await call('status',{},{token:form.token},404);
 assert.equal((await call('status',runner,{prn})).name,'Test Runner');
 await call('simulate',runner,{prn},404);
 assert.equal((await call('account/entries',runner,{}))[0].status,'pending');
});
test('Older guest entries link only once with the original browser key and matching phone',async()=>{
 const {call}=setup();
 await call('organizer/qr',dev,receiver);
 const form=reg(),entry=await call('start',{},form);
 const keys={phone:form.phone,tokens:[form.token]};
 assert.deepEqual(await call('account/entries',runner,{}),[]);
 await call('status',runner,{prn:entry.prn},404);
 assert.deepEqual((await call('account/link',runner,{...keys,phone:'9800000000'})).linked,[]);
 assert.deepEqual((await call('account/link',runner,{...keys,tokens:[reg().token]})).linked,[]);
 assert.deepEqual((await call('account/link',runner,keys)).linked,[0]);
 assert.deepEqual((await call('account/link',other,keys)).linked,[]);
 await call('status',{},{token:form.token},404);
 assert.equal((await call('account/entries',runner,{}))[0].prn,entry.prn);
});

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function view(t,get,identity,width=390,hash='#profile',external,prepare=()=>{}){
 const dom=new JSDOM(await (await get('/')).text(),{url:url+'/'+hash,runScripts:'outside-only'});
 const w=dom.window,d=w.document;
 t.after(()=>w.close());prepare(w);
 Object.defineProperty(w,'innerWidth',{value:width});
 w.fetch=(path,init={})=>external&&String(path).startsWith('https://')?external(String(path),init):get(path,{...init,headers:{...init.headers,...identity}});
 d.fonts={ready:Promise.resolve()};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.eval(await (await get('/app.js')).text());
 const find=async selector=>{
  for(let i=0;i<120;i++){const el=d.querySelector(selector);if(el)return el;await delay(10)}
  throw Error('Missing '+selector+' '+d.querySelector('dialog')?.textContent);
 };
 const click=async selector=>{(await find(selector)).click();await delay(25)};
 async function fill(selector,value){
   const el=await find(selector);
   Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
   el.dispatchEvent(new w.Event('input',{bubbles:true}));el.dispatchEvent(new w.Event('change',{bubbles:true}));await delay(15);
 }
 await find('.account-button:not(:disabled)');
 return {find,click,fill,d,w};
}
test('Celebration welcome opens on every home page load and stays away from sign-in and direct links',async t=>{
 const {get,call}=setup();
 const closed=await view(t,get,{},390,'');
 assert.equal(closed.d.querySelector('.welcome'),null);
 await call('organizer/theme',dev,{theme:'celebration'});
 const home=await view(t,get,{},390,'');
 await home.find('.welcome');await home.click('.welcome-go');
 assert.equal(home.d.querySelector('.welcome'),null);
 for(const path of ['','#albums']){
  const again=await view(t,get,{},390,path,undefined,w=>w.sessionStorage.setItem('mp-welcome','1'));
  await again.find('.welcome');
 }
 for(const path of ['#profile','#entries','?code=abc','?error=access_denied','?phone=home']){
  const page=await view(t,get,{},390,path);await delay(30);
  assert.equal(page.d.querySelector('.welcome'),null,path);
 }
});
test('A slow start never shows the default design, and a reload starts with the last one',async t=>{
 const {get,call}=setup();
 await call('organizer/theme',dev,{theme:'celebration'});
 const {event}=await (await get('/api/event')).json();
 async function open(saved){
  const dom=new JSDOM(await (await get('/')).text(),{url:url+'/',runScripts:'outside-only'}),w=dom.window;
  t.after(()=>w.close());
  w.document.fonts={ready:Promise.resolve()};
  let release;const wait=new Promise(resolve=>{release=resolve});
  if(saved)w.localStorage.setItem('mile-plus-event',saved);
  w.fetch=async(path,init)=>{if(path==='/api/event')await wait;return get(path,init)};
  w.eval(await (await get('/app.js')).text());
  for(let i=0;i<100&&!w.document.querySelector('header');i++)await delay(10);
  return {w,release,root:w.document.documentElement};
 }
 const first=await open();
 assert.equal(first.root.dataset.theme,undefined);
 assert.equal(first.w.document.querySelector('.welcome'),null);
 first.release();
 for(let i=0;i<100&&!first.w.localStorage.getItem('mile-plus-event');i++)await delay(10);
 assert.equal(first.root.dataset.theme,'celebration');
 assert.ok(first.w.document.querySelector('.welcome'));
 assert.equal(JSON.parse(first.w.localStorage.getItem('mile-plus-event')).theme,'celebration');
 const reload=await open(JSON.stringify(event));
 assert.equal(reload.root.dataset.theme,'celebration');
 assert.ok(reload.w.document.querySelector('.welcome'));
 // The club may have changed the theme since the last visit.
 const changed=await open(JSON.stringify({...event,theme:'t-ocean'}));
 assert.equal(changed.root.dataset.theme,'t-ocean');changed.release();
 for(let i=0;i<100&&changed.root.dataset.theme!=='celebration';i++)await delay(10);
 assert.equal(changed.root.dataset.theme,'celebration');
 const broken=await open('{"title":1');
 assert.equal(broken.root.dataset.theme,undefined);broken.release();
});
test('Guest sign-in, runner edit, saved preferences and registration defaults in the mobile interface',async t=>{
 const {get,call}=setup();
 await call('organizer/qr',dev,receiver);
 const guest=await view(t,get,{},360,'');
 await guest.click('.account-button');
 const login=await guest.find('dialog a');
 assert.equal(login.target,'_top');assert.equal(login.getAttribute('href'),'/signin-with-chatgpt?return_to=%2F%23profile');
 const {find,d,click,fill}=await view(t,get,runner);
 assert.equal((await find('dialog h2')).textContent,'Runner profile');
 assert.equal(d.querySelector('.club-tools,.access-link'),null);
 assert.equal((await find('.member-logout')).target,'_top');
 await click('.edit-account');
 await fill('[name=name]','Sam Rana');await fill('[name=city]','Chitwan');
 await fill('[name=phone]','9800000000');await fill('[name=distance]','21');
 await click('.member-form .primary');
 assert.equal((await find('.member-identity strong')).textContent,'Sam Rana');
 assert.equal((await find('.member-register')).textContent,'Register for 21 KM');
 await click('.member-register');
 assert.equal((await find('[name=name]')).value,'Sam Rana');
 assert.equal((await find('[name=phone]')).value,'9800000000');
 assert.equal((await find('[name=email]')).value,'sam@example.test');
 assert.equal((await find('.pick-card .scene h3')).textContent,'21 KM');
});
test('Super Admin confirmation and club owner tools on desktop and mobile',async t=>{
 const {get}=setup();
 const page=await view(t,get,dev,1440);
 assert.equal((await page.find('dialog h2')).textContent,'Super Admin profile');
 await page.click('.access-link');await page.fill('[name=ownerEmail]','owner@example.test');
 await page.click('.admin-access .primary');
 assert.equal((await page.find('.admin-access .primary')).textContent,'Confirm Admin');
 await page.click('.admin-access .primary');
 assert.equal((await page.find('.access-link small')).textContent,'owner@example.test');
 const club=await view(t,get,owner,360);
 assert.equal((await club.find('dialog h2')).textContent,'Admin profile');
 assert.equal(club.d.querySelector('.access-link'),null);
 assert.equal(club.d.querySelectorAll('.club-tools button').length,6);
 await club.click('.club-tools button:nth-child(3)');
 assert.equal((await club.find('.tabs [aria-pressed=true]')).textContent,'Albums');
 await page.click('.access-link');await page.click('.admin-access .outline');
 await page.click('.admin-access .primary');await page.find('.access-link');
 const removed=await view(t,get,owner,430);
 assert.equal((await removed.find('dialog h2')).textContent,'Runner profile');
});

test('Supabase connection is restricted and verified external users can never become staff',async t=>{
 const {call}=setup();
 const config={url:'https://sample.supabase.co',key:'sb_publishable_sample',confirm:true};
 await call('account/supabase',runner,config,403);
 await call('account/supabase',dev,{...config,key:'sb_secret_invalid'},400);
 await call('account/supabase',dev,{...config,url:'https://sample.supabase.co.evil.test'},400);
 const old=globalThis.fetch;
 t.after(()=>globalThis.fetch=old);
 globalThis.fetch=async(url,{headers})=>{
  assert.equal(headers.apikey,config.key);
  if(url===config.url+'/auth/v1/settings')return Response.json({external:{email:true,google:false}});
  assert.equal(url,config.url+'/auth/v1/user');
  if(headers.Authorization==='Bearer outage')return new Response('',{status:503});
  return headers.Authorization==='Bearer valid'?Response.json({email_confirmed_at:'2026',id:'dev',email:'dev@example.test',user_metadata:{role:'admin'}}):new Response('',{status:401});
 };
 await call('account/supabase',dev,config);
 await call('account/supabase',dev,config,400);
 const auth={'x-runner-token':'valid'};
 const info=await call('event',auth);
 assert.equal(info.member.role,'runner');assert.equal(info.member.provider,'supabase');
 assert.equal(info.organizer,false);
 await call('organizer/list',auth,{},403);
 await call('event',{...dev,'x-runner-token':'outage'},undefined,503);
 await call('event',{...dev,'x-runner-token':'expired'},undefined,401);
 await call('organizer/qr',dev,receiver);
 const one=reg(),first=await call('start',auth,one);
 assert.equal(first.beacon,1);
 assert.equal((await call('start',auth,one)).beacon,first.beacon);
 assert.equal((await call('start',auth,reg())).beacon,2);
 assert.equal((await call('status',auth,{prn:first.prn})).beacon,first.beacon);
 assert.equal((await call('organizer/list',dev,{})).find(x=>x.prn===first.prn).beacon,1);
 assert.deepEqual(await call('account/entries',dev,{}),[]);
});
test('Configured runner page offers Google and email sign-up',async t=>{
 const {get}=setup({SUPABASE_URL:'https://sample.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_demo'});
 const {find,click,d}=await view(t,get,{});
 assert.match((await find('.runner-login')).textContent,/Continue with Google/);
 await click('.runner-login .tabs button:last-child');
 assert.equal(d.querySelector('.runner-login input[type=password]').autocomplete,'new-password');
 assert.match(d.querySelector('.runner-login .primary').textContent,/Create account/);
});

test('Email login, sign-up, confirmation, reset and new password work against Supabase',async t=>{
 const base='https://sample.supabase.co/auth/v1/';
 const {get}=setup({SUPABASE_URL:'https://sample.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_demo'});
 const account={id:'u1',aud:'authenticated',email:'sam@example.test',email_confirmed_at:'2026',user_metadata:{full_name:'Sam Rana'}};
 const jwt=['{"alg":"HS256"}',JSON.stringify({sub:'u1',exp:4e9}),'sig'].map(v=>Buffer.from(v).toString('base64url')).join('.');
 const session={access_token:jwt,refresh_token:'r',token_type:'bearer',expires_in:3600,expires_at:4e9,user:account};
 const old=globalThis.fetch;t.after(()=>globalThis.fetch=old);
 globalThis.fetch=async()=>Response.json(account);
 const calls=[];
 async function supabase(url,init){
  const path=url.replace(base,'').split('?')[0],body=init.body?JSON.parse(init.body):null;
  calls.push({url,path,body,method:init.method});
  const deny=(code,status=400)=>Response.json({code,msg:code},{status,headers:{'X-Supabase-Api-Version':'2024-01-01'}});
  if(path==='settings')return Response.json({external:{email:true,google:false}});
  if(path==='signup')return Response.json({...account,email_confirmed_at:null,identities:[]});
  if(path==='token'&&url.includes('grant_type=password'))return deny(body.password==='right-password'?'email_not_confirmed':'invalid_credentials');
  if(path==='token'&&url.includes('grant_type=pkce'))return body.auth_code==='good'?Response.json(session):deny('flow_state_not_found',404);
  if(path==='user')return Response.json(account);
  if(path==='recover'||path==='resend')return Response.json({});
  throw Error('Unexpected '+url);
 }
 const last=path=>calls.findLast(c=>c.path===path);
 const page=await view(t,get,{},390,'#profile',supabase);
 const send=async()=>{page.d.querySelector('.runner-login').requestSubmit();await delay(120)};
 await page.find('.runner-login');await delay(40);
 assert.doesNotMatch(page.d.querySelector('.runner-login').textContent,/Google/);
 await page.fill('[name=email]','sam@example.test');await page.fill('[name=password]','nope');await send();
 assert.match(page.d.querySelector('.runner-login [role=alert]').textContent,/don’t match/);
 await page.fill('[name=password]','right-password');await send();
 assert.match(page.d.querySelector('.runner-login [role=alert]').textContent,/Confirm your email/);
 await page.click('.runner-login [role=alert] + .member-logout');await delay(80);
 assert.equal(last('resend').body.type,'signup');
 await page.click('.runner-login .tabs button:last-child');
 await page.fill('[name=name]','Sam Rana');await page.fill('[name=password]','right-password');await send();
 assert.equal(last('signup').body.data.full_name,'Sam Rana');
 assert.match(last('signup').url,/redirect_to=https%3A%2F%2Fclub\.example\.test%2F(&|$)/);
 assert.match(page.d.querySelector('.runner-login [role=status]').textContent,/Check your email/);
 await page.click('.runner-login > .member-logout');await send();
 assert.equal(last('recover').body.email,'sam@example.test');
 assert.match(page.d.querySelector('.runner-login [role=status]').textContent,/reset link/);

 // Follow the emailed link in the same browser, using the verifier it stored.
 const key='mile-plus-sample.supabase.co-code-verifier',verifier=page.w.localStorage.getItem(key);
 assert.match(verifier,/recovery/i);
 const back=await view(t,get,{},390,'?code=good',supabase,w=>w.localStorage.setItem(key,verifier));
 assert.equal((await back.find('dialog h2')).textContent,'Choose a new password');
 assert.equal(back.w.location.search,'');
 await back.fill('[name=password]','brand-new-pass');await back.fill('[name=repeat]','different-pass');
 const save=async()=>{back.d.querySelector('.member-form').requestSubmit();await delay(120)};
 await save();assert.match(back.d.querySelector('.member-form [role=alert]').textContent,/don’t match/);
 await back.fill('[name=repeat]','brand-new-pass');await save();
 assert.equal(last('user').method,'PUT');assert.equal(last('user').body.password,'brand-new-pass');
 assert.match((await back.find('dialog [role=status]')).textContent,/Password changed/);
 assert.equal(back.d.querySelector('.member-identity strong').textContent,'Sam Rana');

 // A stale or wrong-browser link explains itself and leaves the site usable.
 const stale=await view(t,get,{},390,'?code=bad',supabase,w=>w.localStorage.setItem(key,verifier));
 assert.match((await stale.find('.runner-login [role=alert]')).textContent,/couldn’t sign you in from that link/);
});

test('Hosted Supabase login gives one form and takes roles from confirmed emails only',async t=>{
 const base='https://sample.supabase.co/auth/v1/';
 const {call,get,env}=setup({SUPABASE_URL:'https://sample.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_demo'});
 const old=globalThis.fetch;t.after(()=>globalThis.fetch=old);
 let autoconfirm=false;
 const people={boss:'Dev@Example.test',gita:'gita@gmail.com',ram:'ram@gmail.com'},unconfirmed=new Set();
 globalThis.fetch=async(url,{headers,redirect})=>{
  assert.equal(redirect,'manual'); // Cloudflare rejects 'error'.
  if(url===base+'settings')return Response.json({external:{email:true},mailer_autoconfirm:autoconfirm});
  assert.equal(url,base+'user');
  const id=headers.Authorization.slice(7);
  return people[id]?Response.json({id,email:people[id],email_confirmed_at:unconfirmed.has(id)?null:'2026',user_metadata:{role:'super_admin'}}):new Response('',{status:401});
 };
 const as=id=>({'x-runner-token':id}),role=async id=>(await call('event',as(id))).member.role;
 // Identity headers mean nothing here, whoever sends them.
 const forged=await call('event',dev);
 assert.equal(forged.member,null);assert.equal(forged.organizer,false);
 await call('organizer/list',dev,{},403);
 assert.equal((await call('event',{...dev,...as('ram')})).member.role,'runner');

 assert.equal(await role('boss'),'super_admin');assert.equal(await role('gita'),'runner');
 await call('organizer/list',as('gita'),{},403);
 const add={email:'Gita@gmail.com',action:'add',revision:0,confirm:true};
 await call('account/admin',as('gita'),add,403);
 await call('account/admin',as('boss'),add);
 assert.equal(await role('gita'),'admin');assert.equal(await role('ram'),'runner');
 await call('organizer/list',as('gita'),{});
 await call('albums',as('gita'),{action:'link',volume:3,link:'https://photos.app.goo.gl/sample'});
 await call('account/admin',as('gita'),{...add,email:'ram@gmail.com',revision:1},403);

 unconfirmed.add('gita');await call('event',as('gita'),undefined,401);unconfirmed.clear();
 autoconfirm=true;
 for(const id of ['boss','gita']){assert.equal(await role(id),'runner');await call('organizer/list',as(id),{},403)}
 // Local testing may lift this. A text setting on a real host may not.
 env.LOCAL_UNCONFIRMED_STAFF='true';assert.equal(await role('boss'),'runner');
 env.LOCAL_UNCONFIRMED_STAFF=true;assert.equal(await role('boss'),'super_admin');assert.equal(await role('gita'),'admin');assert.equal(await role('ram'),'runner');
 delete env.LOCAL_UNCONFIRMED_STAFF;
 autoconfirm=false;
 await call('account/admin',as('boss'),{...add,action:'remove',email:'gita@gmail.com',revision:1});
 assert.equal(await role('gita'),'runner');

 const guest=await view(t,get,{});
 await guest.find('.runner-login');
 assert.doesNotMatch(guest.d.querySelector('dialog').textContent,/ChatGPT|Admin|portal/);
 const page=await view(t,get,as('boss'));
 assert.equal((await page.find('dialog h2')).textContent,'Super Admin profile');
 assert.equal(page.d.querySelector('.portal-switch'),null);assert.ok(page.d.querySelector('.member-entries'));
 await page.click('.access-link');
 assert.doesNotMatch(page.d.querySelector('.admin-access').textContent,/ChatGPT|private site/);
});

const receiver={action:'configure',confirm:true,payee:'Example Club',payload:'SIMULATED-NON-PAYABLE-CLUB-QR'};
const mail={action:'connect',to:'admin@example.test',from:'race@example.test',key:'re_samplefakeonly',confirm:true};
const registration=()=>({...reg(),email:'runner@example.test',mode:'personal',fee:1500,distance:10});
test('Manual review requires a matching credit, authentic staff and an unused bank transaction',async t=>{
 const {env,call}=setup({FONEPAY_CONFIG_KEY:'1'.repeat(64)});
 const messages=[];
 const old=globalThis.fetch;t.after(()=>{globalThis.fetch=old});
 let fail=false;
 globalThis.fetch=async (url,opts)=>{
  assert.equal(url,'https://api.resend.com/emails');
  assert.equal(opts.headers.Authorization,'Bearer '+mail.key);
  messages.push([JSON.parse(opts.body),opts.headers['Idempotency-Key']]);
  return fail?new Response('error',{status:500}):Response.json({id:'ok'});
 };
 await call('account/admin',dev,assign);
 await call('organizer/mail',runner,mail,403);
 await call('organizer/mail',owner,mail,403);
 await call('organizer/mail',owner,{action:'disable',confirm:true},403);
 await call('organizer/mail',dev,mail);
 const info=await call('organizer/mail',owner,{action:'read'});
 assert.equal(info.to,mail.to);assert.equal(info.key,undefined);
 assert.ok(!env.DB.prepare('SELECT sealed FROM notification_config').first().sealed.includes(mail.key));
 await call('start',runner,reg(),503);
 const config=await call('organizer/qr',owner,receiver);
 const {prn}=await call('start',runner,registration());
 const report={prn,transaction:'BANK-001',remark:'  '+prn+'\nfrom Sita ',confirm:true};
 await call('report',other,report,404);
 await call('report',runner,{...report,transaction:'!' },400);
 await call('report',runner,{...report,remark:'x'.repeat(81)},400);
 await call('report',runner,report);
 await call('report',runner,report);
 assert.equal(messages.length,2);
 const [alert]=messages[1];assert.deepEqual(alert.to,[mail.to]);assert.match(alert.text,/10K · NPR 1,500/);assert.match(alert.text,/#reviews/);
 const {name,phone}=registration();
 for(const line of ['Confirmed by: '+name,'Phone: '+phone,'Email: runner@example.test','Remark typed by runner: '+prn+' from Sita','Reported transaction: BANK-001'])assert.ok(alert.text.split('\n').includes(line),line);
 const pending=await call('status',runner,{prn});assert.equal(pending.status,'pending');assert.equal(pending.review,'waiting');assert.equal(pending.qr,null);
 const review=async prn=>(await call('organizer/list',owner,{})).find(x=>x.prn===prn);
 const row=await review(prn);assert.equal(row.reported_remark,prn+' from Sita');
 const approval={...report,reportedAt:row.reported_at,review:row.review,amount:1500,distance:10,decision:'approve'};
 await call('organizer/review',runner,approval,403);
 for(const invalid of [{amount:800},{distance:5},{transaction:'OTHER'},{confirm:false}]){
  await call('organizer/review',owner,{...approval,...invalid},invalid.confirm===false?409:400);
 }
 await call('organizer/import',owner,{key:config.profile.key,confirm:true,records:[{trace:report.transaction,note:prn,fee:1500,status:'success',currency:'NPR',direction:'credit'}]},404);
 fail=true;await call('organizer/review',owner,approval);
 assert.equal((await review(prn)).notice_state,'failed');
 assert.equal((await call('status',runner,{prn})).status,'paid');
 assert.equal((await call('notifications',runner,{}))[0].review,'approved');
 assert.deepEqual(await call('notifications',other,{}),[]);
 await call('organizer/review',owner,approval,409);
 fail=false;await call('organizer/retry',owner,{...approval,review:'approved'});
 assert.deepEqual(messages.at(-1)[0].to,['runner@example.test']);
 assert.equal(messages.at(-1)[1],messages.at(-2)[1]);
 await call('organizer/retry',owner,{...approval,review:'approved'},409);
 const next=await call('start',other,registration());
 await call('report',other,{...report,prn:next.prn});
 const duplicate={...approval,prn:next.prn,reportedAt:(await review(next.prn)).reported_at};
 await call('organizer/review',dev,duplicate,409);
 await call('organizer/review',dev,{...duplicate,decision:'check'});
 assert.equal((await call('notifications',other,{}))[0].review,'check');
 await call('report',other,{...report,prn:next.prn,transaction:'BANK-002'});
 await call('organizer/review',owner,duplicate,409);
 assert.equal((await review(next.prn)).status,'pending');
});
test('Mobile runner submits, organizer reviews by tier, and runner sees the approval and pass without email setup',async t=>{
 const {call,get}=setup();
 await call('organizer/qr',dev,receiver);
 const order=await call('start',runner,registration());
 const mobile=await view(t,get,runner,360,'#entries');
 await mobile.click('.ticket-card');
 await mobile.click('.report-box .primary');await mobile.click('.confirm-paid .primary');
 assert.match((await mobile.find('.ticket-summary.st-review')).textContent,/Under review/);
 const panel=await view(t,get,dev,1280,'#reviews');
 await panel.find('.review-box');
 await panel.click('[data-category="5"]');assert.equal(panel.d.querySelector('.review-box'),null);
 await panel.click('[data-category="10"]');
 assert.equal(panel.d.querySelector('.runner-filter [aria-pressed=true]').dataset.category,'10');
 assert.match(panel.d.querySelector('.runner-category').textContent,/Rhino/);
 assert.equal(panel.d.querySelector('.runner-filter [aria-pressed=true]').dataset.category,'10');
 await panel.click('[data-category="all"]');
 await panel.click('.review-box .decide .primary');
 await panel.click('.review-box .decide-confirm .primary');
 assert.equal((await call('status',runner,{prn:order.prn})).status,'paid');
 Object.defineProperty(mobile.d,'hidden',{value:false});
 await mobile.click('dialog .x');
 await mobile.find('.payment-alert');await mobile.click('.payment-alert button');
 await mobile.click('.ticket-card');assert.match((await mobile.find('.approved')).textContent,/Congratulations/);
});

test('Super Admin adds a team without replacing the first admin and revokes each independently',async()=>{
 const {call}=setup({CLUB_ADMIN_EMAIL:'owner@example.test'});
 const action={email:'sam@example.test',action:'add',revision:0,confirm:true};
 await call('account/admin',owner,action,403);
 await call('account/admin',runner,action,403);
 const team=await call('account/admin',dev,action);
 assert.deepEqual(team,{email:'owner@example.test',additional:['sam@example.test'],revision:1});
 for(const who of [owner,runner]){
  const info=await call('event',who);
  assert.equal(info.member.role,'admin');assert.ok(!info.member.admin);
  await call('organizer/list',who,{});
  await call('account/admin',who,{...action,action:'remove',revision:1},403);
 }
 await call('account/admin',dev,{...action,revision:1},400);
 await call('account/admin',dev,{...action,email:'third@example.test'},409);
 await call('account/admin',dev,{...assign,revision:1},400);
 await call('account/admin',dev,{...action,action:'remove',revision:1,email:team.email});
 await call('organizer/list',owner,{},403);
 await call('organizer/list',runner,{});
 await call('account/admin',dev,{...action,action:'remove',revision:2});
 await call('organizer/list',runner,{},403);
 assert.equal((await call('event',dev)).member.admin.email,'');
});

test('Leaving the payment QR asks first, unfinished entries reopen, and only unconfirmed ones can be removed',async t=>{
 const {call,get,env}=setup();
 await call('organizer/qr',dev,receiver);
 const start=()=>call('start',runner,{...registration(),token:[...crypto.getRandomValues(new Uint8Array(32))].map(v=>v.toString(16).padStart(2,'0')).join('')});
 const count=()=>env.DB.prepare('SELECT count(*) AS n FROM entries').first().n;
 const {prn}=await start();
 await call('cancel',other,{prn,confirm:true},404);
 await call('cancel',{},{prn,confirm:true},401);
 await call('cancel',runner,{prn},400);
 assert.equal(count(),1);
 // A different account sees nothing. The runner lands on the same QR.
 const stranger=await view(t,get,other,390,'');await delay(80);
 assert.equal(stranger.d.querySelector('.pay-simple'),null);
 const page=await view(t,get,runner,390,'');
 assert.ok((await page.find('.pay-simple')).textContent.includes(prn));
 assert.match(page.d.querySelector('.checkout .notice').textContent,/Welcome back/);
 await page.click('dialog .x');await page.find('.leave-payment');
 await page.click('.leave-payment .primary');
 assert.equal(page.d.querySelector('.leave-payment'),null);assert.ok(page.d.querySelector('.pay-simple'));
 page.w.dispatchEvent(new page.w.PopStateEvent('popstate'));
 await page.find('.leave-payment');await page.click('.leave-payment .outline');
 assert.equal(page.d.querySelector('.pay-simple'),null);assert.equal(count(),1);
 const again=await view(t,get,runner,390,'');await again.find('.pay-simple');
 await again.click('dialog .x');await again.click('.leave-payment .leave-remove');
 for(let i=0;i<50&&again.d.querySelector('.pay-simple');i++)await delay(10);
 assert.equal(again.d.querySelector('.pay-simple'),null);assert.equal(count(),0);
 // A confirmed payment can no longer be removed and does not reopen the QR.
 const next=await start();await call('report',runner,{prn:next.prn,confirm:true});
 await call('cancel',runner,{prn:next.prn,confirm:true},409);assert.equal(count(),1);
 const done=await view(t,get,runner,390,'');await delay(80);
 assert.equal(done.d.querySelector('.checkout'),null);
});

test('Runners lists only approved runners, and Admin and Super Admin see the remark code after approval',async t=>{
 const {call,get}=setup();
 await call('account/admin',dev,assign);await call('organizer/qr',dev,receiver);
 const add=async who=>(await call('start',who,{...registration(),token:[...crypto.getRandomValues(new Uint8Array(32))].map(v=>v.toString(16).padStart(2,'0')).join('')})).prn;
 const unpaid=await add(other),waiting=await add(other),approved=await add(runner);
 for(const [who,prn] of [[other,waiting],[runner,approved]])await call('report',who,{prn,confirm:true});
 const row=(await call('organizer/list',owner,{})).find(x=>x.prn===approved);
 await call('organizer/review',owner,{prn:approved,review:'waiting',reportedAt:row.reported_at,decision:'approve',distance:row.distance,amount:row.fee,transaction:'',confirm:true});
 for(const staff of [owner,dev]){
  const page=await view(t,get,staff,390,'#runners');await page.find('.runner');
  const codes=()=>[...page.d.querySelectorAll('.runner .runner-code')].map(x=>x.textContent).sort();
  assert.deepEqual(codes(),[approved]);
  assert.equal(page.d.querySelector('.runner .r-status').textContent,'Approved');
  assert.equal(page.d.querySelector('.status-filter'),null);
 }
});

test('Runners sharing one network can all register, while one account and one address stay limited',async()=>{
 const {call,env}=setup();await call('organizer/qr',dev,receiver);
 let count=0;
 const go=(who,status)=>call('start',who,{...registration(),phone:'98'+String(++count).padStart(8,'0'),email:'n'+count+'@example.test',token:count.toString(16).padStart(64,'0')},status);
 for(let i=0;i<60;i++)await go(user('member'+i));
 for(let i=0;i<40;i++)await go(runner,i<3?undefined:409);
 await go(runner,429);
 await go(other);
 for(let i=0;i<200;i++)await go({});
 await go({},429);
 const plan=env.DB.prepare('EXPLAIN QUERY PLAN SELECT prn,name FROM entries ORDER BY created_at DESC,prn LIMIT 250 OFFSET 0').all().results.map(x=>x.detail).join();
 assert.match(plan,/idx_entries_newest/);assert.doesNotMatch(plan,/TEMP B-TREE/);
});

test('The QR reopens only for the latest unconfirmed registration, never after payment is confirmed',async t=>{
 const {call,get}=setup();await call('organizer/qr',dev,receiver);
 const key=n=>n.toString(16).padStart(64,'0'),start=(who,n)=>call('start',who,{...registration(),phone:'980000000'+n,email:'k'+n+'@example.test',token:key(n)});
 const opens=async(who,tokens=[])=>{
  const page=await view(t,get,who,390,'',undefined,w=>w.localStorage.setItem('stride-entries-v1',JSON.stringify(tokens.map(key))));
  await delay(150);return page.d.querySelector('.pay-simple .copy-note')?.textContent||null;
 };
 const guest=await start({},1);
 assert.equal(await opens({},[1]),guest.prn);
 // Signed in without any registration yet: finish the one from this device.
 assert.equal(await opens(runner,[1]),guest.prn);
 await start(runner,2);await delay(5);const {prn}=await start(runner,3);
 assert.equal(await opens(runner,[1]),prn);
 await call('report',runner,{prn,confirm:true});
 assert.equal(await opens(runner,[1]),null);
 // The same for a guest whose latest registration is confirmed. Removed keys are skipped.
 await start({},4);await call('report',{},{token:key(4),confirm:true});
 assert.equal(await opens({},[4,1]),null);
 assert.equal(await opens({},[9,1]),guest.prn);
});

test('Confirming a payment asks first, and nothing is sent until the runner says yes',async t=>{
 const {call,get,env}=setup();await call('organizer/qr',dev,receiver);
 const {prn}=await call('start',runner,registration());
 const review=()=>env.DB.prepare('SELECT review FROM entries WHERE prn=?').bind(prn).first().review;
 const page=await view(t,get,runner,390,'');
 await page.click('.report-box .primary');
 const ask=await page.find('.confirm-paid');
 assert.match(ask.textContent,/Have you completed your payment/);assert.ok(ask.textContent.includes(prn));
 assert.equal(review(),null);
 await page.click('.confirm-paid .outline');
 assert.equal(page.d.querySelector('.confirm-paid'),null);assert.ok(page.d.querySelector('.pay-simple'));assert.equal(review(),null);
 await page.click('.report-box .primary');await page.click('.confirm-paid .primary');
 await page.find('.ticket-summary.st-review');
 assert.equal(page.d.querySelector('.confirm-paid'),null);assert.equal(review(),'waiting');
});

test('Register in My ticket closes it and scrolls to the categories on the page',async t=>{
 const {call,get}=setup();await call('organizer/qr',dev,receiver);
 const scrolled=[];
 const page=await view(t,get,runner,390,'',undefined,w=>{w.Element.prototype.scrollIntoView=function(){scrolled.push([this.id,!!w.document.querySelector('dialog .empty'),w.document.body.style.overflow])}});
 const button=[...page.d.querySelectorAll('header button')].find(b=>/My ticket/.test(b.textContent));
 button.click();await page.find('dialog .empty');
 await page.click('dialog .button.primary.full');await delay(200);
 assert.equal(page.d.querySelector('dialog .empty'),null);
 assert.equal(page.d.querySelector('dialog form'),null);
 assert.deepEqual(scrolled.filter(([id])=>id==='distances'),[['distances',false,'']]);
});

test('One person can hold three tickets, counted by account, phone and email',async()=>{
 const {call,env}=setup();await call('organizer/qr',dev,receiver);
 let count=0;const token=()=>(++count).toString(16).padStart(64,'0');
 const book=(who,phone,email,status,key=token())=>call('start',who,{...registration(),phone,email,token:key},status);
 // A guest: the same phone or the same email reaches the limit, in any letter case.
 const key=token(),first=await book({},'9800000001','a@example.test',undefined,key);
 await book({},'9800000001','b@example.test');await book({},'9800000002','A@example.test');
 await book({},'9800000001','c@example.test');
 assert.match((await book({},'9800000001','new@example.test',409)).error,/limit of 3 tickets per person, or this email or phone number is already used/);
 await book(runner,'+977 980-0000001','new@example.test',409);
 // Asking again for the same registration still opens it.
 assert.equal((await book({},'9800000001','a@example.test',undefined,key)).prn,first.prn);
 // Removing an unpaid one makes room.
 await call('cancel',{},{token:key,confirm:true});await book({},'9800000001','d@example.test');
 await book({},'9800000001','e@example.test',409);
 // A signed-in runner cannot pass it with new phones and emails.
 for(let i=0;i<3;i++)await book(other,'981000000'+i,'o'+i+'@example.test');
 await book(other,'9810000009','o9@example.test',409);
 // Unconfirmed entries stop counting after a day. Confirmed ones always count. Cancelled ones never do.
 const owner="owner_id=(SELECT owner_id FROM entries WHERE phone='9810000000')";
 env.DB.prepare('UPDATE entries SET created_at=created_at-90000000 WHERE '+owner).run();
 env.DB.prepare("UPDATE entries SET review='waiting' WHERE phone IN ('9810000000','9810000001')").run();
 await book(other,'9810000010','o10@example.test');await book(other,'9810000011','o11@example.test',409);
 env.DB.prepare("UPDATE entries SET review='rejected' WHERE phone='9810000000'").run();
 await book(other,'9810000012','o12@example.test');
 // Sent together, only three are saved.
 const all=await Promise.allSettled(Array.from({length:8},()=>book({},'9820000000','z@example.test')));
 assert.equal(env.DB.prepare("SELECT COUNT(*) AS n FROM entries WHERE phone='9820000000'").first().n,3);assert.equal(all.length,8);
});
