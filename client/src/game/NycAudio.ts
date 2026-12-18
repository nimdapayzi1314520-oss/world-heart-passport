/** Original, sample-free developmental sound design. No field recordings or licensed tracks. */
const TAU = Math.PI * 2;
const clamp = (n: number) => Math.max(-1, Math.min(1, n));
function noise(seed: number) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 2147483648 - 1;
  };
}

export const NYC_AMBIENCE = {
  harbor: { seed: 53, level: .37, duration: 12 },
  times_square: { seed: 172, level: .30, duration: 12 },
  hotel_lobby: { seed: 405, level: .19, duration: 12 },
  hotel_room: { seed: 703, level: .10, duration: 12 },
  waterfront: { seed: 851, level: .37, duration: 12 },
  park: { seed: 902, level: .33, duration: 12 },
  diner: { seed: 113, level: .23, duration: 12 },
  studio: { seed: 498, level: .22, duration: 12 },
  transit: { seed: 387, level: .32, duration: 12 },
} as const;
export type NycVenue = "waterfront" | "park" | "diner" | "studio" | "transit";
export type NycStage = keyof typeof NYC_AMBIENCE;
export function isNycStage(stage: string): stage is NycStage {
  return Object.prototype.hasOwnProperty.call(NYC_AMBIENCE, stage);
}
const bump = (t: number, center: number, width: number) => Math.exp(-(((t - center) / width) ** 2));
function fadeLoop(t: number, duration: number) {
  return Math.max(0, Math.min(1, t / .18, (duration - t) / .18));
}

export function renderNycAmbience(out: Float32Array, rate: number, stage: NycStage) {
  const rnd = noise(NYC_AMBIENCE[stage].seed);
  const duration = out.length / rate;
  let slow = 0;
  let swift = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    const n = rnd();
    slow += (n - slow) * Math.min(.65, 190 / rate);
    swift += (n - swift) * Math.min(.75, 1700 / rate);
    let value = 0;
    if (stage === "harbor") {
      const tide = .45 + .4 * Math.sin(TAU * t / 4.1) + .12 * Math.sin(TAU * t / 1.7);
      const wake = bump(t, 2.5, .38) + .8 * bump(t, 7.4, .53);
      const ferry = bump(t, 8.4, .79) * (.023 * Math.sin(TAU * 83 * t) + .013 * Math.sin(TAU * 127 * t));
      value = slow * (.46 + tide) + swift * (.19 + wake * .40) + ferry;
    } else if (stage === "times_square") {
      const pass = bump(t, 1.9, .55) + .8 * bump(t, 6.2, .67) + .58 * bump(t, 10, .9);
      const engine = Math.sin(TAU * (96 * t + 18 * Math.atan((t - 2.1) * 2))) * .044 * pass;
      const voices = (.6 + .31 * Math.sin(TAU * 3.1 * t) * Math.sin(TAU * 2.7 * t)) * swift;
      const horn = bump(t, 5.0, .12) * Math.sin(TAU * 367 * t) * .027;
      value = slow * (.9 + pass * 2.6) + voices * .24 + engine + horn;
    } else if (stage === "waterfront") {
      const gust = .45 + .33 * Math.sin(TAU * t / 5) + .22 * Math.sin(TAU * t / 2.7);
      const waterLap = bump(t, 2.3, .27) + .77 * bump(t, 5.4, .48) + .81 * bump(t, 9.2, .36);
      value = slow * (1.8 + 2.8 * gust) + swift * (.13 + .52 * waterLap);
    } else if (stage === "park") {
      const rustle = .18 + .81 * bump(t, 1.4, .61) + .71 * bump(t, 7, .93);
      const bird = .035 * (bump(t, 3.21, .056) + bump(t, 3.37, .062))
        * Math.sin(TAU * (1430 * t + 3 * Math.sin(TAU * 4 * t)));
      value = slow * .45 + (swift - slow) * rustle + bird;
    } else if (stage === "diner") {
      const cup = bump(t, 2.5, .034) + .63 * bump(t, 8.6, .041);
      const counter = (.72 + .28 * Math.sin(TAU * 3.1 * t)) * swift;
      value = slow * .91 + counter * .35 + cup * (.035 * Math.sin(TAU * 620 * t) + swift * .14);
    } else if (stage === "studio") {
      const shutter = .54 + .42 * Math.sin(TAU * 24 * t);
      const projector = .026 * Math.sin(TAU * 71 * t) + .008 * Math.sin(TAU * 142 * t);
      value = slow * .58 + projector + (swift - slow) * .21 * shutter;
    } else if (stage === "transit") {
      const approach = bump(t, 6.3, 1.67);
      const motor = .046 * Math.sin(TAU * (68 * t + 13 * Math.atan((t - 6.1) * 1.1)));
      const brakes = (swift - slow) * .28 * bump(t, 7.3, .50);
      value = slow * (.78 + approach * 2.8) + approach * motor + brakes;
    } else {
      const isLobby = stage === "hotel_lobby";
      const air = Math.sin(TAU * 52 * t) * (isLobby ? .015 : .009) + slow * (isLobby ? .68 : .43);
      const door = isLobby ? bump(t, 5.5, .23) * (swift * .19 + .019 * Math.sin(TAU * 212 * t)) : 0;
      value = air + door + swift * (isLobby ? .09 : .045);
    }
    out[i] = clamp(value * fadeLoop(t, duration));
  }
}

export function renderFootstep(out: Float32Array, rate: number, soft: boolean, variant: number) {
  const rnd = noise(8129 + variant * 587);
  let body = 0;
  let grain = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    const n = rnd();
    body += (n - body) * Math.min(.85, 480 / rate);
    grain += (n - grain) * Math.min(.8, 2600 / rate);
    const heel = bump(t, .028 + variant * .002, soft ? .020 : .012);
    const toe = bump(t, .081 + variant * .005, .024);
    const thump = Math.sin(TAU * (soft ? 81 : 115) * t) * heel * (soft ? .24 : .29);
    out[i] = clamp(thump + body * (heel * .71 + toe * .35) + grain * (heel + toe) * (soft ? .11 : .38));
  }
}

const jazzChords = [[50, 57, 60, 65], [55, 58, 62, 65], [48, 55, 59, 64], [53, 57, 60, 64],
  [46, 53, 57, 62], [51, 55, 58, 62], [45, 52, 55, 60], [50, 57, 60, 64]];
const melody = [[69, 72, 74], [72, 70], [67, 69, 64], [65, 69], [65, 62, 57], [58, 62, 67], [64, 60], [57, 64, 62]];
export const JAZZ_SECONDS = 24;
export function renderNycJazz(out: Float32Array, rate: number) {
  const sample = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
  const add = (start: number, length: number, midi: number, volume: number, reed = false) => {
    const at = Math.round(start * rate);
    const end = Math.min(out.length, at + Math.round(length * rate));
    const f = sample(midi);
    for (let i = at; i < end; i++) {
      const t = (i - at) / rate;
      const phase = TAU * f * t + (reed ? .22 * Math.sin(TAU * 5.15 * t) : 0);
      const life = Math.min(1, t / (reed ? .075 : .012), (length - t) / .15);
      const tone = reed
        ? Math.sin(phase) + .37 * Math.sin(phase * 2) + .16 * Math.sin(phase * 3) + .07 * Math.sin(phase * 5)
        : (Math.sin(phase) + .30 * Math.exp(-4 * t) * Math.sin(phase * 2.012) + .11 * Math.exp(-5 * t) * Math.sin(phase * 3.029)) * Math.exp(-1.8 * t);
      out[i] += volume * tone * Math.max(0, life);
    }
  };
  jazzChords.forEach((chord, bar) => {
    const base = bar * 3;
    add(base, 1.36, chord[0] - 12, .105);
    add(base + 1.48, 1.22, chord[0] - 5, .052);
    chord.slice(1).forEach((note, i) => {
      add(base + .28 + i * .034, 1.01, note, .070);
      add(base + 1.83 + i * .019, .66, note, .041);
    });
    melody[bar].forEach((note, i) => add(base + [.49, 1.28, 2.05][i], [ .60, .69, .78][i], note, .070, true));
  });
  for (let i = 0; i < out.length; i++) out[i] = clamp(out[i] * fadeLoop(i / rate, out.length / rate));
}
