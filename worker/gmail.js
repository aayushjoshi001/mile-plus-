export const gmailUrl=/^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,200}\/exec$/;
export async function sendGmail(config,to,subject,text,id){
 const encoder=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',encoder.encode(config.key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const sign=async value=>btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(value)))));
 const payload=JSON.stringify({id,time:Date.now(),to,subject,text});
 const signature=await sign(payload);
 const signal=AbortSignal.timeout(18000);
 let result=await fetch(config.url,{method:'POST',redirect:'manual',signal,
  headers:{'Content-Type':'application/json'},body:JSON.stringify({payload,signature})});
 if([302,303].includes(result.status)){
  const url=new URL(result.headers.get('location'));
  if(url.origin!=='https://script.googleusercontent.com'||url.username||url.password)return false;
  result=await fetch(url,{redirect:'manual',signal});
 }
 return result.ok&&(await result.json()).receipt===await sign('accepted:'+signature);
}
