import {api} from './api.js';
import files from 'site:files';

// Decode just the base64 groups that overlap the requested byte range.
function bytes(encoded,start,end){
  const offset=Math.floor(start/3);
  const part=encoded.slice(offset*4,Math.ceil((end+1)/3)*4);
  let data;
  if(Uint8Array.fromBase64)data=Uint8Array.fromBase64(part);
  else{
    const raw=atob(part);
    data=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i);
  }
  return data.subarray(start-offset*3,end+1-offset*3);
}
function asset(request,path,[type,encoded]){
  const headers={
    'Content-Type':type,'X-Content-Type-Options':'nosniff',
    'Cache-Control':type.startsWith('text/html')?'no-cache':path.endsWith('.js')||path.endsWith('.css')?'public, max-age=60':'public, max-age=86400',
    'Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'self'; connect-src 'self' https://*.supabase.co; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'"
  };
  const size=encoded.length/4*3-(encoded.endsWith('==')?2:encoded.endsWith('=')?1:0);
  let start=0,end=size-1,status=200;
  if(type==='video/mp4'){
    headers['Accept-Ranges']='bytes';
    const range=request.headers.get('Range')?.match(/^bytes=(\d*)-(\d*)$/i);
    if(request.method==='GET'&&range&&(range[1]||range[2])){
      if(range[1]){
        start=Number(range[1]);
        if(range[2])end=Math.min(end,Number(range[2]));
      }else start=Math.max(0,size-Number(range[2]));
      if(start>end)return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+size}});
      status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
    }
  }
  headers['Content-Length']=String(end-start+1);
  return new Response(request.method==='HEAD'?null:bytes(encoded,start,end),{status,headers});
}
export default {
  async fetch(request,env,ctx){
    const path=new URL(request.url).pathname;
    if(path.startsWith('/api/')){
      try{return await api(request,env,ctx)}
      catch{return Response.json({error:'Unable to load registration data. Try again shortly.'},{status:503,headers:{'Cache-Control':'no-store'}})}
    }
    if(!Object.hasOwn(files,path))return new Response('Not found',{status:404});
    return asset(request,path,files[path]);
  }
};
