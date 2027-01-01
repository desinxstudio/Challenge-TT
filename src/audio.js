// Engine: loops cut from the supplied Lexus LFA recording (vendor/lfa_*.wav), each pitch-flattened so it
// can be replayed at any revs. Other sounds are synthesised.
const LOOPS = { idle: 87.1, coast: 449.4, low: 516.7, mid: 567.7 }; // firing frequency inside each loop, Hz
// The LFA's scream sits between about 450 and 750 Hz in the recording, so the game stays up there
// for most of the rev range and only drops away near idle.
const IDLE_HZ = 92, SCREAM_HZ = 430, TOP_HZ = 790, IDLE_REVS = .124, SCREAM_REVS = .35;
const pitchFor = r => r < SCREAM_REVS ? IDLE_HZ + Math.max(0, r - IDLE_REVS) / (SCREAM_REVS - IDLE_REVS) * (SCREAM_HZ - IDLE_HZ)
  : SCREAM_HZ + (r - SCREAM_REVS) / (1 - SCREAM_REVS) * (TOP_HZ - SCREAM_HZ);
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function createAudio() {
  const ac = new AudioContext(), master = ac.createGain(); master.gain.value = .5; master.connect(ac.destination);
  const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  noise.getChannelData(0).forEach((_, i, a) => a[i] = Math.random() * 2 - 1);
  const chain = (source, type, freq, q = 1) => {
    const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
    source.connect(f).connect(g).connect(master); source.start(); return { f, g, source };
  };
  const osc = (type) => { const o = ac.createOscillator(); o.type = type; return o; };
  const loop = () => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; return s; };
  const wind = chain(loop(), 'lowpass', 500), road = chain(loop(), 'lowpass', 140), squeal = chain(loop(), 'bandpass', 2400, 14), rain = chain(loop(), 'highpass', 3000);
  const set = (p, v) => p.setTargetAtTime(v, ac.currentTime, .03);
  const hit = (freq, level, time, type = 'sine') => {
    const o = osc(type), g = ac.createGain(); o.frequency.value = freq; g.gain.setValueAtTime(level, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + time);
    o.connect(g).connect(master); o.start(); o.stop(ac.currentTime + time);
  };
  const thud = (level, freq) => { const s = loop(), f = ac.createBiquadFilter(), g = ac.createGain(); f.frequency.value = freq; g.gain.setValueAtTime(level, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .4); s.connect(f).connect(g).connect(master); s.start(); s.stop(ac.currentTime + .4); };
  // no filter or compressor on the engine: the recording's own tone is what should be heard
  const bus = ac.createGain(); bus.gain.value = 0; bus.connect(master);
  const load = name => fetch(`./vendor/lfa_${name}.wav`).then(r => r.arrayBuffer()).then(d => ac.decodeAudioData(d));
  const engine = {};
  for (const [name, hz] of Object.entries(LOOPS)) {
    const src = ac.createBufferSource(), g = ac.createGain(); src.loop = true; g.gain.value = 0; src.connect(g).connect(bus);
    load(name).then(buf => { src.buffer = buf; src.start(); });
    engine[name] = { src, g, hz };
  }
  const startUp = load('start');
  let smooth = IDLE_REVS;
  return {
    resume: () => ac.resume(),
    mute: () => set(master.gain, master.gain.value > .1 ? 0 : .5),
    silence() { set(bus.gain, 0); for (const c of [wind, road, squeal, rain]) set(c.g.gain, 0); },
    /** The start-up flare from the recording, once per session. */
    start() { startUp.then(buf => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; g.gain.value = .6; s.connect(g).connect(master); s.start(); }); },
    beep: (go) => hit(go ? 1200 : 700, .35, go ? .6 : .15, 'square'),
    event(name) { if (name === 'shift') thud(.25, 1800); if (name === 'land') { thud(.9, 260); hit(60, .6, .3); } if (name === 'scrape') thud(.5, 3000); if (name === 'crash') { thud(1.4, 1200); hit(48, .9, .7); } },
    update(b, { water = 0 } = {}) {
      const revs = Math.min(1, b.rpm / b.c.redline), thr = b.thr;
      smooth += (revs - smooth) * .25; // no zipper jumps on gear changes
      const hz = pitchFor(smooth);
      const running = smoothstep(115, 230, hz), mid = smoothstep(500, 580, hz), on = smoothstep(.05, .45, thr);
      const level = { idle: 1 - running, low: running * (1 - mid) * (.35 + .65 * on), mid: running * mid * on,
        coast: running * mid * (1 - on) };
      for (const [name, k] of Object.entries(engine)) {
        set(k.g.gain, Math.sqrt(level[name])); // equal-power crossfade
        set(k.src.playbackRate, Math.min(2.4, Math.max(.4, hz / k.hz)));
      }
      set(bus.gain, (.9 + thr * .6 + smooth * .3) * (b.cut > 0 ? .35 : 1));
      const v = b.v / 85; set(wind.f.frequency, 250 + v * 1600); set(wind.g.gain, v * v * .05); // kept low so it does not mask the high notes
      set(road.g.gain, b.air > 0 ? 0 : Math.min(.07, v * .07) * (Math.abs(b.d) > 4 ? 2 : 1));
      set(squeal.g.gain, Math.min(.35, b.slip * .9 + (b.absActive ? .05 : 0) + (b.lock > 0 ? .2 : 0)));
      set(rain.g.gain, water * .09);
    },
  };
}
