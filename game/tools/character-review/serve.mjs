import {build} from "esbuild";
import {execFile} from "node:child_process";
import {createServer} from "node:http";
import {readFileSync, createReadStream} from "node:fs";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
const dir=fileURLToPath(new URL("./",import.meta.url));
const root=dir+"../../client/public/";
const manifest=JSON.parse(readFileSync(root+"assets/3d/dev/players/r3-player-candidate-manifest.json","utf8"));
const inventory=[];
for(const a of manifest.assets){
  if(!/^assets\/3d\/dev\/players\/(male|female)\/[a-z_]+\/[a-z_]+\.glb$/.test(a.relative)||a.formalAssetReady!==false||a.assetStatus!=="DEV_REVIEW_CANDIDATE")continue;
  const file=readFileSync(root+a.relative);
  const digest=createHash("sha256").update(file).digest();
  if(file.length!==a.bytes||digest.toString("hex")!==a.sha256){console.warn("Excluded:",a.id);continue}
  inventory.push({id:a.id,relative:a.relative,bytes:a.bytes,integrity:"sha256-"+digest.toString("base64")});
}
if(!inventory.length)throw Error("No verified review candidates");
const {outputFiles}=await build({entryPoints:[dir+"preview.ts"],bundle:true,minify:true,write:false,plugins:[{
  name:"verified-inventory",setup(b){
    b.onResolve({filter:/^\.\/inventory\.json$/},()=>({path:"inventory",namespace:"review"}));
    b.onLoad({filter:/.*/,namespace:"review"},()=>({contents:JSON.stringify(inventory),loader:"json"}));
  }
}]});
const html=readFileSync(dir+"index.html");
const host="127.0.0.1",port=4197;
createServer((req,res)=>{
  if(req.headers.host!==host+":"+port||!["GET","HEAD"].includes(req.method)){res.writeHead(403).end();return}
  res.setHeader("Cross-Origin-Resource-Policy","same-origin");
  res.setHeader("Content-Security-Policy","default-src 'self'; img-src 'self' blob: data:; style-src 'unsafe-inline'; frame-ancestors 'none'; connect-src 'self' blob: data:; worker-src 'self' blob:");
  if(req.url==="/"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end(html);return}
  if(req.url==="/preview.js"){res.writeHead(200,{"Content-Type":"application/javascript"}).end(outputFiles[0].contents);return}
  const a=inventory.find(item=>"/"+item.relative===req.url);
  if(!a){res.writeHead(404).end();return}
  console.log("Selected:",a.id);
  res.writeHead(200,{"Content-Type":"model/gltf-binary","Content-Length":a.bytes,"Cache-Control":"no-store"});
  if(req.method==="HEAD")res.end();else createReadStream(root+a.relative).on("error",()=>res.destroy()).pipe(res);
}).listen(port,host,()=>{
  const url="http://"+host+":"+port+"/";
  console.log(url,inventory.length,"verified candidates");
  if(process.env.WHP_OPEN_REVIEW==="1" && process.platform==="darwin")execFile("open",[url]);
});
