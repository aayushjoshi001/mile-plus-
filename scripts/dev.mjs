// Local-only adapter for the Sites preview. Real requests use platform identity and D1.
import {mkdir,readFile,writeFile,unlink} from 'node:fs/promises';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {database} from './local-data.mjs';
const option=key=>process.argv.includes(key)?process.argv[process.argv.indexOf(key)+1]:null;
const port=Number(option('--port')||process.env.PORT||5173);
const host=option('--host') || '127.0.0.1';
execFileSync(process.execPath,['scripts/build.mjs'],{stdio:'inherit'});
const dir='.preview-photos';
await mkdir(dir,{recursive:true});
const filepath=key=>dir+'/'+key.replaceAll('/','-');
const BUCKET={
  async put(key,data){await writeFile(filepath(key),data)},
  async get(key){try{return {body:await readFile(filepath(key))}}catch{return null}},
  async delete(key){await unlink(filepath(key))}
};
try{process.loadEnvFile('.env')}catch(error){if(error.code!=='ENOENT')throw error}
// Guest mode uses the real login with settings from .env. Otherwise every visit is a simulated developer.
const guest=process.argv.includes('--guest');
const env={BUCKET,DB:database('.preview.sqlite'),...(guest?{LOCAL_UNCONFIRMED_STAFF:host==='127.0.0.1'}:{ORGANIZER_EMAIL:'local@example.test'})};
if(guest)for(const key of ['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','SUPER_ADMIN_EMAIL','CLUB_ADMIN_EMAIL'])if(process.env[key])env[key]=process.env[key];
async function getWorker(){return (await import('../dist/server/index.js?'+Date.now())).default}
let worker=await getWorker();
process.on('SIGUSR2',async()=>{worker=await getWorker()});
createServer(async(req,res)=>{
 try{
  const chunks=[]; for await(const piece of req)chunks.push(piece);
  const headers=new Headers(req.headers);
  for(const key of [...headers.keys()])if(key.startsWith('oai-'))headers.delete(key);
  if(!guest){
   headers.set('oai-authenticated-user-id','local');
   headers.set('oai-authenticated-user-email',env.ORGANIZER_EMAIL);
  }
  const response=await worker.fetch(new Request('http://'+req.headers.host+req.url,{method:req.method,headers,body:chunks.length?Buffer.concat(chunks):undefined}),env);
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end('Preview error')}
}).listen(port,host,()=>console.log('Local: http://'+host+':'+port+'/'));
