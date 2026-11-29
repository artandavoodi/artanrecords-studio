import {createServer} from 'node:http';
import {readFile,realpath,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=await realpath(fileURLToPath(new URL('../../',import.meta.url)));
const port=Number(process.argv[2]);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid test server port');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2','.wasm':'application/wasm','.webmanifest':'application/manifest+json'};
const server=createServer(async(request,response)=>{
 response.setHeader('Cache-Control','no-store');
 try{
  const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
  if(pathname.split('/').some(part=>part.startsWith('.')))throw Error('Private path');
  let file=path.resolve(root,'.'+pathname);
  if((await stat(file)).isDirectory())file=path.join(file,'index.html');
  file=await realpath(file);
  const relative=path.relative(root,file);
  if(relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))throw Error('Outside checkout');
  response.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
  const bytes=await readFile(file);
  response.end(request.method==='HEAD'?undefined:bytes);
 }catch{response.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});response.end('Not found');}
});
server.listen(port,'127.0.0.1');
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
