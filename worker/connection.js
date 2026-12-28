import {hex} from './payment.js';

const bytes=s=>new TextEncoder().encode(s);
const decodeHex=s=>Uint8Array.from(s.match(/../g)||[],x=>parseInt(x,16));
const hasKey=env=>/^[a-f0-9]{64}$/.test(env.FONEPAY_CONFIG_KEY||'');
async function key(env){
  if(!hasKey(env))throw Error('Setup unavailable');
  return crypto.subtle.importKey('raw',decodeHex(env.FONEPAY_CONFIG_KEY),'AES-GCM',false,['encrypt','decrypt']);
}
function algo(iv,purpose='notifications'){return {name:'AES-GCM',iv,additionalData:bytes('mile-plus/'+purpose+'/settings/v1')}}
export async function encrypt(env,fields,purpose){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt(algo(iv,purpose),await key(env),bytes(JSON.stringify(fields)));
  return hex(iv)+hex(data);
}
export async function decrypt(env,sealed,purpose){
  const data=await crypto.subtle.decrypt(algo(decodeHex(sealed.slice(0,24)),purpose),await key(env),decodeHex(sealed.slice(24)));
  return JSON.parse(new TextDecoder().decode(data));
}
