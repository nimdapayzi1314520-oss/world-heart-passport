/** M3.0：记录真实运行时采样，不在缺少目标设备时制造FPS或内存结论。 */
import type { Engine } from "@babylonjs/core/Engines/engine";
import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation";
import { PerfCounter } from "@babylonjs/core/Misc/perfCounter";
import type { Observer } from "@babylonjs/core/Misc/observable";
import type { Scene } from "@babylonjs/core/scene";

export type PerformanceSample = { timestamp: number; fps: number; drawCalls: number; activeMeshes: number; activeLights: number; activeMaterials: number };
export type PerformanceSummary = { samples: number; averageFps: number; minimumFps: number; maximumDrawCalls: number; maximumActiveMeshes: number; maximumActiveLights: number; maximumActiveMaterials: number };
export class PerformanceSampler {
  private readonly samples: PerformanceSample[] = [];
  private elapsed = 0;
  private instrumentation: SceneInstrumentation | null = null;
  private instrumentedScene: Scene | null = null;
  private afterRenderObserver: Observer<Scene> | null = null;
  private lastDrawCalls = 0;
  update(delta: number, engine: Engine, scene: Scene): void {
    if (this.instrumentedScene !== scene) {
      if (this.instrumentedScene && this.afterRenderObserver) this.instrumentedScene.onAfterRenderObservable.remove(this.afterRenderObserver);
      this.instrumentation?.dispose();
      PerfCounter.Enabled = true;
      this.instrumentation = new SceneInstrumentation(scene);
      this.instrumentedScene = scene;
      this.afterRenderObserver = scene.onAfterRenderObservable.add(() => {
        this.lastDrawCalls = this.instrumentation?.drawCallsCounter.current ?? 0;
      });
    }
    this.elapsed += delta;
    if (this.elapsed < 1) return;
    this.elapsed = 0;
    this.samples.push({ timestamp: Date.now(), fps: Math.round(engine.getFps() * 10) / 10, drawCalls: this.lastDrawCalls, activeMeshes: scene.getActiveMeshes().length, activeLights: scene.lights.filter((light) => light.isEnabled()).length, activeMaterials: scene.materials.length });
    if (this.samples.length > 180) this.samples.shift();
  }
  snapshot(): PerformanceSample[] { return this.samples.map((sample) => ({ ...sample })); }
  summary(): PerformanceSummary {
    if (!this.samples.length) return { samples: 0, averageFps: 0, minimumFps: 0, maximumDrawCalls: 0, maximumActiveMeshes: 0, maximumActiveLights: 0, maximumActiveMaterials: 0 };
    return {
      samples: this.samples.length,
      averageFps: Math.round((this.samples.reduce((sum, sample) => sum + sample.fps, 0) / this.samples.length) * 10) / 10,
      minimumFps: Math.min(...this.samples.map((sample) => sample.fps)),
      maximumDrawCalls: Math.max(...this.samples.map((sample) => sample.drawCalls)),
      maximumActiveMeshes: Math.max(...this.samples.map((sample) => sample.activeMeshes)),
      maximumActiveLights: Math.max(...this.samples.map((sample) => sample.activeLights)),
      maximumActiveMaterials: Math.max(...this.samples.map((sample) => sample.activeMaterials)),
    };
  }
  clear(): void { this.samples.length = 0; this.elapsed = 0; this.lastDrawCalls = 0; }
  dispose(): void {
    if (this.instrumentedScene && this.afterRenderObserver) this.instrumentedScene.onAfterRenderObservable.remove(this.afterRenderObserver);
    this.afterRenderObserver = null;
    this.instrumentation?.dispose();
    this.instrumentation = null;
    this.instrumentedScene = null;
    this.clear();
  }
}
