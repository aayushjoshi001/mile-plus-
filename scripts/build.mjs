import {archive,assetPath} from '../src/archive.js';
import {build} from 'esbuild';
import {mkdir,readFile,writeFile,rm,cp} from 'node:fs/promises';
import {dirname} from 'node:path';
import {security} from '../worker/headers.js';
const files={};
for (const [path,mime,source] of [
  ['/mobile','text/html; charset=utf-8','src/mobile.html'],['/','text/html; charset=utf-8','src/page.html'],['/privacy','text/html; charset=utf-8','src/privacy.html'],['/style.css','text/css','src/style.css'],
  ...['distance-5','distance-10','distance-21','chitwan-run','city','high-five','start','streets','briefing','warmup','meetup','friends','circle','stretch','film',
      'partners','arrival','outside','smiles','huddle','lineup','finishers','prize-one','prize-two','prize-three','team','partner-gym','partner-boho','partner-coffee','partner-clearvision','partner-chiya']
    .map(name=>['/'+name+'.webp','image/webp','assets/'+name+'.webp']),
  ['/synergy.png','image/png','assets/synergy.png'],
  ['/mile-plus.jpg','image/jpeg','assets/mile-plus.jpg'],
  ...['classic','premium','elite'].map(n=>['/anniversary-'+n+'.jpg','image/jpeg','assets/anniversary-'+n+'.jpg']),
  ['/vol48.mp4','video/mp4','assets/vol48.mp4'],
  ['/anton.woff2','font/woff2','node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2'],
  ['/sans.woff2','font/woff2','node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2']
]) files[path]=[mime,(await readFile(source)).toString('base64')];
const phoneDistances=(await readFile('src/mobile.html','utf8'))
 .replace('src="/?phone=home"','src="/?phone=distances#distances"')
 .replace('href="/?phone=46#album-46" target="club">Vol. 46','href="/?phone=distances#distances" target="club">Distances');
files['/mobile/distances']=['text/html; charset=utf-8',Buffer.from(phoneDistances).toString('base64')];
for(const [volume,entry] of Object.entries(archive)){
  const length=entry.photos?.length||(entry.type?1:0);
  for(let i=0;i<length;i++){
    const path=assetPath(volume,i);
    files[path]=['image/webp',(await readFile('assets'+path)).toString('base64')];
  }
}
const result=await build({entryPoints:['src/app.jsx'],bundle:true,minify:true,platform:'browser',jsx:'automatic',target:'es2020',write:false});
files['/app.js']=['text/javascript',Buffer.from(result.outputFiles[0].contents).toString('base64')];
await mkdir('dist/.openai',{recursive:true});
await cp('.openai/hosting.json','dist/.openai/hosting.json');
await cp('drizzle','dist/drizzle',{recursive:true});
const bundle=(embedded,outfile)=>build({entryPoints:['worker/index.js'],bundle:true,minify:false,platform:'browser',format:'esm',target:'es2022',outfile,plugins:[{
  name:'site-assets',setup(b){
    b.onResolve({filter:/^site:files$/},()=>({path:'files',namespace:'embed'}));
    b.onLoad({filter:/.*/,namespace:'embed'},()=>({contents:'export default '+JSON.stringify(embedded)}));
  }
}]});
await bundle(files,'dist/server/index.js');

// Cloudflare limits Worker size, so it serves files itself. The Worker keeps the
// video because phones need its byte range support.
const publicDir='dist/cloudflare/public';
await rm(publicDir,{recursive:true,force:true});
const video=Object.fromEntries(Object.entries(files).filter(([,[type]])=>type==='video/mp4'));
for(const [path,[type,data]] of Object.entries(files)){
  if(video[path])continue;
  const file=publicDir+(path==='/'?'/index':path)+(type.startsWith('text/html')?'.html':'');
  await mkdir(dirname(file),{recursive:true});
  await writeFile(file,Buffer.from(data,'base64'));
}
await writeFile(publicDir+'/_headers','/*\n'+Object.entries(security).map(([k,v])=>'  '+k+': '+v+'\n').join(''));
await bundle(video,'dist/cloudflare/worker.js');
