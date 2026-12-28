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
