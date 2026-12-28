import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {database} from '../scripts/local-data.mjs';
import {api} from '../worker/api.js';
import {defaults} from '../src/event.js';
import {setProfile} from '../worker/personal.js';
const token=()=>randomBytes(32).toString('hex');
const env=()=>({DB:database(),ORGANIZER_EMAIL:'owner@example.test'});
const sample=(opts={})=>({name:'Test Runner',phone:'9812345678',email:'runner@example.test',token:token(),distance:5,fee:800,mode:'personal',...opts});
const owner={'oai-authenticated-user-id':'owner1','oai-authenticated-user-email':'owner@example.test'};
async function call(env,endpoint,data,headers={}){
 const request=new Request('https://example.test/api/'+endpoint,{method:data?'POST':'GET',headers:{'content-type':'application/json',...headers},body:data?JSON.stringify(data):undefined});
 const res=await api(request,env);
 const json=await res.json();return {code:res.status,...json};
}
async function ready(){
 const e=env();
 await setProfile(e.DB,{action:'configure',confirm:true,payload:'NON-PAYABLE-SAMPLE',payee:'Sample Club'});
 return e;
}
test('offers three independently priced tiers and reuses a registration token on retry',async()=>{
 const e=await ready();
 for(const [distance,fee] of [[5,800],[10,1500],[21,2500]]){
  const body=sample({distance,fee});
  const first=await call(e,'start',body);
  assert.equal(first.status,'pending');assert.equal(first.fee,fee);
  assert.equal(first.qr,'NON-PAYABLE-SAMPLE');
  assert.equal((await call(e,'start',body)).prn,first.prn);
  assert.equal((await call(e,'status',{token:token()})).code,404);
  assert.equal((await call(e,'simulate',body)).code,404);
  assert.equal((await call(e,'status',body)).status,'pending');
 }
 assert.equal(e.DB.prepare('select count(*) as n from entries').first().n,3);
});
test('server rejects client price changes, invalid contact, race, mode and cross-site requests',async()=>{
 const e=await ready();
 for(const bad of [{fee:1},{distance:9},{phone:'1'},{name:' '},{email:'x'},{mode:'live'}])
   assert.ok((await call(e,'start',sample(bad))).code>=400);
 assert.equal((await call(e,'start',sample(),{'sec-fetch-site':'cross-site'})).code,403);
 assert.equal((await call({...e,FONEPAY_MODE:'live'},'start',sample({mode:'live'}))).code,409);
});
test('admin only, validates fee changes and honors entry prices at checkout',async()=>{
 const e=await ready();
 const changes={...defaults,fees:[1100,1500,2200]};
 assert.equal((await call(e,'organizer/save',changes)).code,403);
 assert.equal((await call(e,'organizer/list',{}, {'oai-authenticated-user-email':e.ORGANIZER_EMAIL})).code,403);
 assert.equal((await call(e,'organizer/save',{...defaults,fees:[1,1,1]},owner)).code,400);
 const first=sample();
 await call(e,'start',first);
 assert.equal((await call(e,'organizer/save',changes,owner)).code,200);
 assert.equal((await call(e,'start',sample())).code,409);
 assert.equal((await call(e,'status',first)).fee,800);
 const registration=await call(e,'start',sample({fee:1100}));
 assert.equal(registration.fee,1100);
 assert.equal((await call(e,'organizer/list',{},owner))[0].name,'Test Runner');
 await call(e,'organizer/save',{...changes,open:false},owner);
 assert.equal((await call(e,'start',sample({fee:1100}))).code,409);
});

test('Custom packages can share distances and fees. Saved entries survive category removal.',async()=>{
 const e=await ready();
 const item={id:'a'.repeat(32),name:'Family run',km:3.5,artwork:10,description:'All ages',includes:'Water\nRace beacon'};
 const youth={...item,id:'b'.repeat(32),name:'Youth run'};
 const crew={...item,id:'c'.repeat(32),name:'Support crew',km:null};
 const settings={...defaults,categories:[item,youth,crew],fees:[500,500,300],times:['07:00','08:00','06:00']};
 const save=data=>call(e,'organizer/save',data,owner);
 assert.equal((await call(e,'organizer/save',settings)).code,403);
 for(const invalid of [{km:-1},{artwork:12},{name:''},{id:youth.id},{includes:'A'.repeat(401)}])
  assert.equal((await save({...settings,categories:[{...item,...invalid},youth,crew]})).code,400);
 assert.equal((await save(settings)).code,200);
 const body=sample({categoryId:item.id,distance:3.5,fee:500});
 assert.equal((await call(e,'start',{...body,fee:1})).code,409);
 assert.equal((await call(e,'start',{...body,categoryVersion:'stale'})).code,409);
 const first=await call(e,'start',body);
 assert.equal(first.category_name,item.name);
 assert.equal(first.distance,3.5);
 assert.equal(first.artwork,10);
 const noKm=await call(e,'start',sample({categoryId:crew.id,distance:null,fee:300}));
 assert.equal(noKm.category_name,crew.name);
 assert.equal((await save({...settings,categories:[youth],fees:[750],times:['09:00']})).code,200);
 assert.equal((await call(e,'start',{...body,token:token()})).code,409);
 await call(e,'report',{token:body.token,confirm:true});
 const row=Object.values(await call(e,'organizer/list',{},owner)).find(row=>row.prn===first.prn);
 assert.equal(row.category_name,item.name);
 const approval={prn:first.prn,transaction:'MANUAL-1234',decision:'approve',review:'waiting',reportedAt:row.reported_at,amount:500,distance:3.5,confirm:true};
 assert.equal((await call(e,'organizer/review',approval,owner)).code,200);
 const approved=await call(e,'status',body);
 assert.equal(approved.status,'paid');
 assert.equal(approved.category_time,'07:00');
 assert.equal(approved.category_includes,item.includes);
 assert.equal(approved.fee,500);
});

test('Migrating existing entries preserves price, pass, distance and configured start',async()=>{
 const {DatabaseSync}=await import('node:sqlite');
 const {readFileSync,readdirSync}=await import('node:fs');
 const db=new DatabaseSync(':memory:');
 for(const file of readdirSync('drizzle').sort().filter(f=>/^000[0-7]_/.test(f)))db.exec(readFileSync('drizzle/'+file,'utf8'));
 db.prepare('INSERT INTO race_settings VALUES(1,?)').run(JSON.stringify({...defaults,times:['08:30','08:00','07:30']}));
 db.exec("INSERT INTO entries(prn,access_hash,mode,name,email,phone,distance,fee,created_at,status,beacon) VALUES('OLD','hash','live','Name','','',10,1300,100,'paid',99)");
 db.exec(readFileSync('drizzle/0008_categories.sql','utf8'));
 const row=db.prepare('SELECT * FROM entries').get();
 assert.deepEqual([row.distance,row.category_name,row.category_time,row.fee,row.status,row.beacon],[10,'One-horned Rhino','08:00',1300,'paid',99]);
 db.close();
});

test('Staff upload card and beacon images independently and later edits preserve the booked beacon',async()=>{
 const e=await ready(),files=new Map();
 e.BUCKET={put:(key,v)=>files.set(key,v),get:key=>files.has(key)?{body:files.get(key)}:null};
 const {readFile}=await import('node:fs/promises');
 const send=(body,type,auth=owner)=>api(new Request('https://example.test/api/art',{method:'POST',headers:{...auth,'content-type':type},body}),e);
 const jpeg=await readFile('assets/mile-plus.jpg'),png=await readFile('assets/synergy.png');
 assert.equal((await send(jpeg,'image/jpeg',{})).status,403);
 assert.equal((await send(jpeg,'image/jpeg',{...owner,origin:'https://unrelated.test'})).status,403);
 assert.equal((await send('bad','image/jpeg')).status,400);
 const cover=(await (await send(jpeg,'image/jpeg')).json()).id;
 const beaconImage=(await (await send(png,'image/png')).json()).id;
 assert.match(cover,/\.jpg$/);assert.match(beaconImage,/\.png$/);
 const image=await api(new Request('https://example.test/api/art/'+beaconImage),e);
 assert.equal(image.headers.get('content-type'),'image/png');
 assert.equal((await image.arrayBuffer()).byteLength,png.length);
 const cat={id:'5',name:'River loop',artwork:5,km:5,cover,beaconImage};
 const save=values=>call(e,'organizer/save',{...defaults,categories:[{...cat,...values}],fees:[800],times:['07:00']},owner);
 assert.equal((await save({cover:'https://elsewhere.test'})).code,400);
 assert.equal((await save({cover:'f'.repeat(64)+'.jpg'})).code,400);
 assert.equal((await save({})).event.categories[0].cover,cover);
 const body=sample();
 assert.equal((await call(e,'start',body)).beacon_image,beaconImage);
 assert.equal((await save({beaconImage:''})).code,200);
 assert.equal((await call(e,'status',body)).beacon_image,beaconImage);
 assert.equal((await call(e,'start',sample())).beacon_image,null);
});

test('Category colors are staff controlled, validated and persist for removed options',async()=>{
 const e=await ready();
 const save=categoryColors=>call(e,'organizer/save',{...defaults,categoryColors},owner);
 assert.equal((await call(e,'organizer/save',{...defaults,categoryColors:{5:'#012345'}})).code,403);
 assert.equal((await save({5:'bad'})).code,400);
 const original=sample();
 await call(e,'start',original);
 const {event}=await save({5:'#FA1234',10:'#005500'});
 assert.equal((await call(e,'event')).event.categoryColors['5'],'#fa1234');
 assert.equal((await call(e,'organizer/save',{...event,categories:event.categories.slice(1),fees:event.fees.slice(1),times:event.times.slice(1),categoryColors:{10:'#225566'}},owner)).code,200);
 const updated=(await call(e,'event')).event;
 assert.equal(updated.categoryColors['5'],'#fa1234');
 assert.equal(updated.categoryColors['10'],'#225566');
 assert.equal((await call(e,'status',original)).fee,800);
});
