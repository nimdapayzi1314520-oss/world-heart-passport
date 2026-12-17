/** M3.4：可用但明确非最终的程序化音频通道；正式授权文件接入后替换同名槽位。 */
import type { GameSettings, GameStage } from "./SaveContract";
import { JAZZ_SECONDS, NYC_AMBIENCE, isNycStage, renderFootstep, renderNycAmbience, renderNycJazz, type NycVenue } from "./NycAudio";

export const AUDIO_SLOTS = {
  harborAmbience: { id: "harbor_ambience", status: "MISSING_FORMAL", placeholder: "PROCEDURAL_DEV_PROXY" },
  midtownAmbience: { id: "midtown_traffic_crowd", status: "MISSING_FORMAL", placeholder: "PROCEDURAL_DEV_PROXY" },
  lobbyAmbience: { id: "hotel_lobby_roomtone", status: "MISSING_FORMAL", placeholder: "PROCEDURAL_DEV_PROXY" },
  roomAmbience: { id: "hotel_room_night", status: "MISSING_FORMAL", placeholder: "PROCEDURAL_DEV_PROXY" },
  footsteps: { id: "player_footsteps", status: "MISSING_FORMAL", placeholder: "PROCEDURAL_DEV_PROXY" },
  nycMusic: { id: "nyc_piano_reed_music", status: "MISSING_FORMAL", placeholder: "PROCEDURAL_DEV_PROXY" },
  interactionSfx: { id: "interaction_sfx", status: "MISSING_FORMAL", placeholder: "PROCEDURAL_DEV_PROXY" },
} as const;

type SfxCue = "confirm" | "passport" | "checkin" | "elevator" | "completion";
type AmbientRoute = { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode };

export class AudioDirector {
  private context: AudioContext | null = null;
  private music: GainNode | null = null;
  private musicSource: AudioBufferSourceNode | null = null;
  private stepDistance = 0;
  private stepIndex = 0;
  private ambientStage: GameStage | NycVenue | null = null;
  private readonly cache = new Map<string, AudioBuffer>();
  private master: GainNode | null = null;
  private ambience: GainNode | null = null;
  private sfx: GainNode | null = null;
  /**
   * A stage ambience is a small graph rather than one source node. Keep every
   * node together so the previous level's filter/gain path is disconnected on
   * transition instead of remaining attached to the shared ambience bus.
   */
  private ambientRoute: AmbientRoute | null = null;
  private currentStage: GameStage | NycVenue = "start";
  private settings: GameSettings | null = null;

  async unlock(settings: GameSettings): Promise<void> {
    this.settings = settings;
    if (typeof AudioContext === "undefined") return;
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.ambience = this.context.createGain();
      this.sfx = this.context.createGain();
      this.music = this.context.createGain();
      this.music.connect(this.master);
      this.ambience.connect(this.master);
      this.sfx.connect(this.master);
      this.master.connect(this.context.destination);
    }
    try { await this.context.resume(); } catch { return; }
    this.applyVolumes();
    this.startAmbience();
  }

  setStage(stage: GameStage, settings: GameSettings): void {
    this.selectStage(stage, settings);
  }

  setNYCVenue(profile: NycVenue, settings: GameSettings): void {
    this.selectStage(profile, settings);
  }

  private selectStage(stage: GameStage | NycVenue, settings: GameSettings): void {
    if (stage !== this.currentStage) this.stepDistance = 0;
    this.currentStage = stage;
    this.settings = settings;
    this.applyVolumes();
    if (this.context?.state === "running") this.startAmbience();
  }

  updateSettings(settings: GameSettings): void {
    this.settings = settings;
    this.applyVolumes();
  }

  play(cue: SfxCue): void {
    if (!this.context || !this.sfx || this.context.state !== "running") return;
    const frequencies: Record<SfxCue, [number, number]> = { confirm: [440, 620], passport: [330, 660], checkin: [392, 523], elevator: [262, 392], completion: [392, 784] };
    const [from, to] = frequencies[cue];
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    const now = this.context.currentTime;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(to, now + .18);
    envelope.gain.setValueAtTime(.0001, now);
    envelope.gain.exponentialRampToValueAtTime(.12, now + .025);
    envelope.gain.exponentialRampToValueAtTime(.0001, now + .24);
    oscillator.connect(envelope);
    envelope.connect(this.sfx);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(now);
    oscillator.stop(now + .26);
  }

  updateFootsteps(distanceMeters: number, deltaSeconds: number): void {
    if (!this.context || !this.sfx || this.context.state !== "running" || !isNycStage(this.currentStage) ||
        !Number.isFinite(distanceMeters) || deltaSeconds <= 0 || distanceMeters < .002 ||
        distanceMeters > Math.max(.50, deltaSeconds * 12)) return;
    this.stepDistance += distanceMeters;
    if (this.stepDistance < .67) return;
    this.stepDistance %= .67;
    if (!this.settings?.sfxVolume) return;
    const soft = this.currentStage === "hotel_room" || this.currentStage === "studio" || this.currentStage === "park";
    const variant = this.stepIndex++ % 4;
    const buffer = this.buffer(`foot-${soft}-${variant}`, .16, (out, rate) => renderFootstep(out, rate, soft, variant));
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const gain = this.context.createGain();
    gain.gain.value = soft ? .28 : .38;
    source.connect(gain);
    gain.connect(this.sfx);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start();
  }

  dispose(): void {
    this.stopAmbience();
    this.master?.disconnect();
    this.ambience?.disconnect();
    this.stopMusic();
    this.music?.disconnect();
    this.music = null;
    this.cache.clear();
    this.ambientStage = null;
    this.stepDistance = 0;
    this.sfx?.disconnect();
    void this.context?.close();
    this.context = null;
    this.master = null;
    this.ambience = null;
    this.sfx = null;
  }

  private applyVolumes(): void {
    if (!this.settings) return;
    if (this.master) this.master.gain.value = .42;
    if (this.ambience) this.ambience.gain.value = this.settings.ambientVolume / 100;
    if (this.sfx) this.sfx.gain.value = this.settings.sfxVolume / 100;
    if (this.music) this.music.gain.value = this.settings.bgmVolume / 100 * .31;
  }

  private stopAmbience(): void {
    const route = this.ambientRoute;
    if (!route) return;
    try { route.source.stop(); } catch { /* source may already be stopped */ }
    route.source.buffer = null;
    route.source.disconnect();
    route.filter.disconnect();
    route.gain.disconnect();
    this.ambientRoute = null;
  }

  private buffer(key: string, duration: number, render: (out: Float32Array, rate: number) => void): AudioBuffer {
    const prior = this.cache.get(key);
    if (prior) return prior;
    const ctx = this.context!;
    // Render small cached buffers at most 24 kHz, rather than allocating at display/frame rate.
    const sampleRate = Math.min(ctx.sampleRate, 24000);
    const output = ctx.createBuffer(1, Math.ceil(sampleRate * duration), sampleRate);
    render(output.getChannelData(0), sampleRate);
    this.cache.set(key, output);
    return output;
  }

  private stopMusic(): void {
    const source = this.musicSource;
    if (!source) return;
    try { source.stop(); } catch { /* already stopped */ }
    source.disconnect();
    this.musicSource = null;
  }

  private syncMusic(stage: string): void {
    // Diegetic-inspired hotel music only, so outdoor scenes keep their own sonic identity.
    const shouldPlay = stage === "hotel_lobby" || stage === "hotel_room" || stage === "diner";
    if (!shouldPlay) { this.stopMusic(); return; }
    if (!this.context || !this.music || this.musicSource) return;
    const source = this.context.createBufferSource();
    source.buffer = this.buffer("nyc-jazz-demo", JAZZ_SECONDS, renderNycJazz);
    source.loop = true;
    source.connect(this.music);
    source.start();
    this.musicSource = source;
  }

  private startAmbience(): void {
    const stage = this.currentStage;
    if (this.ambientStage === stage || !this.context || !this.ambience || this.context.state !== "running") return;
    this.stopAmbience();
    this.ambientStage = stage;
    this.syncMusic(stage);
    if (!isNycStage(stage)) return;
    const profile = NYC_AMBIENCE[stage];
    const buffer = this.buffer(stage, profile.duration, (out, rate) => renderNycAmbience(out, rate, stage));
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const stageGain = this.context.createGain();
    filter.type = "lowpass";
    filter.frequency.value = stage === "hotel_room" || stage === "studio" ? 650 : stage === "hotel_lobby" || stage === "diner" ? 1600 : 5200;
    stageGain.gain.value = profile.level;
    source.buffer = buffer;
    source.loop = true;
    source.connect(filter);
    filter.connect(stageGain);
    stageGain.connect(this.ambience);
    source.start();
    this.ambientRoute = { source, filter, gain: stageGain };
  }
}
