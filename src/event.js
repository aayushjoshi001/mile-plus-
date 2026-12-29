export const defaults = {
  title: 'Mile Plus', subtitle: 'Run Club',
  date: '2027-04-24', venue: 'Chitwan, Nepal',
  open: true, fees: [800, 1500, 2500], times: ['07:00', '06:30', '06:00']
};
export const races = [
  {km: 5, name: 'Asian Elephant'},
  {km: 10, name: 'One-horned Rhino'},
  {km: 21, name: 'Bengal Tiger'}
];
export function isOpen(settings) {
  return settings.open && Date.now() < Date.parse(settings.date+'T'+settings.times.slice().sort()[0]+':00+05:45');
}

export function categories(event){
 return event.categories??races.map(({km,name})=>({id:String(km),km,name,artwork:km,description:'',includes:'Race beacon'}));
}
export const titleFor=r=>r.km?r.km+' KM · '+r.name:r.name;
export const entryLabel=e=>[e.distance?e.distance+' KM':'',e.category_name].filter(Boolean).join(' · ');
export const artIndex=r=>races.findIndex(a=>a.km===r.artwork);

export const categoryPalette=['#08795e','#6950c2','#ce590b','#1475bf','#c63168','#967400','#008695','#993faa'];
export function inkOn(hex){const m=/^#?([0-9a-f]{6})$/i.exec(String(hex));if(!m)return '#fff';const n=parseInt(m[1],16),l=(.2126*(n>>16)+.7152*((n>>8)&255)+.0722*(n&255))/255;return l>.62?'#1b1b1b':'#fff'}
export function categoryColor(event,id){
 const fallback={'5':0,'10':1,'21':2}[id]??parseInt(String(id??'').slice(0,6),16)%categoryPalette.length;
 return event.categoryColors?.[id]||categoryPalette[fallback]||'#536171';
}

// Sample prizes shown until the club writes its own in Organizer → Branding.
export const defaultPrizes=[
 {reward:'Champion trophy + NPR 10,000',note:'For the first runner across the finish line.'},
 {reward:'Silver trophy + NPR 5,000',note:'For the second runner home.'},
 {reward:'Bronze trophy + NPR 2,500',note:'For the third runner home.'}
];

// Site themes the Super Admin can switch between (Organizer → Branding). colors = [header, accent, page].
export const themes=[
 {id:'normal',name:'Normal',note:'Clean black and red for everyday runs.',colors:['#161616','#c91928','#ffffff']},
 {id:'celebration',name:'Celebration',note:'Gold, confetti and bunting across the whole site.',colors:['#161616','#f2b134','#fffaf0']},
 {id:'t-marigold',name:'Marigold',note:'Warm orange and sunshine yellow, friendly and rounded.',colors:['#161616','#f08a00','#fffaf0']},
 {id:'t-forest',name:'Forest',note:'Deep green and sage. Calm, trail-run feel.',colors:['#161616','#1f6f50','#f6f8f4']},
 {id:'t-ocean',name:'Ocean',note:'Crisp navy and bright blue with sharp corners.',colors:['#161616','#0a5bd3','#f4f8fc']},
 {id:'t-royal',name:'Royal',note:'Purple with a gold highlight, soft and premium.',colors:['#161616','#5b3cc4','#faf8ff']},
 {id:'t-mono',name:'Mono',note:'Strict black and white, square edges, hard shadows.',colors:['#161616','#111111','#ffffff']},
 {id:'t-rose',name:'Rose',note:'Pink and blush, gentle and modern.',colors:['#161616','#d6336c','#fff7f9']},
 {id:'t-volt',name:'Volt',note:'Electric lime on black. Fast and athletic.',colors:['#161616','#8bc400','#f7f8f2']},
 {id:'t-earth',name:'Earth',note:'Clay and sand tones, grounded and warm.',colors:['#161616','#b5532a','#fbf6ee']},
 {id:'t-sky',name:'Sky',note:'Airy light blue, very soft and clean.',colors:['#161616','#2b8fdb','#f3faff']},
 {id:'t-sunset',name:'Sunset',note:'Magenta to orange gradient accents.',colors:['#161616','#e0345b','#fff8f4']}
];

// Art for a category image: bundled presets start with "/", uploads are stored by id.
export const artUrl=id=>id.startsWith('/')?id:'/api/art/'+id;
export const presetCovers=['/anniversary-classic.jpg','/anniversary-premium.jpg','/anniversary-elite.jpg'];

// One-click template in Organizer → Event & fees: the 1st Anniversary Year Run with Classic, Premium and Elite.
export const anniversaryPreset={
 title:'1st Anniversary',subtitle:'Year Run',venue:'Chitwan, Nepal',
 categories:[
  {id:'a1c0000000000000000000000000c1a5',name:'Classic',artwork:5,cover:presetCovers[0],color:'#08795e',fee:500,time:'06:00',description:'The anniversary run for everyone: registration with T-shirt, race beacon and medal.',includes:'T-shirt\nRace beacon\nFinisher medal'},
  {id:'a1c0000000000000000000000000b2e4',name:'Premium',artwork:10,cover:presetCovers[1],color:'#6950c2',fee:1300,time:'06:00',description:'Registration plus a celebration breakfast after the run.',includes:'T-shirt\nRace beacon\nFinisher medal\nBreakfast'},
  {id:'a1c0000000000000000000000000e3f7',name:'Elite',artwork:21,cover:presetCovers[2],color:'#ce590b',fee:4500,time:'06:00',description:'Registration plus a bed and breakfast stay for two at Hotel Siddhartha, Narayanghat.',includes:'T-shirt\nRace beacon\nFinisher medal\nBed & breakfast package for 2 at Hotel Siddhartha, Narayanghat'}
 ]
};

// Instagram welcome wording. An empty heading builds "Happy 1st Anniversary!" from the event title.
export const defaultWelcome={heading:'',message:'One year of early mornings, tired legs and big smiles. Thank you for running with us. Here is to every mile still ahead, together.',button:'Join the celebration',enabled:true};

// Top banner wording. Empty fields fall back to the event title, subtitle and the standard labels.
export const defaultHero={line1:'',line2:'',badge:'',register:'',reel:'',reelUrl:''};

// A reel link the organizer can paste. Instagram and YouTube play in a frame, a direct .mp4 plays in the player.
export function reelSource(url){
 try{
  const u=new URL(url);if(u.protocol!=='https:')return null;
  if(['instagram.com','www.instagram.com'].includes(u.hostname)){const m=u.pathname.match(/^\/(?:[\w.]+\/)?(p|reel|reels)\/([\w-]+)/);return m?{kind:'frame',src:'https://www.instagram.com/'+(m[1]==='reels'?'reel':m[1])+'/'+m[2]+'/embed',link:'https://www.instagram.com/'+(m[1]==='reels'?'reel':m[1])+'/'+m[2]+'/',label:'Original reel on Instagram'}:null}
  if(['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(u.hostname)){const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.pathname.startsWith('/shorts/')?u.pathname.slice(8):u.searchParams.get('v');return /^[\w-]{6,20}$/.test(id||'')?{kind:'frame',src:'https://www.youtube-nocookie.com/embed/'+id,link:'https://www.youtube.com/watch?v='+id,label:'Open on YouTube'}:null}
  return /\.(mp4|webm)$/i.test(u.pathname)?{kind:'video',src:url,link:url,label:'Open the video'}:null;
 }catch{return null}
}

// Tickets one person can hold, counted by account, phone and email.
export const ticketLimit=3;
