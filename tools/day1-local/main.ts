import {Engine} from "@babylonjs/core/Engines/engine";
import {createGameScene} from "../../client/src/game/scene";
import {createBabylonCanvasResizeCoordinator} from "../../client/src/game/BabylonCanvasResize";
const canvas=document.querySelector("canvas")!;
const engine=new Engine(canvas,true,{stencil:true});
const resize=createBabylonCanvasResizeCoordinator(canvas,engine);
createGameScene(engine,canvas).then(handle=>{
  engine.runRenderLoop(()=>{if(!document.hidden)handle.scene.render()});
  window.addEventListener("pagehide",e=>{if(!e.persisted){engine.stopRenderLoop();resize.dispose();handle.dispose();engine.dispose()}});
}).catch(error=>{document.body.textContent="启动失败："+error.message;});
