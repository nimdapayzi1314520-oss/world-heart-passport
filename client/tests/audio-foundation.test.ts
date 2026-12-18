/** M3.4：所有音频槽必须可接入，但不得把程序化占位声称为最终音频。 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { AUDIO_SLOTS, AudioDirector } from "../src/game/AudioDirector";
import { renderFootstep, renderNycAmbience, renderNycJazz } from "../src/game/NycAudio";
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
  it("starts footsteps only after real movement and keeps music on its independent volume bus", async () => {
    vi.stubGlobal("AudioContext", TestAudioContext);
    const audio = new AudioDirector();
    const settings = defaultSettings();
    audio.setStage("harbor", settings);
    audio.updateFootsteps(.4, .05);
    expect(TestAudioContext.latest).toBeNull();
    await audio.unlock(settings);
    const context = TestAudioContext.latest!;
    audio.updateFootsteps(50, .05);
    audio.updateFootsteps(0, .05);
    expect(context.sources).toHaveLength(1);
    audio.updateFootsteps(.4, .05);
    audio.updateFootsteps(.4, .05);
    expect(context.sources).toHaveLength(2);
    const step = context.sources[1];
    expect(step.start).toHaveBeenCalledOnce();
    step.finish();
    expect(step.disconnect).toHaveBeenCalledOnce();
    audio.setStage("hotel_lobby", { ...settings, bgmVolume: 0 });
    expect(context.gains[3].gain.value).toBe(0);
    const music = context.sources[2];
    expect(music.loop).toBe(true);
    audio.updateSettings(settings);
    expect(context.gains[3].gain.value).toBeGreaterThan(0);
    audio.setStage("hotel_room", settings);
    expect(music.stop).not.toHaveBeenCalled();
    audio.setStage("harbor", settings);
    expect(music.stop).toHaveBeenCalledOnce();
    audio.dispose();
  });

  it("renders bounded non-silent, distinct ambiences and a loop-safe original piano/reed track", () => {
    const rate = 12000;
    const harbor = new Float32Array(rate * 12);
    const street = new Float32Array(rate * 12);
    const track = new Float32Array(rate * 24);
    const hard = new Float32Array(rate * .16);
    const soft = new Float32Array(rate * .16);
    renderNycAmbience(harbor, rate, "harbor");
    renderNycAmbience(street, rate, "times_square");
    renderNycJazz(track, rate);
    renderFootstep(hard, rate, false, 0);
    renderFootstep(soft, rate, true, 0);
    expect(harbor[7]).not.toBe(street[7]);
    expect(hard[384]).not.toBe(soft[384]);
    for (const samples of [harbor, street, track, hard, soft]) {
      const peak = samples.reduce((value, sample) => Math.max(value, Math.abs(sample)), 0);
      expect(peak).toBeGreaterThan(.01);
      expect(peak).toBeLessThan(1);
    }
    expect(track[0]).toBe(0);
    expect(Math.abs(track.at(-1)!)).toBeLessThan(.001);
  });

  it("renders five distinct NYC chapter beds and swaps venue audio without autoplay", async () => {
    const profiles = ["waterfront", "park", "diner", "studio", "transit"] as const;
    const fingerprints = profiles.map(profile => {
      const output = new Float32Array(12 * 12000);
      renderNycAmbience(output, 12000, profile);
      const peak = output.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
      expect(peak).toBeGreaterThan(.018);
      expect(peak).toBeLessThan(1);
      expect(Math.abs(output[0])).toBe(0);
      expect(Math.abs(output.at(-1)!)).toBeLessThan(.001);
      return peak;
    });
    expect(new Set(fingerprints).size).toBe(profiles.length);
    vi.stubGlobal("AudioContext", TestAudioContext);
    const audio = new AudioDirector();
    const settings = { ...defaultSettings(), bgmVolume: 0 };
    audio.setNYCVenue("waterfront", settings);
    expect(TestAudioContext.latest).toBeNull();
    await audio.unlock(settings);
    const context = TestAudioContext.latest!;
    const wind = context.sources[0];
    audio.setNYCVenue("diner", settings);
    expect(wind.stop).toHaveBeenCalledOnce();
    const jazz = context.sources[1];
    const kitchen = context.sources[2];
    expect(jazz.loop).toBe(true);
    expect(context.gains[3].gain.value).toBe(0);
    const ambientBefore = context.gains[1].gain.value;
    audio.updateSettings({ ...settings, bgmVolume: 100 });
    expect(context.gains[3].gain.value).toBeGreaterThan(0);
    expect(context.gains[1].gain.value).toBe(ambientBefore);
    audio.setNYCVenue("studio", settings);
    expect(jazz.stop).toHaveBeenCalledOnce();
    expect(kitchen.stop).toHaveBeenCalledOnce();
    audio.dispose();
    expect(context.sources.at(-1)?.stop).toHaveBeenCalledOnce();
  });

});
