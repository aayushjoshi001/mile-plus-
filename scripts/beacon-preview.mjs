import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
const data=async(file,mime)=>'data:'+mime+';base64,'+(await readFile(file)).toString('base64');
const poster=await data('assets/partners.webp','image/webp');
const css=(await readFile('src/style.css','utf8')).replaceAll('/anton.woff2',await data('node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2','font/woff2')).replaceAll('/sans.woff2',await data('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2','font/woff2')).replace(/url\(\/.*?\)/g,'none');
const out=await build({stdin:{resolveDir:process.cwd(),loader:'jsx',contents:`
 import {createRoot} from 'react-dom/client';
 import {useState} from 'react';
 import {Beacon} from './src/Beacon.jsx';
 import {defaults,races} from './src/event.js';
 function Samples(){
  const [i,set]=useState(0);
  const [spin,replay]=useState(0);
  const entry={name:'Asha Rana',distance:races[i].km,beacon:108+i,fee:defaults.fees[i],mode:'demo',status:'test',trace:'DEMO',prn:'SAMPLE'};
  return <><h2>Chitwan series</h2><p>Beacon preview · Sample entries</p>
   <div className="tabs">{races.map((r,n)=><button key={n} aria-pressed={i===n} onClick={()=>{set(n);replay(v=>v+1)}}>{r.km}K</button>)}</div>
   <Beacon key={spin} entry={entry} date="Sat, 24 Apr 2027" event={{...defaults,pickup:'the sample race desk'}} start={defaults.times[i]} money={n=>'NPR '+n}/>
  </>
 }
 createRoot(document.getElementById('preview')).render(<Samples/>)
`},bundle:true,jsx:'automatic',minify:true,write:false});
const js=out.outputFiles[0].text.replaceAll('/partners.webp',poster).replaceAll('/synergy.png',await data('assets/synergy.png','image/png'));
await writeFile(process.argv[2]||'dist/Beacons.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mile Plus · Beacon preview</title><style>'+css+'body{background:#ebedee;padding:16px 0}#preview{width:min(96%,460px);margin:auto;background:white;border-radius:22px;text-align:center;padding:20px}.tabs{margin-top:14px}.victory{font-size:1.8rem}h2{font-size:2rem}</style><div id="preview"></div><script>'+js.replaceAll('</script','<\\/script')+'</script></html>');
