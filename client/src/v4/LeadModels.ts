/**
 * 九位男主候选 GLB 模型（0.15.0-models，Codex leads_models 包接入）。
 *
 * 资产：assets-models/<leadId>.glb，由 Codex 原包 *_rig_lh.glb 经
 * gltf-transform optimize（meshopt 压缩 + WebP 贴图，不简化几何）从
 * 每人约 1.0–1.3MB 压到 0.33–0.51MB，九人合计约 3.5MB。
 * 每人 52 骨、Idle/Walk/Dialogue 三段动画、面朝 -Z、脚底 y=0，
 * 与程序化代理同朝向，可直接替换。状态仍为 CANDIDATE
 * （formalAssetReady:false），不冒充正式蒙皮验收通过。
 *
 * 加载：按需懒加载（人物出现在当前城市才拉对应模型），失败/超时
 * 返回 null，调用方保留程序化代理，游戏始终可玩。meshopt 解码器
 * 本地打包（vendor/meshopt_decoder.js，MIT，meshoptimizer 1.3），
 * 不依赖 CDN。
 *
 * 玩家模型 player_rig 未接入：旅行者捏脸（性别/肤色/发型/服装）
 * 同步程序化人物是现有功能，候选玩家模型为固定成年男性外观，
 * 换上会丢捏脸，故保留程序化玩家。
 *
 * 三个 Day1 场景 GLB（harbor/times_square/butler_study）本批未接入：
 * 低多边形 + 巨型天空穹顶、招牌文字镜像、尺度与碰撞/互动布局
 * 与现行 NineRouteVenue 街区不对齐，硬换会破坏走近互动与指引；
 * 保留候选，待场景按现行街区坐标重做后再评估。
 */

import type { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import decoderUrl from "./vendor/meshopt_decoder.js?url";

const modelModules = import.meta.glob<string>("./assets-models/*.glb", {
  query: "?url",
  import: "default",
});

export const LEAD_MODEL_IDS: readonly string[] = Object.keys(modelModules)
  .map((path) => /\/([a-z]+)\.glb$/.exec(path)?.[1] ?? "")
  .filter(Boolean)
  .sort();

export interface LeadModelHandle {
  node: TransformNode;
  /** near=true 播 Dialogue（走近交谈），否则 Idle。 */
  setNear(near: boolean): void;
  dispose(): void;
}

let loaderReady: Promise<typeof import("@babylonjs/core/Loading/sceneLoader")> | null = null;

function loadSceneLoader() {
  loaderReady ??= (async () => {
    const { MeshoptCompression } = await import(
      "@babylonjs/core/Meshes/Compression/meshoptCompression"
    );
    MeshoptCompression.Configuration = { decoder: { url: decoderUrl } };
    // 先注册骨骼/动画类再加载 glTF loader，避免 Bone 未定义。
    const [{ Bone }, { Skeleton }, { PBRMaterial }] = await Promise.all([
      import("@babylonjs/core/Bones/bone"),
      import("@babylonjs/core/Bones/skeleton"),
      import("@babylonjs/core/Materials/PBR/pbrMaterial"),
    ]);
    void Bone;
    void Skeleton;
    void PBRMaterial;
    await import("@babylonjs/loaders/glTF");
    return import("@babylonjs/core/Loading/sceneLoader");
  })();
  return loaderReady;
}

/**
 * 懒加载某位男主的候选模型并挂到 parent 下（原点、面朝 -Z）。
 * 成功返回句柄（Idle 已播放），失败返回 null（调用方保留代理人物）。
 */
export async function loadLeadModel(
  scene: Scene,
  leadId: string,
  parent: TransformNode,
): Promise<LeadModelHandle | null> {
  const loadUrl = modelModules[`./assets-models/${leadId}.glb`];
  if (!loadUrl) return null;
  try {
    const [url, { SceneLoader }] = await Promise.all([loadUrl(), loadSceneLoader()]);
    if (scene.isDisposed) return null;
    const result = await SceneLoader.ImportMeshAsync("", "", url, scene, undefined, ".glb");
    if (scene.isDisposed) {
      result.meshes.forEach((mesh) => mesh.dispose(false, true));
      result.animationGroups.forEach((group) => group.dispose());
      return null;
    }
    const holder = new TransformNode(`lead-model-${leadId}`, scene);
    holder.parent = parent;
    holder.metadata = {
      assetStatus: "CANDIDATE_LEAD_MODEL",
      formalAssetReady: false,
      leadId,
    };
    result.meshes.forEach((mesh) => {
      mesh.isPickable = false;
      if (!mesh.parent) mesh.parent = holder;
    });
    const groups = new Map<string, AnimationGroup>();
    result.animationGroups.forEach((group) => groups.set(group.name.toLowerCase(), group));
    let current: AnimationGroup | undefined;
    const play = (name: string) => {
      const next = groups.get(name) ?? groups.get("idle");
      if (!next || next === current) return;
      current?.stop();
      next.start(true, 1, next.from, next.to, false);
      current = next;
    };
    play("idle");
    let near = false;
    return {
      node: holder,
      setNear(nextNear: boolean) {
        if (nextNear === near) return;
        near = nextNear;
        play(near ? "dialogue" : "idle");
      },
      dispose() {
        result.animationGroups.forEach((group) => group.dispose());
        holder.dispose(false, true);
      },
    };
  } catch (error) {
    console.warn(`[LeadModels] ${leadId} 模型加载失败，保留程序化代理`, error);
    return null;
  }
}
