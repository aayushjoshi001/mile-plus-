import {hex} from './payment.js';
import {photoStore,storageFull} from './photos.js';
const limit=2*1024*1024;
const fail=(error,status=400)=>Response.json({error},{status});
export const imageId=id=>typeof id==='string'&&/^[a-f0-9]{64}\.(jpg|png)$/.test(id);
export async function readArt(env,id){
 if(!imageId(id))return fail('Image unavailable.',404);
 const file=await photoStore(env).get('art/'+id);
 if(!file)return fail('Image unavailable.',404);
 return new Response(file,{headers:{'Content-Type':id.endsWith('.png')?'image/png':'image/jpeg',
  'Cache-Control':'private, max-age=31536000, immutable','Content-Security-Policy':"default-src 'none'; sandbox",'X-Content-Type-Options':'nosniff'}});
}
export async function uploadArt(request,env){
 if(Number(request.headers.get('content-length'))>limit)return fail('Image too large.',413);
 const data=new Uint8Array(await request.arrayBuffer());
 if(data.length>limit)return fail('Image too large.',413);
 const type=request.headers.get('content-type');
 const png=type==='image/png'&&[137,80,78,71,13,10,26,10].every((v,i)=>data[i]===v)&&[73,69,78,68,174,66,96,130].every((v,i)=>data[data.length-8+i]===v);
 const jpg=type==='image/jpeg'&&data[0]===255&&data[1]===216&&data[2]===255&&data.at(-2)===255&&data.at(-1)===217;
 if(data.length<60||(!png&&!jpg))return fail('Choose a valid photo.');
 const id=hex(await crypto.subtle.digest('SHA-256',data))+(png?'.png':'.jpg');
 const store=photoStore(env);
 if(await store.full(data.length))return fail(storageFull,507);
 await store.put('art/'+id,data,type);
 await env.DB.prepare('INSERT OR IGNORE INTO category_images(id) VALUES(?)').bind(id).run();
 return Response.json({id},{status:201});
}
export async function knownArt(db,list){
 const ids=[...new Set(list.flatMap(r=>[r.cover,r.beaconImage]).filter(id=>id&&!id.startsWith('/')))];
 if(!ids.length)return true;
 const row=await db.prepare('SELECT count(*) AS n FROM category_images WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(ids)).first();
 return row.n===ids.length;
}
