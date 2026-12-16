import {build} from "esbuild";
import {mkdirSync,readFileSync,writeFileSync,copyFileSync,linkSync,chmodSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
const dir=fileURLToPath(new URL("./",import.meta.url)),root=resolve(dir,"../.."),dest=resolve(root,"../../outputs/NYC-Day1-Local");
mkdirSync(dest,{recursive:true});
await build({entryPoints:[dir+"main.ts"],bundle:true,minify:true,outfile:dest+"/game.js",define:{"import.meta.env":JSON.stringify({DEV:true,VITE_LOCAL_DAY1:"1",VITE_NYC_ART_PREVIEW:"1",VITE_ASSET_MODE:"development"})}});
copyFileSync(dir+"index.html",dest+"/index.html");
for(const name of ["开始试玩.command","试玩说明.txt"]) copyFileSync(dir+name,dest+"/"+name);
chmodSync(dest+"/开始试玩.command",0o755);
writeFileSync(dest+"/style.css",readFileSync(root+"/client/src/index.css","utf8").replace('@import "tailwindcss";','button{border:0;background:transparent;color:inherit} h1,h2,p{margin:0}'));
const pub=root+"/client/public/";
function include(path,source=path){
  const out=dest+"/"+path;mkdirSync(dirname(out),{recursive:true});
  try{linkSync(pub+source,out)}catch(e){if(e.code!=="EEXIST")throw e;if(!readFileSync(out).equals(readFileSync(pub+source)))throw Error("Existing file differs: "+path)}
}
for(const a of JSON.parse(readFileSync(pub+"assets/3d/dev/players/r3-player-candidate-manifest.json")).assets){
  if(createHash("sha256").update(readFileSync(pub+a.relative)).digest("hex")!==a.sha256){console.warn("excluded",a.id);continue}
  include(a.relative);
}
for(const a of JSON.parse(readFileSync(pub+"config/formal-assets.json")).assets.filter(a=>a.logicalPath.startsWith("assets/cinematics/")||a.logicalPath.endsWith("emblem.svg"))){
 if(createHash("sha256").update(readFileSync(pub+a.logicalPath)).digest("hex")!==a.sha256)throw Error(a.id);
 include(a.logicalPath);
}
for(const k of ["departure","harbor","midtown"])include("assets/dev-candidates/nyc-art/"+k+".jpg");
include("assets/3d/m3.5-formal-asset-manifest.json");
console.log(dest);
