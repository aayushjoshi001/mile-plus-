// Produce a portable preview with the real client and public media only.
// No database, site identity, payment credentials or private uploads are bundled.
import {readFile,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {archive,assetPath} from '../src/archive.js';
import worker from '../dist/server/index.js';

const distanceOnly=process.argv.includes('--distances');
const profiles=process.argv.includes('--profiles');
const dest=process.argv.slice(2).find(a=>!a.startsWith('--'))||(profiles?'dist/Mile-Plus-Profile-Preview.html':'dist/Mile-Plus-Mobile.html');
// Compiled only into the offline file. These sample identities and role switches
// are never included in the hosted site or sent to any service.
const offlineRequest=`
async function request(path){
 if(path==='albums')return {};
 if(path==='event'){
  const role=window.mobileTab;
  const sample={runner:['Asha Sharma','runner',10],admin:['Kiran Shrestha','owner',5],super_admin:['Ravi Thapa','developer',21]}[role];
  const member=sample&&{role,name:sample[0],email:sample[1]+'@example.test',city:'Chitwan',distance:sample[2],phone:'',admin:role==='super_admin'?{email:'',revision:0}:undefined};
  return {event:defaults,open:isOpen(defaults),mode:'demo',member,organizer:!!member&&role!=='runner',signedIn:undefined};
 }
 if(path==='organizer/list'||path==='account/entries')return [];
 throw Error('Offline preview only. Changes are disabled.');
}
`;
async function resource(path){
 const response=await worker.fetch(new Request('https://preview.invalid'+path),{});
 if(!response.ok)throw Error('Missing '+path);
 return 'data:'+response.headers.get('Content-Type')+';base64,'+Buffer.from(await response.arrayBuffer()).toString('base64');
}
const paths=['/anton.woff2','/sans.woff2','/mile-plus.jpg','/vol48.mp4',...[
 'distance-5','distance-10','distance-21','chitwan-run','city','high-five','start','streets','briefing','warmup','meetup','friends','circle','stretch','film','partners',
 'arrival','outside','smiles','huddle','lineup','finishers','prize-one','prize-two','prize-three'
].map(name=>'/'+name+'.webp')];
for(const [n,data] of Object.entries(archive)){
 for(let i=0;i<(data.photos?.length||(data.type?1:0));i++)paths.push(assetPath(n,i));
}
const files=Object.fromEntries(await Promise.all(paths.filter(path=>!distanceOnly||/^\/(distance-|anton|sans)/.test(path)).map(async path=>[path,await resource(path)])));
const inline=text=>text.replace(/url\((\/[^)]+)\)/g,(_,path)=>'url("'+files[path]+'")');
const css=inline(await readFile('src/style.css','utf8'));
const result=await build({entryPoints:['src/app.jsx'],bundle:true,minify:true,platform:'browser',jsx:'automatic',target:'es2020',write:false,
 plugins:[{name:'portable-preview',setup(b){
   b.onLoad({filter:/src\/.*\.jsx$/},async({path})=>{
    let s=await readFile(path,'utf8');
    if(path.endsWith('/app.jsx')){
      s=s.slice(0,s.indexOf('async function request('))+
        offlineRequest+
        s.slice(s.indexOf('function saveFile('));
      s=s.replace("history.replaceState(null,'','#album-'+volume);","")
         .replace("if(location.hash.startsWith('#album-'))history.replaceState(null,'','#albums');","")
         .replace("useEffect(loadAlbums,[]);","useEffect(loadAlbums,[]);useEffect(()=>{if(window.mobileTab==='home')return;if(['runner','super_admin','admin','profile'].includes(window.mobileTab)){setModal({id:'profile'});return;}document.getElementById('albums').scrollIntoView({behavior:'instant'});if(window.mobileTab==='46')setModal({id:'volume',volume:46});},[]);")
         .replace("const url=location.origin+location.pathname+", "const url='https://mile-plus-run-club-chitwan.binayak-gaut-6211.chatgpt.site/'+")
         .replace('disabled={busy || mode===\'offline\'}','disabled')
         .replace('Demo checkout. No money will be collected.','Preview only. Registration and payment are disabled.');
    }
    if(distanceOnly&&path.endsWith('/app.jsx')){
     s=s.slice(0,s.indexOf('   <Header entries='))+'   <main>'+s.slice(s.indexOf('    <section id="distances"'),s.indexOf('    <RaceDay event='))+'</main>'+s.slice(s.indexOf("   {modal?.id==='register'"));
    }
    if(path.endsWith('/Profile.jsx'))s=s.replace('href="/signout-with-chatgpt?return_to=%2F" target="_top"', 'href="#" onClick={e=>{e.preventDefault();close()}}').replace('/>Sign out</a>','/>Close preview</a>');
    s=s.replace(/\b(src|poster)="(\/[^"]+)"/g,'$1={window.picture("$2")}')
       .replace(/\bsrc=\{(?!window\.picture\()([^}]+)\}/g,'src={window.picture($1)}');
    return {contents:s,loader:'jsx'};
   });
 }}]});
const app=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const content='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
 '<meta http-equiv="Content-Security-Policy" content="connect-src \'none\'; img-src data: blob:; media-src data:; font-src data:; form-action \'none\'">'+
 '<style>'+css+'</style></head><body><div id="app"></div><script>window.mobileTab="__TAB__";const pictures='+JSON.stringify(files)+';window.picture=path=>pictures[path]||path;'+app+'</script></body></html>';
if(distanceOnly){
 const standalone=content.replace('__TAB__','home').replace('</head>','<title>Mile Plus · Chitwan distances</title></head>');
 await writeFile(dest,standalone);
 process.exit(0);
}
let template=inline(await readFile('src/mobile.html','utf8'))
 .replace('href="/mile-plus.jpg"','href="'+files['/mile-plus.jpg']+'"')
 .replace(' src="/?phone=home"','')
 .replace('Registration and organizer controls use the live site.','This offline copy uses sample event settings. Payment and registration are disabled.');
if(profiles)template=template
 .replace('Mobile<br><span>preview','Profile<br><span>preview')
 .replace('Mobile preview |','Profile preview |')
 .replace(/<nav[\s\S]*?<\/nav>/,'<nav aria-label="Sample role"><a href="/?phone=super_admin">Super Admin</a><a href="/?phone=admin">Admin</a><a href="/?phone=runner">Runner</a></nav><div class="sample">Offline preview · Sample profiles only</div>')
 .replace('This offline copy uses sample event settings. Payment and registration are disabled.','Choose a role to see its tools. Changes, payments and registration are disabled.')
 .replace('</style>','nav a[aria-current]{background:#c91928;color:white}.sample{font-size:13px;font-weight:700;text-align:center;margin-top:10px}@media(max-width:475px){iframe{height:calc(100dvh - 86px)}}@media(min-width:831px){nav{margin-inline:-8px}nav a:first-child{flex:1.35}}</style>');
const controls='const phone=document.querySelector("iframe"),html='+JSON.stringify(content).replace(/</g,'\\u003c')+';'+
 'function show(tab){phone.srcdoc=html.replace("__TAB__",tab);document.querySelectorAll("nav a").forEach(a=>a.hash==="#"+tab?a.setAttribute("aria-current","true"):a.removeAttribute("aria-current"))}'+
 'document.querySelectorAll("nav a").forEach(a=>{const tab=new URL(a.getAttribute("href"),"https://preview.invalid").searchParams.get("phone");a.href="#"+tab;a.removeAttribute("target");a.onclick=e=>{e.preventDefault();show(tab)}});show("'+(profiles?'super_admin':'home')+'");';
await writeFile(dest,template.replace('</body>',()=>'<script>'+controls+'</script></body>'));
console.log('Saved',dest);
