/**
 * 《世界心动护照》声音引擎（第 5 批）
 *
 * 来源说明（不冒充正式音频）：仓库内没有可确认授权的正式音频资产
 * （Day1 基线的 AudioDirector 槽位全部 MISSING_FORMAL / PROCEDURAL_DEV_PROXY，
 * 历史 136 条音频来源待确认），因此本批不引入任何外部音频文件，
 * 全部用 WebAudio 程序合成：十城各有环境音氛围（滤波噪声 + 缓慢呼吸起伏）、
 * 柔和的和声垫音乐层、界面/互动/对话提示音。正式授权音频到位后，
 * 可在同一分轨结构上替换音源。
 *
 * 分轨：环境 / 音乐 / 音效三条总线 + 总静音，音量来自 PlayerSettings。
 * 对话场景自动压低环境与音乐（ducking）。默认低音量，首次用户手势后才启动
 * （浏览器自动播放策略），无 AudioContext 环境下静默降级不报错。
 */

import { DEFAULT_SOUND_SETTINGS, type SoundSettings } from "./PlayerSettings";

export const SOUND_SOURCE_NOTE =
  "程序合成环境音/音乐/音效（无外部音频文件）；正式授权音频尚未交付，不冒充真人配音或正式音效。";

export interface CityAmbience {
  cityId: string;
  /** 氛围说明（设置页与图鉴可展示） */
  label: string;
  /** 噪声低通截止频率：越低越闷（城市轰鸣），越高越透（雨/海风） */
  filterHz: number;
  /** 环境音相对电平（总线增益之前） */
  level: number;
  /** 呼吸起伏频率 Hz（海浪/风阵） */
  lfoHz: number;
  /** 音乐垫根音 Hz（每城不同调性中心） */
  rootHz: number;
}

export const CITY_AMBIENCE: readonly CityAmbience[] = [
  { cityId: "new_york", label: "纽约 · 街道低鸣与远处车流", filterHz: 480, level: 0.05, lfoHz: 0.07, rootHz: 196.0 },
  { cityId: "vancouver", label: "温哥华 · 海堤细雨与潮声", filterHz: 950, level: 0.04, lfoHz: 0.11, rootHz: 174.61 },
  { cityId: "rio", label: "里约 · 海风与浪花", filterHz: 720, level: 0.045, lfoHz: 0.09, rootHz: 220.0 },
  { cityId: "tokyo", label: "东京 · 河岸夜市的城市呼吸", filterHz: 640, level: 0.04, lfoHz: 0.06, rootHz: 207.65 },
  { cityId: "seoul", label: "首尔 · 灯光下的街区低语", filterHz: 600, level: 0.04, lfoHz: 0.06, rootHz: 233.08 },
  { cityId: "geneva", label: "日内瓦 · 湖面微风", filterHz: 820, level: 0.03, lfoHz: 0.05, rootHz: 185.0 },
  { cityId: "dublin", label: "都柏林 · 运河边的风", filterHz: 450, level: 0.045, lfoHz: 0.13, rootHz: 164.81 },
  { cityId: "barcelona", label: "巴塞罗那 · 地中海晚风", filterHz: 760, level: 0.04, lfoHz: 0.08, rootHz: 246.94 },
  { cityId: "copenhagen", label: "哥本哈根 · 港湾水声", filterHz: 560, level: 0.04, lfoHz: 0.1, rootHz: 155.56 },
  { cityId: "singapore_city", label: "新加坡 · 热带夜雨与虫鸣底噪", filterHz: 1050, level: 0.035, lfoHz: 0.07, rootHz: 261.63 },
];

export function ambienceForCity(cityId: string): CityAmbience {
  return CITY_AMBIENCE.find((c) => c.cityId === cityId) ?? CITY_AMBIENCE[0];
}

export type SoundCue = "ui" | "confirm" | "choice" | "stamp" | "message" | "step" | "error" | "ending";

/** 提示音频率走向（起→止 Hz）与时长；柔和正弦，不刺耳。 */
export const CUE_TONES: Readonly<Record<SoundCue, { from: number; to: number; seconds: number; peak: number }>> = {
  ui: { from: 520, to: 560, seconds: 0.08, peak: 0.05 },
  confirm: { from: 440, to: 620, seconds: 0.18, peak: 0.09 },
  choice: { from: 392, to: 523, seconds: 0.22, peak: 0.09 },
  stamp: { from: 330, to: 660, seconds: 0.3, peak: 0.11 },
  message: { from: 660, to: 880, seconds: 0.14, peak: 0.06 },
  step: { from: 140, to: 90, seconds: 0.09, peak: 0.07 },
  error: { from: 300, to: 220, seconds: 0.2, peak: 0.07 },
  ending: { from: 392, to: 784, seconds: 0.6, peak: 0.1 },
};

/** 对话压低系数：环境与音乐降到 35%，音效不受影响。 */
export const DUCK_FACTOR = 0.35;

export interface BusGains { ambient: number; music: number; sfx: number }

/** 由设置计算三条总线增益（纯函数，可测）。静音时全零。 */
export function busGains(settings: SoundSettings, ducked: boolean): BusGains {
  if (settings.muted) return { ambient: 0, music: 0, sfx: 0 };
  const duck = ducked ? DUCK_FACTOR : 1;
  return {
    ambient: (settings.ambient / 100) * 0.6 * duck,
    music: (settings.music / 100) * 0.5 * duck,
    sfx: (settings.sfx / 100) * 0.6,
  };
}

/** 音乐垫和弦（相对根音的频率比）：两个和弦交替，缓慢呼吸。 */
export const PAD_CHORDS: readonly (readonly number[])[] = [
  [1, 1.5, 2],
  [0.8909, 1.3348, 1.7818],
];

type AmbientGraph = {
  source: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
};

export class SoundEngine {
  private context: AudioContext | null = null;
  private buses: { ambient: GainNode; music: GainNode; sfx: GainNode } | null = null;
  private ambientGraph: AmbientGraph | null = null;
  private padNodes: OscillatorNode[] = [];
  private padTimer: ReturnType<typeof setInterval> | null = null;
  private padStep = 0;
  private settings: SoundSettings = { ...DEFAULT_SOUND_SETTINGS };
  private cityId = "new_york";
  private ducked = false;
  private started = false;

  /** 首次用户手势时调用；重复调用安全。无 WebAudio 时静默降级。 */
  unlock(settings?: SoundSettings): void {
    if (settings) this.settings = settings;
    if (typeof AudioContext === "undefined") return;
    if (!this.context) {
      try {
        this.context = new AudioContext();
      } catch {
        return;
      }
      const master = this.context.createGain();
      master.gain.value = 0.9;
      master.connect(this.context.destination);
      const mk = () => {
        const g = this.context!.createGain();
        g.connect(master);
        return g;
      };
      this.buses = { ambient: mk(), music: mk(), sfx: mk() };
    }
    void this.context.resume().catch(() => undefined);
    if (!this.started) {
      this.started = true;
      this.startAmbience();
      this.startPad();
    }
    this.applyGains();
  }

  updateSettings(settings: SoundSettings): void {
    this.settings = settings;
    this.applyGains();
  }

  setCity(cityId: string): void {
    if (cityId === this.cityId) return;
    this.cityId = cityId;
    if (this.started) {
      this.startAmbience();
      this.restartPad();
    }
  }

  /** 对话场景压低环境/音乐，离开对话恢复。 */
  setDucked(ducked: boolean): void {
    if (ducked === this.ducked) return;
    this.ducked = ducked;
    this.applyGains();
  }

  play(cue: SoundCue): void {
    if (!this.context || !this.buses || this.context.state !== "running" || this.settings.muted) return;
    const tone = CUE_TONES[cue];
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const env = this.context.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(tone.from, now);
    osc.frequency.exponentialRampToValueAtTime(tone.to, now + tone.seconds);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(tone.peak, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + tone.seconds);
    osc.connect(env);
    env.connect(this.buses.sfx);
    osc.onended = () => { osc.disconnect(); env.disconnect(); };
    osc.start(now);
    osc.stop(now + tone.seconds + 0.02);
  }

  dispose(): void {
    this.stopAmbience();
    this.stopPad();
    void this.context?.close().catch(() => undefined);
    this.context = null;
    this.buses = null;
    this.started = false;
  }

  private applyGains(): void {
    if (!this.buses || !this.context) return;
    const gains = busGains(this.settings, this.ducked);
    const t = this.context.currentTime;
    for (const key of ["ambient", "music", "sfx"] as const) {
      this.buses[key].gain.cancelScheduledValues(t);
      this.buses[key].gain.setTargetAtTime(gains[key], t, 0.25);
    }
  }

  private stopAmbience(): void {
    const g = this.ambientGraph;
    if (!g) return;
    try { g.source.stop(); } catch { /* 已停止 */ }
    try { g.lfo.stop(); } catch { /* 已停止 */ }
    g.source.disconnect(); g.filter.disconnect(); g.gain.disconnect();
    g.lfo.disconnect(); g.lfoGain.disconnect();
    this.ambientGraph = null;
  }

  private startAmbience(): void {
    this.stopAmbience();
    if (!this.context || !this.buses) return;
    const profile = ambienceForCity(this.cityId);
    const seconds = 3;
    const buffer = this.context.createBuffer(1, this.context.sampleRate * seconds, this.context.sampleRate);
    const channel = buffer.getChannelData(0);
    // 粉化噪声（逐样本低通混合）比白噪声柔和，避免尖锐嘶声。
    let last = 0;
    for (let i = 0; i < channel.length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = last * 0.92 + white * 0.08;
      channel[i] = last * 3.2;
    }
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = profile.filterHz;
    const gain = this.context.createGain();
    gain.gain.value = profile.level;
    const lfo = this.context.createOscillator();
    lfo.frequency.value = profile.lfoHz;
    const lfoGain = this.context.createGain();
    lfoGain.gain.value = profile.level * 0.45;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.buses.ambient);
    source.start();
    lfo.start();
    this.ambientGraph = { source, filter, gain, lfo, lfoGain };
  }

  private stopPad(): void {
    if (this.padTimer) { clearInterval(this.padTimer); this.padTimer = null; }
    for (const osc of this.padNodes) {
      try { osc.stop(); } catch { /* 已停止 */ }
      osc.disconnect();
    }
    this.padNodes = [];
  }

  private restartPad(): void {
    this.stopPad();
    this.startPad();
  }

  private startPad(): void {
    if (!this.context || !this.buses) return;
    const playChord = () => {
      if (!this.context || !this.buses) return;
      for (const osc of this.padNodes) {
        try { osc.stop(this.context.currentTime + 2.5); } catch { /* 已停止 */ }
      }
      this.padNodes = [];
      const profile = ambienceForCity(this.cityId);
      const chord = PAD_CHORDS[this.padStep % PAD_CHORDS.length];
      this.padStep += 1;
      const now = this.context.currentTime;
      for (const ratio of chord) {
        const osc = this.context.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = profile.rootHz * ratio;
        const env = this.context.createGain();
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(0.028, now + 3);
        env.gain.setValueAtTime(0.028, now + 6);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 9.5);
        osc.connect(env);
        env.connect(this.buses.music);
        osc.onended = () => { osc.disconnect(); env.disconnect(); };
        osc.start(now);
        osc.stop(now + 9.6);
        this.padNodes.push(osc);
      }
    };
    playChord();
    this.padTimer = setInterval(playChord, 9000);
  }
}

/** 全局单例：主流程共用一条声音链。 */
export const soundEngine = new SoundEngine();
