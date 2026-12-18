import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import "@babylonjs/core/Animations/animatable";
import "@babylonjs/loaders/glTF";
import inventory from "./inventory.json";

const canvas=document.querySelector("canvas")!;
const model=document.querySelector<HTMLSelectElement>("#model")!;
const clip=document.querySelector<HTMLSelectElement>("#clip")!;
const output=document.querySelector("output")!;
const pause=document.querySelector<HTMLButtonElement>("#pause")!;
const engine=new Engine(canvas,true,{alpha:true,stencil:true});
engine.setHardwareScalingLevel(Math.max(1,canvas.clientHeight/900));
window.addEventListener("resize",()=>engine.resize());
const names: Record<string,string>={male:"男",female:"女",short_clean:"短发",side_part:"侧分",soft_bob:"短波波头",tied_back:"扎发",travel_denim:"旅行牛仔",smart_casual:"休闲正装",street_layer:"街头叠穿"};
inventory.forEach((a,i)=>model.add(new Option(a.id.split("-").map(k=>names[k]).join(" · "),String(i))));
let scene:Scene|undefined;
let paused=false;
function play(){
  if(!scene)return;
  const group=scene.animationGroups.find(g=>g.name===clip.value);
  scene.animationGroups.forEach(g=>g.stop());
  if(!group){output.value="此动作不可用";return}
  group.start(true);
  if(paused)group.pause();
}
clip.onchange=play;
pause.onclick=()=>{
  paused=!paused;
  pause.textContent=paused?"继续动画":"暂停动画";
  const group=scene?.animationGroups.find(g=>g.name===clip.value);
  if(paused)group?.pause();else group?.play(true);
};
async function change(){
  model.disabled=clip.disabled=pause.disabled=true;
  const a=inventory[Number(model.value)];
  scene?.dispose();scene=undefined;
  output.value="正在读取所选造型…";
  const next=new Scene(engine);
  try{
    next.clearColor=new Color4(0,0,0,0);
    const camera=new ArcRotateCamera("view",-Math.PI/2,1.48,3,new Vector3(0,.94,0),next);
    camera.lowerRadiusLimit=1.6;camera.upperRadiusLimit=5;camera.minZ=.03;
    camera.attachControl(canvas,true);
    new HemisphericLight("sky",new Vector3(.2,1,-.5),next).intensity=1.6;
    new DirectionalLight("key",new Vector3(-.3,-.6,1),next).intensity=1.7;
    const res=await fetch(a.relative,{integrity:a.integrity});
    if(!res.ok)throw Error();
    await SceneLoader.ImportMeshAsync("","",new Uint8Array(await res.arrayBuffer()),next,undefined,".glb");
    await next.whenReadyAsync();
    scene=next;
    play();
    output.value="已加载 1 套 · "+(a.bytes/1048576).toFixed(1)+" MiB · "+next.animationGroups.length+" 个动作";
  }catch(e){next.dispose();scene=undefined;output.value="该造型载入失败，请切换其他款式。";console.error(e)}
  finally{model.disabled=false;clip.disabled=pause.disabled=!scene}
}
model.onchange=change;
engine.runRenderLoop(()=>{if(!document.hidden)scene?.render()});
void change();
