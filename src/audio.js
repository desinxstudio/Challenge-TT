// Engine is a recorded loop (vendor/engine_loop.wav); other sounds are synthesised.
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
  const fire = chain(osc('sawtooth'), 'lowpass', 900), sub = chain(osc('square'), 'lowpass', 400), rasp = chain(loop(), 'bandpass', 900, 2);
  const wind = chain(loop(), 'lowpass', 500), road = chain(loop(), 'lowpass', 140), squeal = chain(loop(), 'bandpass', 2400, 14), crowd = chain(loop(), 'bandpass', 700, .8), rain = chain(loop(), 'highpass', 3000);
  const set = (p, v) => p.setTargetAtTime(v, ac.currentTime, .03);
  const hit = (freq, level, time, type = 'sine') => {
    const o = osc(type), g = ac.createGain(); o.frequency.value = freq; g.gain.setValueAtTime(level, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + time);
    o.connect(g).connect(master); o.start(); o.stop(ac.currentTime + time);
  };
  const thud = (level, freq) => { const s = loop(), f = ac.createBiquadFilter(), g = ac.createGain(); f.frequency.value = freq; g.gain.setValueAtTime(level, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .4); s.connect(f).connect(g).connect(master); s.start(); s.stop(ac.currentTime + .4); };
  // recorded engine: one steady loop, pitched by revs and shaped by throttle
  const eng = ac.createBufferSource(), tone = ac.createBiquadFilter(), vol = ac.createGain(); vol.gain.value = 0; eng.loop = true; tone.type = 'lowpass';
  eng.connect(tone).connect(vol).connect(master);
  fetch('./vendor/engine_loop.wav').then(r => r.arrayBuffer()).then(d => ac.decodeAudioData(d)).then(buf => { eng.buffer = buf; eng.start(); });
  return {
    resume: () => ac.resume(),
    mute: () => set(master.gain, master.gain.value > .1 ? 0 : .5),
    silence() { set(vol.gain, 0); for (const c of [fire, sub, rasp, wind, road, squeal, crowd, rain]) set(c.g.gain, 0); },
    beep: (go) => hit(go ? 1200 : 700, .35, go ? .6 : .15, 'square'),
    event(name) { if (name === 'shift') thud(.25, 1800); if (name === 'land') { thud(.9, 260); hit(60, .6, .3); } if (name === 'scrape') thud(.5, 3000); if (name === 'crash') { thud(1.4, 1200); hit(48, .9, .7); } },
    update(b, { crowdLevel = 0, water = 0 } = {}) {
      const revs = b.rpm / b.c.redline, load = b.thr;
      set(eng.playbackRate, .45 + revs * 1.35); set(tone.frequency, 1500 + revs * 5000 + load * 7000);
      set(vol.gain, (.45 + load * .5 + revs * .2) * (b.cut > 0 ? .35 : 1));
      const v = b.v / 85; set(wind.f.frequency, 250 + v * 1600); set(wind.g.gain, v * v * .55);
      set(road.g.gain, b.air > 0 ? 0 : Math.min(.5, v * .5) * (Math.abs(b.d) > 4 ? 2 : 1));
      set(squeal.g.gain, Math.min(.35, b.slip * .9 + (b.absActive ? .05 : 0) + (b.lock > 0 ? .2 : 0)));
      set(crowd.g.gain, crowdLevel * .25 * Math.max(.15, 1 - v)); set(rain.g.gain, water * .09);
    },
  };
}
