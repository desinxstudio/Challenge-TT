// Engine: loops cut from the supplied Lexus LFA recordings (vendor/lfa_*.wav), each pitch-flattened so it
// can be replayed at any revs. The on-throttle pull and gear change come from the acceleration recording. Other sounds are synthesised.
const LOOPS = { idle: 87.1, coast: 449.4, low: 486.7, mid: 510.9, high: 610.3 }; // firing frequency inside each loop, Hz
// Pitch follows the acceleration recording: first gear climbs from about 390 Hz to 690 Hz, and every
// later gear drops to about 455 Hz at the change and climbs back to 690 Hz, whatever the bike's own ratios are.
const IDLE_HZ = 92, FIRST_HZ = 390, DROP_HZ = 455, TOP_HZ = 690, IDLE_REVS = .124, TOP_REVS = .96;
function pitchFor(b, revs) {
  const g = b.gear, from = g > 1 ? TOP_REVS * b.c.ratios[g - 1] / b.c.ratios[g - 2] : .35, low = g > 1 ? DROP_HZ : FIRST_HZ;
  return revs < from ? IDLE_HZ + Math.max(0, revs - IDLE_REVS) / (from - IDLE_REVS) * (low - IDLE_HZ)
    : low + (revs - from) / (TOP_REVS - from) * (TOP_HZ - low);
}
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
  const startUp = load('start'), intake = chain(loop(), 'bandpass', 300, 1.6);
  let smooth = IDLE_REVS, hz = IDLE_HZ, thr = 0;
  return {
    resume: () => ac.resume(),
    mute: () => set(master.gain, master.gain.value > .1 ? 0 : .5),
    silence() { set(bus.gain, 0); for (const c of [intake, wind, road, squeal, rain]) set(c.g.gain, 0); },
    /** The start-up flare from the recording, once per session. */
    start() { startUp.then(buf => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; g.gain.value = .6; s.connect(g).connect(master); s.start(); }); },
    beep: (go) => hit(go ? 1200 : 700, .35, go ? .6 : .15, 'square'),
    // no sample on gear changes: a quickshifter is just a very short ignition cut, with no backfire
    event(name) { if (name === 'land') { thud(.9, 260); hit(60, .6, .3); } if (name === 'scrape') thud(.5, 3000); if (name === 'crash') { thud(1.4, 1200); hit(48, .9, .7); } },
    update(b, { water = 0 } = {}) {
      const revs = Math.min(1, b.rpm / b.c.redline); thr = b.thr;
      smooth += (revs - smooth) * .25; // no zipper jumps on gear changes
      hz += (pitchFor(b, revs) * (1 + (b.blip || 0) * 1.3) - hz) * .25; // throttle blip on each downshift
      const running = smoothstep(115, 230, hz), mid = smoothstep(500, 540, hz), high = smoothstep(580, 620, hz), on = smoothstep(.05, .45, thr);
      const level = { idle: 1 - running, low: running * (1 - mid) * (.35 + .65 * on), mid: running * mid * (1 - high) * on,
        high: running * high * on,
        coast: running * mid * (1 - on) };
      for (const [name, k] of Object.entries(engine)) {
        set(k.g.gain, Math.sqrt(level[name])); // equal-power crossfade
        set(k.src.playbackRate, Math.min(2.4, Math.max(.4, hz / k.hz)));
      }
      set(bus.gain, (.9 + thr * .6 + smooth * .3) * (b.cut > 0 ? .55 : 1) * (revs > .985 && performance.now() % 70 < 30 ? .45 : 1));
      set(intake.f.frequency, 120 + hz * .6); set(intake.g.gain, on * revs * .09); // airbox roar under load
      const v = b.v / 85; set(wind.f.frequency, 250 + v * 1600); set(wind.g.gain, v * v * .05); // kept low so it does not mask the high notes
      set(road.g.gain, b.air > 0 ? 0 : Math.min(.07, v * .07) * (Math.abs(b.d) > 4 ? 2 : 1));
      set(squeal.g.gain, Math.min(.35, b.slip * .9 + (b.absActive ? .05 : 0) + (b.lock > 0 ? .2 : 0)));
      set(rain.g.gain, water * .09);
    },
  };
}
