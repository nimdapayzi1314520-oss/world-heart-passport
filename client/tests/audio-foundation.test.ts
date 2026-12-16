/** M3.4：所有音频槽必须可接入，但不得把程序化占位声称为最终音频。 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { AUDIO_SLOTS, AudioDirector } from "../src/game/AudioDirector";
import { defaultSettings } from "../src/game/SaveContract";

class TestNode {
  readonly connections: TestNode[] = [];
  readonly disconnect = vi.fn(() => { this.connections.length = 0; });
  connect(target: TestNode): TestNode { this.connections.push(target); return target; }
}

class TestGainNode extends TestNode {
  readonly gain = { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
}

class TestAudioBufferSourceNode extends TestNode {
  buffer: AudioBuffer | null = null;
  loop = false;
  onended: (() => void) | null = null;
  readonly start = vi.fn();
  readonly stop = vi.fn();
  finish(): void { this.onended?.(); }
}

class TestOscillatorNode extends TestNode {
  type: OscillatorType = "sine";
  readonly frequency = { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
  onended: (() => void) | null = null;
  readonly start = vi.fn();
  readonly stop = vi.fn();
  finish(): void { this.onended?.(); }
}

class TestBiquadFilterNode extends TestNode {
  type: BiquadFilterType = "lowpass";
  readonly frequency = { value: 0 };
}

class TestAudioContext extends TestNode {
  static latest: TestAudioContext | null = null;
  state: AudioContextState = "running";
  currentTime = 0;
  sampleRate = 16;
  readonly gains: TestGainNode[] = [];
  readonly sources: TestAudioBufferSourceNode[] = [];
  readonly oscillators: TestOscillatorNode[] = [];
  readonly filters: TestBiquadFilterNode[] = [];
  readonly resume = vi.fn(async () => undefined);
  readonly close = vi.fn(async () => undefined);

  constructor() { super(); TestAudioContext.latest = this; }
  createGain(): TestGainNode { const gain = new TestGainNode(); this.gains.push(gain); return gain; }
  createBuffer(_channels: number, length: number, _sampleRate: number): AudioBuffer {
    const data = new Float32Array(length);
    return { getChannelData: () => data } as AudioBuffer;
  }
  createBufferSource(): TestAudioBufferSourceNode { const source = new TestAudioBufferSourceNode(); this.sources.push(source); return source; }
  createOscillator(): TestOscillatorNode { const oscillator = new TestOscillatorNode(); this.oscillators.push(oscillator); return oscillator; }
  createBiquadFilter(): TestBiquadFilterNode { const filter = new TestBiquadFilterNode(); this.filters.push(filter); return filter; }
}

afterEach(() => {
  TestAudioContext.latest = null;
  vi.unstubAllGlobals();
});

describe("audio foundation", () => {
  it("keeps every current cue explicitly missing formal with a procedural proxy", () => {
    expect(Object.values(AUDIO_SLOTS).length).toBeGreaterThanOrEqual(6);
    Object.values(AUDIO_SLOTS).forEach((slot) => {
      expect(slot.status).toBe("MISSING_FORMAL");
      expect(slot.placeholder).toBe("PROCEDURAL_DEV_PROXY");
    });
  });

  it("releases the previous ambient graph on a level transition and game shutdown", async () => {
    vi.stubGlobal("AudioContext", TestAudioContext);
    const settings = defaultSettings();
    const audio = new AudioDirector();
    await audio.unlock(settings);
    audio.setStage("harbor", settings);
    const context = TestAudioContext.latest!;
    const harborSource = context.sources[0];
    const harborFilter = context.filters[0];
    const harborGain = context.gains.at(-1)!;

    audio.setStage("times_square", settings);

    expect(harborSource.stop).toHaveBeenCalledOnce();
    expect(harborSource.disconnect).toHaveBeenCalledOnce();
    expect(harborFilter.disconnect).toHaveBeenCalledOnce();
    expect(harborGain.disconnect).toHaveBeenCalledOnce();
    expect(harborSource.buffer).toBeNull();

    const timesSquareSource = context.sources[1];
    audio.dispose();

    expect(timesSquareSource.stop).toHaveBeenCalledOnce();
    expect(context.close).toHaveBeenCalledOnce();
  });

  it("disconnects stopped procedural SFX nodes after their short playback ends", async () => {
    vi.stubGlobal("AudioContext", TestAudioContext);
    const audio = new AudioDirector();
    await audio.unlock(defaultSettings());
    const context = TestAudioContext.latest!;

    audio.play("passport");
    const oscillator = context.oscillators[0];
    const envelope = context.gains.at(-1)!;
    oscillator.finish();

    expect(oscillator.disconnect).toHaveBeenCalledOnce();
    expect(envelope.disconnect).toHaveBeenCalledOnce();
    audio.dispose();
  });
});
