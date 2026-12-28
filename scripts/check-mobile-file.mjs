import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import assert from 'node:assert/strict';
const raw=await readFile(process.argv[2]||'dist/Mile-Plus-Mobile.html','utf8');
const outer=new JSDOM(raw,{runScripts:'outside-only',url:'file:///Mile-Plus-Mobile.html'});
const {window:w}=outer;
const d=w.document;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
w.eval(d.querySelector('script').textContent);
const profiles=!!d.querySelector('.sample');
const list=profiles?['Super Admin','Admin','Runner']:['Home','Albums','Vol. 46','Profile'];
for(const [i,label] of list.entries()){
 const tab=d.querySelectorAll('nav a')[i];
 assert.equal(tab.textContent,label);
 tab.click();
 const html=d.querySelector('iframe').srcdoc;
 let view=new JSDOM(html,{runScripts:'outside-only',url:'about:srcdoc'});
 const fw=view.window,fd=fw.document;
 let scroll;
 fw.HTMLElement.prototype.scrollIntoView=function(){scroll=this.id};
 fw.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 fw.HTMLDialogElement.prototype.close=function(){this.open=false};
 fd.fonts={ready:Promise.resolve()};
 fw.eval(fd.querySelector('script').textContent);
 for(let n=0;n<100&&!fd.querySelector(profiles||i===3?'dialog':i===2?'.photo-grid':'.volume-card');n++)await wait(15);
 await wait(50);
 assert.equal(fd.querySelectorAll('.volume-card').length,6);
 if(profiles){
  assert.equal(fd.querySelector('dialog h2').textContent,label+' profile');
  assert.equal(!!fd.querySelector('.access-link'),i===0);
  assert.equal(!!fd.querySelector('.club-tools'),i<2);
  assert.equal(fd.querySelector('.member-logout').textContent,'Close preview');
  assert.ok(fd.querySelector('.member-email').textContent.endsWith('@example.test'));
  assert.ok(!fd.querySelector('[type=password]'));
  assert.ok(tab.hasAttribute('aria-current'));
  console.log(label,'OK');fw.close();continue;
 }
 if(i===3)assert.match(fd.querySelector('dialog').textContent,/offline copy/);
 if(i===1||i===2)assert.equal(scroll,'albums');
 if(i===2)assert.equal(fd.querySelectorAll('.photo-grid .tile').length,12);
 assert.ok(!fd.querySelector('.error'));
 for(const image of fd.querySelectorAll('img'))assert.ok(image.src.startsWith('data:image/'),image.src.substring(0,30));
 assert.ok(!fd.querySelector('footer button'));
 if(i===0){
  fd.querySelector('.watch').click();await wait(40);
  assert.ok(fd.querySelector('video').src.startsWith('data:video/mp4'));
 }
 console.log(label,'OK');
 fw.close();
}
w.close();
