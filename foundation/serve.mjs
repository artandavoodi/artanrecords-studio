import {createServer} from 'node:http';
import {readFile,stat,realpath} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=process.env.BROWSER_TARGET_ROOT?path.resolve(process.env.BROWSER_TARGET_ROOT):process.argv.includes('--surface')?process.cwd():fileURLToPath(new URL('../docs/',import.meta.url));
const port=Number(process.env.PORT||process.argv.find(argument=>argument.startsWith('--port='))?.slice(7)||8912);
const canonicalRoot=await realpath(root);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid preview port');
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.jpeg':'image/jpeg','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2','.xml':'application/xml','.txt':'text/plain'};
createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(pathname.split('/').some(segment=>segment.startsWith('.')))throw new Error('Private preview path');
    let file=path.resolve(root,'.'+pathname);
    const relative=path.relative(root,file);
    if(relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))throw new Error('Outside public root');
    if((await stat(file)).isDirectory())file=path.join(file,'index.html');
    const canonicalFile=await realpath(file),canonicalRelative=path.relative(canonicalRoot,canonicalFile);
    if(canonicalRelative==='..'||canonicalRelative.startsWith('..'+path.sep)||path.isAbsolute(canonicalRelative))throw new Error('Outside canonical public root');
    res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');res.end(await readFile(file));
  }catch{res.statusCode=404;res.setHeader('Content-Type','text/html; charset=utf-8');res.end(await readFile(path.join(root,'404.html')).catch(()=> 'Not found'));}
}).listen(port,'127.0.0.1',()=>console.log(`Preview: http://127.0.0.1:${port}`));
