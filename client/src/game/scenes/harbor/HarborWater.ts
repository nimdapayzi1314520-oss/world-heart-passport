import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { SceneBuildContext } from "../SceneManifest";

// A single opaque surface. The glints are evaluated in world space, no reflection
// camera, video, cube map, screen copy or per-frame vertex buffer upload.
const vertexSource = `
  precision highp float;
  attribute vec3 position;
  uniform mat4 worldViewProjection;
  varying vec2 sea;
  void main(){
    sea = position.xz;
    gl_Position = worldViewProjection * vec4(position, 1.0);
  }
`;
const fragmentSource = `
  precision highp float;
  varying vec2 sea;
  uniform float tide;
  uniform vec3 eye;
  float rand2(vec2 p){
    vec3 q = fract(vec3(p.xyx) * vec3(.1093,.1031,.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float ripples(vec2 p){
    vec2 u = fract(p);
    u = u*u*(3.0 - 2.0*u);
    vec2 a = floor(p);
    return mix(mix(rand2(a), rand2(a+vec2(1,0)), u.x),
               mix(rand2(a+vec2(0,1)), rand2(a+vec2(1)), u.x), u.y);
  }
  void main(){
    vec2 v = sea - eye.xz;
    float d = max(length(v), 0.1);
    float toward = max(0., dot(normalize(vec2(.4,-1.)),v/d));
    float gloss = pow(toward, 38.);
    vec2 p = sea * vec2(1.3,8.0);
    float longWave = ripples(p*.16 + vec2(tide*.065,tide*.27));
    float wave = ripples(p*.55 + vec2(longWave,tide*1.15));
    float glint = ripples(p*1.7 + vec2(wave, -tide*1.02));
    float h = longWave*.24 + wave*.49 + glint*.27;
    float horizon = smoothstep(8.,82.,d);
    vec3 base = mix(vec3(.095,.205,.275), vec3(.385,.42,.55), h + horizon*.39);
    base += vec3(.18,.19,.19)*smoothstep(.58,.81,h);
    base += vec3(.53,.22,.068) * (smoothstep(.39,.89,h)+.32) * pow(toward, 5.);
    base = mix(base,vec3(1.,.87,.58), gloss * smoothstep(.47,.7,h) * .95);
    base += vec3(.21,.2,.19) * smoothstep(.73,.83,h) * (.35 + gloss);
    gl_FragColor=vec4(base,1.);
  }
`;

export function harborWater(ctx: SceneBuildContext): void {
  const root = ctx.node("harbor_sea", [0, -.48, 0]);
  const scene = root.getScene();
  const water = MeshBuilder.CreateGround("harbor_water", { width: 244, height: 244 }, scene);
  water.parent = root;
  water.isPickable = false;
  const mat = new ShaderMaterial("harbor_sunset_water", scene, { vertexSource, fragmentSource },
    { attributes: ["position"], uniforms: ["worldViewProjection", "eye", "tide"] });
  water.material = mat;
  let elapsed = 0;
  const move = typeof window !== "undefined" && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // Bound only while this mesh is drawn. The mesh owns both shader and callback.
  water.onBeforeRenderObservable.add(() => {
    if (move) elapsed += Math.min(.06, scene.getEngine().getDeltaTime() / 1000);
    mat.setFloat("tide", elapsed);
    if (scene.activeCamera) mat.setVector3("eye", scene.activeCamera.globalPosition);
  });
  water.onDisposeObservable.addOnce(() => mat.dispose(false, true));
}
