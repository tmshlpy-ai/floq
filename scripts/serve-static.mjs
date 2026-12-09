import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
const root=join(process.cwd(),"out");
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".txt":"text/plain; charset=utf-8"};
createServer(async(req,res)=>{
 try{
  let pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  const appBasePath=(process.env.NEXT_BASE_PATH||"/floq/smart-test").replace(/\/$/,"");
  if(pathname===appBasePath || pathname.startsWith(appBasePath+"/")) pathname=pathname.slice(appBasePath.length)||"/";
  else if(pathname==="/floq" || pathname.startsWith("/floq/")) pathname=pathname.slice(5)||"/";
  let file=normalize(join(root,pathname));
  if(file!==root && !file.startsWith(root+sep)) throw new Error("invalid path");
  try{if((await stat(file)).isDirectory())file=join(file,"index.html");}catch{}
  const body=await readFile(file);
  res.writeHead(200,{"content-type":types[extname(file)]??"application/octet-stream","cache-control":"no-store"});res.end(body);
 }catch{res.writeHead(404);res.end("Not found");}
}).listen(4173,"127.0.0.1",()=>console.log("FLOQ static preview listening on 4173"));
