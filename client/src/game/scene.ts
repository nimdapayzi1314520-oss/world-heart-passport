/** 黄昏护照：Babylon拥有画布与世界，React只作为生命周期安全的相框。 */
import { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Animations/animatable";
import type { Engine } from "@babylonjs/core/Engines/engine";
import { GameWorld } from "./GameWorld";

// The modular Babylon build leaves Scene._animate as a no-op until the
// animatable extension is registered. Keep the registration explicit instead
// of relying on a transitive glTF-loader import.

export type GameHandle = { scene: Scene; dispose: () => void };

export async function createGameScene(engine: Engine, canvas: HTMLCanvasElement): Promise<GameHandle> {
  const scene = new Scene(engine);
  try {
    const world = new GameWorld(scene, engine, canvas);
    scene.onBeforeRenderObservable.add(() => world.update());
    let disposed = false;
    return {
      scene,
      dispose: () => {
        if (disposed) return;
        disposed = true;
        try { world.dispose(); } finally { scene.dispose(); }
      },
    };
  } catch (error) {
    scene.dispose();
    throw error;
  }
}
