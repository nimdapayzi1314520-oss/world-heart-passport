/** M3.4：可用但明确非最终的程序化音频通道；正式授权文件接入后替换同名槽位。 */
import type { GameSettings, GameStage } from "./SaveContract";

export const AUDIO_SLOTS = {
  harborAmbience: { id: "harbor_ambience", status: "MISSING_FORMAL", placeholder: "PROCEDURAL_DEV_PROXY" },
  midtownAmbience: { id: "midtown_traffic_crowd", status: "MISSING_FORMAL", placeholder: "PROCEDURAL_DEV_PROXY" },
  lobbyAmbience: { id: "hotel_lobby_roomtone", status: "MISSING_FORMAL", placeholder: "PROCEDURAL_DEV_PROXY" },
  roomAmbience: { id: "hotel_room_night", status: "MISSING_FORMAL", placeholder: "PROCEDURAL_DEV_PROXY" },
  footsteps: { id: "player_footsteps", status: "MISSING_FORMAL", placeholder: "PROCEDURAL_DEV_PROXY" },
  interactionSfx: { id: "interaction_sfx", status: "MISSING_FORMAL", placeholder: "PROCEDURAL_DEV_PROXY" },
} as const;

type SfxCue = "confirm" | "passport" | "checkin" | "elevator" | "completion";
type AmbientRoute = { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode };

export class AudioDirector {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambience: GainNode | null = null;
  private sfx: GainNode | null = null;
  /**
   * A stage ambience is a small graph rather than one source node. Keep every
   * node together so the previous level's filter/gain path is disconnected on
   * transition instead of remaining attached to the shared ambience bus.
   */
  private ambientRoute: AmbientRoute | null = null;
  private currentStage: GameStage = "start";
  private settings: GameSettings | null = null;

  async unlock(settings: GameSettings): Promise<void> {
    this.settings = settings;
    if (typeof AudioContext === "undefined") return;
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.ambience = this.context.createGain();
      this.sfx = this.context.createGain();
      this.ambience.connect(this.master);
      this.sfx.connect(this.master);
      this.master.connect(this.context.destination);
    }
    await this.context.resume();
    this.applyVolumes();
    this.startAmbience();
  }

  setStage(stage: GameStage, settings: GameSettings): void {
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

  dispose(): void {
    this.stopAmbience();
    this.master?.disconnect();
    this.ambience?.disconnect();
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

  private startAmbience(): void {
    this.stopAmbience();
    if (!this.context || !this.ambience || !["harbor", "times_square", "hotel_lobby", "hotel_room"].includes(this.currentStage)) return;
    const seconds = 2;
    const buffer = this.context.createBuffer(1, this.context.sampleRate * seconds, this.context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < channel.length; i += 1) channel[i] = Math.random() * 2 - 1;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const stageProfile: Record<string, { frequency: number; level: number }> = { harbor: { frequency: 420, level: .032 }, times_square: { frequency: 760, level: .024 }, hotel_lobby: { frequency: 250, level: .012 }, hotel_room: { frequency: 150, level: .007 } };
    const profile = stageProfile[this.currentStage];
    const stageGain = this.context.createGain();
    filter.type = "lowpass";
    filter.frequency.value = profile.frequency;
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
