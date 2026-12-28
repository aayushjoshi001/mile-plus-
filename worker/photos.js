// Uploaded images go to the R2 bucket when it is connected, otherwise to D1.
// D1 rows hold at most 2 MB, so each file is stored as base64 parts.
const partSize=900000;
// D1 stops at 500 MB on the free plan. Leave room for registrations.
const capacity=350*1000*1000;
export const storageFull='Photo storage is full. Remove some album photos first.';
function encode(data){
 if(data.toBase64)return data.toBase64();
 let raw='';
 for(let i=0;i<data.length;i+=8192)raw+=String.fromCharCode(...data.subarray(i,i+8192));
 return btoa(raw);
}
const decode=text=>Uint8Array.fromBase64?Uint8Array.fromBase64(text):Uint8Array.from(atob(text),c=>c.charCodeAt(0));

export function photoStore({BUCKET,DB}){
 const remove=key=>DB.prepare('DELETE FROM photo_files WHERE key=?').bind(key).run();
 return {
  async full(size){
   if(BUCKET)return false;
   const {used}=await DB.prepare('SELECT total(size) AS used FROM photo_files').first();
   return used+size*4/3>capacity;
  },
  async put(key,data,type){
   if(BUCKET)return BUCKET.put(key,data,{httpMetadata:{contentType:type}});
   try{
    for(let part=0;part*partSize<data.length;part++){
     const text=encode(data.subarray(part*partSize,(part+1)*partSize));
     await DB.prepare('INSERT OR REPLACE INTO photo_files(key,part,size,data) VALUES(?,?,?,?)').bind(key,part,text.length,text).run();
    }
   }catch(error){await remove(key).catch(()=>{});throw error}
  },
  // Files saved before a bucket was connected stay readable.
  async get(key){
   const file=await BUCKET?.get(key);
   if(file)return file.body;
   const {results}=await DB.prepare('SELECT data FROM photo_files WHERE key=? ORDER BY part').bind(key).all();
   return results.length?new Blob(results.map(row=>decode(row.data))):null;
  },
  async delete(key){await BUCKET?.delete(key);await remove(key)}
 };
}
