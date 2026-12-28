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
export const titleFor=r=>r.km?r.km+'K · '+r.name:r.name;
export const entryLabel=e=>[e.distance?e.distance+'K':'',e.category_name].filter(Boolean).join(' · ');
export const artIndex=r=>races.findIndex(a=>a.km===r.artwork);

export const categoryPalette=['#08795e','#6950c2','#ce590b','#1475bf','#c63168','#967400','#008695','#993faa'];
export function categoryColor(event,id){
 const fallback={'5':0,'10':1,'21':2}[id]??parseInt(id.slice(0,6),16)%categoryPalette.length;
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
