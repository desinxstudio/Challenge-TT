import * as THREE from 'three';
import { HDRLoader } from '../vendor/HDRLoader.js';
import { createPov, EYE } from './pov.js';
import { skyDome } from './gfx.js';
import { buildTrack, clamp, wrapAngle } from './track.js';
import { createBike, stepBike } from './physics.js';
import { DIM } from './vehicleDimensions.js';
import { physicsDebug } from './physicsDebug.js';
import { CLASSES, EVENTS, TYRES, WEATHER } from './bikes.js';
import { Field, speedProfile, timingStations, PIT } from './race.js';
import { createWorld } from './world.js';
import { loadGarage } from './bike.js';
import { createFx } from './fx.js';
import { createAudio } from './audio.js';
import { createHud, fmt } from './hud.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('ctt.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('ctt.' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } } };
const CAREER = ['sportbike', 'supersport', 'superstock', 'superbike', 'senior'];
const CAMERAS = ['chase', 'close chase', 'POV', 'wide chase', 'front', 'side'];

// ---------------------------------------------------------------- renderer
const R = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
R.setPixelRatio(Math.min(devicePixelRatio, 1.5)); R.setSize(innerWidth, innerHeight);
R.shadowMap.enabled = true; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .72; document.body.prepend(R.domElement);
R.shadowMap.type = THREE.PCFSoftShadowMap;
const SHADOW = Math.min(4096, R.capabilities.maxTextureSize);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, .15, 40000);
addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); R.setSize(innerWidth, innerHeight); });
const draw = createFx(R);
const sunDir = V(-.62, .56, .42).normalize(), sky = skyDome(sunDir); scene.add(sky);
scene.fog = new THREE.Fog(0xb9c4cc, 150, 3200);
const hemi = new THREE.HemisphereLight(0xb4d2ff, 0x5c5a38, .85); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2b4, 4.2); sun.castShadow = true; sun.shadow.mapSize.set(SHADOW, SHADOW);
Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, far: 400 }); sun.shadow.bias = -.00025; sun.shadow.normalBias = .02; scene.add(sun, sun.target);
new HDRLoader().load('./vendor/env.hdr', t => { t.mapping = THREE.EquirectangularReflectionMapping; scene.environment = t; scene.environmentIntensity = .7; });

// live reflections: one cube face per frame of the surroundings, then handed to the bike's paint
const cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }), probe = new THREE.CubeCamera(.5, 4000, cube);
let face = 0, probed = false;
function reflections(visual) {
  if ($('reflect').value !== '1') { visual.reflect(null); probed = false; return; }
  probe.position.copy(visual.group.position); probe.position.y += 1;
  if (probe.coordinateSystem !== R.coordinateSystem) { probe.coordinateSystem = R.coordinateSystem; probe.updateCoordinateSystem(); }
  probe.updateMatrixWorld(true);
  const shown = [visual.group.visible, blob.visible, guide.visible]; visual.group.visible = blob.visible = guide.visible = false;
  R.setRenderTarget(cube, face); R.render(scene, probe.children[face]); R.setRenderTarget(null);
  [visual.group.visible, blob.visible, guide.visible] = shown;
  if (++face === 6) { face = 0; probed = true; cube.texture.needsPMREMUpdate = true; }
  if (probed) visual.reflect(cube.texture);
}

// tight ambient-occlusion patch under each tyre: fades as that wheel leaves the road
const tyreTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const h = c.getContext('2d'), g = h.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#000f'); g.addColorStop(.35, '#000c'); g.addColorStop(.7, '#0005'); g.addColorStop(1, '#0000'); h.fillStyle = g; h.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const tyreGeo = new THREE.PlaneGeometry(.34, .62).rotateX(-Math.PI / 2);
function contact(visual, x, y, z, heading, slope, lean, pitch, lift) {
  visual.ao ||= [1, -1].map(end => { const m = new THREE.Mesh(tyreGeo, new THREE.MeshBasicMaterial({ map: tyreTex, transparent: true, depthWrite: false })); m.userData.end = end; m.renderOrder = 1; scene.add(m); return m; });
  for (const m of visual.ao) {
    const end = m.userData.end, reach = end * DIM.wheelbase / 2, gap = lift + Math.max(0, end * Math.sin(pitch) * DIM.wheelbase);
    m.position.set(x + Math.sin(heading) * reach, y + slope * reach + .018, z - Math.cos(heading) * reach);
    m.rotation.set(Math.atan(slope), -heading, 0, 'YXZ'); m.scale.x = 1 + Math.min(.5, Math.abs(lean) * .4);
    m.material.opacity = .85 * clamp(1 - gap * 4, 0, 1); m.visible = visual.group.visible && m.material.opacity > .02;
  }
}

// soft contact shadow that grounds the bike in any light
const blob = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const h = c.getContext('2d'), g = h.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, '#0008'); g.addColorStop(.55, '#0004'); g.addColorStop(1, '#0000'); h.fillStyle = g; h.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.visible = false; scene.add(m); return m;
})();
const DROPS = 2200, rain = (() => {
  const a = new Float32Array(DROPS * 6), g = new THREE.BufferGeometry();
  for (let i = 0; i < DROPS; i++) { const x = Math.random() * 50 - 25, y = Math.random() * 18, z = Math.random() * 50 - 25; a.set([x, y, z, x, y + .45, z], i * 6); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xcadcee, transparent: true, opacity: .35 })); m.frustumCulled = false; scene.add(m); return m;
})();
const guide = new THREE.InstancedMesh(new THREE.ShapeGeometry(new THREE.Shape([[-.8, -.35], [0, .35], [.8, -.35], [.8, .05], [0, .75], [-.8, .05]].map(p => new THREE.Vector2(...p)))).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .75, depthWrite: false }), 50);
guide.frustumCulled = false; scene.add(guide);

// ---------------------------------------------------------------- course and menu
const data = await (await fetch('./data/course.json')).json();
const track = buildTrack(data), world = createWorld(scene, track, data.origin), hud = createHud(track), pov = createPov(R, scene, cam), stations = timingStations(track);
const garage = await loadGarage();
const bikes = [await garage.makeBike()];
const ghost = { group: new THREE.Group(), wheels: [], pose() {} };
const rivals = [];
for (let i = 0; i < 9; i++) rivals.push(await garage.makeBike());
rivals.forEach((r, i) => r.livery(new THREE.Color().setHSL(i * .17, .5, .65), new THREE.Color().setHSL(i * .17 + .08, .8, .45)));
const COLOURS = ['paint', 'trim', 'suit', 'helmet'];
const paintJob = () => bikes[0].livery(...COLOURS.map(id => $(id).value));
COLOURS.forEach(id => { $(id).value = store.get('colour.' + id, $(id).value); $(id).oninput = () => { store.set('colour.' + id, $(id).value); paintJob(); }; });
paintJob();
for (const b of [...bikes, ghost, ...rivals]) { b.group.visible = false; scene.add(b.group); }

const option = (id, value, label) => $(id).add(new Option(label, value));
Object.entries(EVENTS).forEach(([k, e]) => option('event', k, e.name)); $('event').value = 'superbike';
Object.entries(WEATHER).forEach(([k, e]) => option('weather', k, e.name));
Object.entries(TYRES).forEach(([k, e]) => option('tyre', k, e.name)); $('tyre').value = 'medium';
track.marks.forEach(m => option('start', m.s, `${m.name} (mile ${(m.s / 1609.34).toFixed(1)})`));
const career = () => store.get('career', 0);
function specs() {
  const ev = 'superbike', c = CLASSES[EVENTS[ev].bike];
  const top = c.redline / 60 * 2 * Math.PI * .31 / (c.ratios[5] * c.final);
  const power = Math.max(...c.curve.map(([f, t]) => f * c.redline * t * c.peakTorque * Math.PI / 30)) / 1000;
  $('specs').textContent = `${c.name}\n${c.mass} kg wet · about ${Math.round(power)} kW · redline ${c.redline} rpm\ngeared for about ${Math.round(top * 3.6)} km/h · fuel ${c.tank} L · race ${EVENTS[ev].laps || c.raceLaps} laps` +
    ($('mode').value === 'career' ? `\nCareer: round ${Math.min(career() + 1, CAREER.length)} of ${CAREER.length}, ${EVENTS[ev].name}. Finish in the top 3 to move up.` : '') +
    (store.get('best.' + ev) ? `\nYour best lap-one time: ${fmt(store.get('best.' + ev).time)}` : '');
  const grid = store.get('grid.' + ev); if (grid && ['race', 'career'].includes($('mode').value)) $('number').value = grid;
}
['mode', 'event'].forEach(id => $(id).onchange = () => { if ($('mode').value === 'qualifying') $('laps').value = '1'; $('event').disabled = $('mode').value === 'career'; specs(); });
specs();
CAMERAS.forEach((n, i) => option('view', i, n));
$('view').onchange = () => camera = +$('view').value;
$('hud').onchange = () => hudMode = +$('hud').value;
$('guide').onchange = () => showGuide = $('guide').value === '1' && (!S || S.practice);
$('sound').onchange = () => audio?.mute();

// ---------------------------------------------------------------- session state
const keys = {}; let audio, S = null, replay = null, camera = 0, hudMode = 0, showGuide = true, paused = true, pad = {};
const params = () => ({ suspension: $('suspension').value, gearing: $('gearing').value, tyre: $('tyre').value, tc: +$('tc').value, abs: $('abs').value === '1', brakeForce: +$('brakeForce').value, brakeBias: +$('brakeBias').value, real: $('crashes').value === '1' });
const flash = (text, colour = '#fff', time = 2) => { if (S) S.flash = { text, colour, time }; };

function weatherLook(name, altitude, mist = 0) {
  const w = WEATHER[name], wet = w.water, high = clamp((altitude - 180) / 180, 0, 1);
  const far = (w.mountainFog ? w.fog + (w.mountainFog - w.fog) * high : w.fog) * (1 - .72 * mist);
  scene.fog.near = Math.min(120, far * .15); scene.fog.far = far;
  const murk = name === 'clear' ? 0 : name === 'overcast' ? .6 : 1;
  sun.intensity = 4.2 - murk * 3.2; hemi.intensity = .85 + murk * .5; scene.environmentIntensity = .7 - murk * .2; R.toneMappingExposure = .72 - murk * .12;
  scene.fog.color.setHex(murk ? (wet > .8 ? 0x77838c : 0xa3adb4) : 0xb4c8e0);
  sky.material.uniforms.murk.value = murk; sky.material.uniforms.haze.value.copy(scene.fog.color);
  world.roadMat.roughness = .86 - wet * .62; world.roadMat.metalness = wet * .35; world.roadMat.color.setScalar(1 - wet * .3);
  if (S?.visual) S.visual.fill.value = 1 - murk * .45;
  rain.visible = wet >= .5; rain.material.opacity = .2 + wet * .25;
}

function startSession() {
  const mode = $('mode').value, event = 'superbike';
  const cls = EVENTS[event].bike, c = CLASSES[cls], weather = $('weather').value;
  const laps = mode === 'practice' ? 1 : +$('laps').value;
  const practice = mode === 'practice', from = 0;
  const number = practice || mode === 'trial' ? 1 : 4;
  const bike = createBike(track, cls, params(), from, -1);
  const field = new Field(track, { cls, weather, water: WEATHER[weather].water, count: mode === 'race' ? 9 : 20, playerNumber: number, laps: practice ? 99 : laps, solo: practice || mode === 'trial', pace: +$('pace').value, seed: 1 + (Date.now() % 100000) });
  const visual = bikes[c.model]; bikes.forEach(b => b.group.visible = false); visual.group.visible = true; paintJob();
  ghost.group.visible = false; rivals.forEach(r => r.group.visible = false);
  S = { mode, event, cls, weather, laps: practice ? 0 : laps, bike, field, visual, practice, clock: -5, lapStart: 0, lap: 1, prog: practice ? from : 0, startProg: practice ? from : 0, lastS: bike.s,
    profile: speedProfile(track, cls, weather, WEATHER[weather].water, .66, .68, bike.setup.tyre), best: store.get('best.' + event), rec: [], recT: 0, flash: null, split: null, board: [], done: false, crashT: 0, pit: 0, beeps: 9, hang: 0, tuck: .3, wheel: 0, finishing: 0, camT: 0 };
  if (practice) S.clock = -3;
  showGuide = $('guide').value === '1';
  replay = null; paused = false; $('menu').style.display = 'none'; $('result').textContent = ''; $('resume').hidden = false; $('replay').hidden = true;
  const first = !audio; audio ||= createAudio(); audio.resume(); if (first) { audio.start(); if ($('sound').value === '0') audio.mute(); }
  weatherLook(weather, bike.y);
  world.update(bike.s, bike.x, bike.z, 99);
}
function menu(open = true) { paused = open; $('menu').style.display = open ? '' : 'none'; if (open) { audio?.silence(); hud.hide(); specs(); $('replay').hidden = !(S && S.rec.length > 20); $('resume').hidden = !S || S.done; } }
function finish(title, lines) {
  S.done = true; menu(true); $('result').textContent = [title, ...lines].join('\n'); $('menu').scrollTop = 0; $('resume').hidden = true;
}
function result() {
  if (S.mode !== 'race') { const sp = S.field.player.splits, n = stations.length, times = Array.from({ length: S.laps }, (_, i) => sp[(i + 1) * n - 1] - (i ? sp[i * n - 1] : 0));
    const best = Math.min(...times), old = store.get('bestLap', 0); if (!old || best < old) store.set('bestLap', best);
    return finish('BEST LAP ' + fmt(best), [...times.map((t, i) => `Lap ${i + 1}   ${fmt(t)}${t === best ? '   ★' : ''}`), !old || best < old ? 'New record.' : 'Record: ' + fmt(old)]); }
  const total = S.field.player.splits.at(-1), lines = [`${EVENTS[S.event].name} · ${S.laps} lap${S.laps > 1 ? 's' : ''} · ${fmt(total)} · average ${(S.laps * track.length / total * 3.6).toFixed(1)} km/h`];
  // let the rest of the field finish
  for (let n = 0; n < 200000 && S.field.riders.some(r => !r.done); n++) S.field.step(.2, null);
  const order = [S.field.player, ...S.field.riders].map(r => ({ r, t: r.me ? total : r.total })).sort((a, b) => a.t - b.t);
  const place = order.findIndex(o => o.r.me) + 1;
  if (S.mode !== 'trial') {
    lines.push(`Position ${place} of ${order.length}`, ...order.slice(0, 5).map((o, i) => `${i + 1}.  #${o.r.number} ${o.r.name}  ${fmt(o.t)}`));
    if (S.mode === 'qualifying') { store.set('grid.' + S.event, place); lines.push(`You will start the race as number ${place}.`); }
    if (S.mode === 'career') {
      if (place <= 3 && career() < CAREER.length - 1) { store.set('career', career() + 1); lines.push('Podium. Next class unlocked.'); }
      else lines.push(place <= 3 ? 'Senior TT podium. Career complete.' : 'Finish in the top 3 to move up.');
    }
  }
  const lapOne = S.field.player.splits[stations.length - 1];
  if (!S.best || lapOne < S.best.time) { store.set('best.' + S.event, { time: lapOne, splits: S.field.player.splits.slice(0, stations.length), rec: S.rec.filter((_, i) => i % 4 === 0 && i * .05 <= lapOne + .3).map(f => [+f.t.toFixed(1), +f.s.toFixed(1), +f.d.toFixed(1)]) }); lines.push('New personal best lap.'); }
  finish('FINISHED', lines);
}

// ---------------------------------------------------------------- input
function input() {
  const g = [...(navigator.getGamepads?.() || [])].find(Boolean), b = i => g?.buttons[i]?.value || 0;
  const pressed = i => b(i) > .5 && !(pad[i] > .5);
  if (g) {
    if (pressed(3)) act('KeyC'); if (pressed(9)) act('Escape'); if (pressed(5)) act('KeyX'); if (pressed(4)) act('KeyZ');
    pad = g.buttons.map(q => q.value);
  }
  const x = g && Math.abs(g.axes[0]) > .12 ? g.axes[0] : 0;
  const shift = keys.shift || 0; keys.shift = 0;
  return { throttle: Math.max(keys.ArrowUp ? 1 : 0, b(7)), brake: Math.max(keys.ArrowDown ? 1 : 0, b(6)), rear: Math.max(keys.Space ? 1 : 0, b(1)),
    steer: x || (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), tuck: !!(keys.ShiftLeft || keys.ShiftRight || b(0)), assist: $('assist').value === '1', manual: $('manual').value === '1', shift };
}
function act(code) {
  if (code === 'Escape') { if (replay) { replay = null; menu(true); } else if (S && !S.done) menu(!paused); return; }
  if (!S || paused && code !== 'KeyV') return;
  if (code === 'KeyC') { camera = (camera + 1) % CAMERAS.length; $('view').value = camera; flash('Camera: ' + CAMERAS[camera], '#fff', 1); }
  if (code === 'KeyH') $('hud').value = hudMode = (hudMode + 1) % 3;
  if (code === 'KeyG') { if (S.practice) { showGuide = !showGuide; $('guide').value = showGuide ? '1' : '0'; } else flash('Guide is for practice only', '#fff', 1); }
  if (code === 'KeyX') keys.shift = 1;
  if (code === 'KeyZ') keys.shift = -1;
  if (code === 'KeyM') $('sound').value = $('sound').value === '1' ? (audio?.mute(), '0') : (audio?.mute(), '1');
  if (code === 'KeyR' && S.practice) recover(-60);
  if (code === 'KeyV') { if (replay) { replay = null; menu(S.done); } else if (S.rec.length > 20) { replay = { t: Math.max(0, S.rec.length * .05 - 120) }; paused = false; $('menu').style.display = 'none'; } }
}
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (S && !paused && (e.code.startsWith('Arrow') || e.code === 'Space')) e.preventDefault(); keys[e.code] = 1; if (!e.repeat) act(e.code); });
addEventListener('keyup', e => keys[e.code] = 0);
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
document.querySelectorAll('.t').forEach(b => { b.onpointerdown = e => { b.setPointerCapture(e.pointerId); keys[b.dataset.k] = 1; if (b.dataset.k === 'Escape') act('Escape'); }; b.onpointerup = b.onpointercancel = () => keys[b.dataset.k] = 0; });
$('go').disabled = false; $('go').textContent = 'Go to the start line';
$('go').onclick = () => { $('go').blur(); startSession(); };
$('resume').onclick = () => { $('resume').blur(); menu(false); };
$('replay').onclick = () => { $('replay').blur(); paused = false; act('KeyV'); };

// ---------------------------------------------------------------- simulation
function recover(offset) {
  const b = S.bike, p = track.pos(b.s + offset, track.lerpAt(track.line, b.s + offset));
  S.prog += offset; S.lastS = ((b.s + offset) % track.length + track.length) % track.length;
  Object.assign(b, { crash: null, x: p.x, z: p.z, y: p.y, h: p.h, s: S.lastS, i: Math.round(S.lastS / track.ds) % track.N, d: 0, v: 0, vy: 0, phi: 0, phid: 0, slip: 0, lock: 0, over: 0, pitch: 0, pitchV: 0, air: 0, gear: 1, damage: 0, strain: 0, clutch: 0 });
  S.crashT = 0; S.spin = 0;
}
function simulate(dt, inp) {
  const b = S.bike, f = S.field;
  const before = S.clock; S.clock += dt;
  if (!S.practice) f.step(dt, f.player);
  if (before < 0) {
    const n = Math.ceil(-S.clock);
    if (n < S.beeps && n >= 0 && n <= 3) { S.beeps = n; audio.beep(n === 0); }
    if (S.clock < 0) { flash(n > 3 ? `Number ${f.player.number} to the line` : String(n), '#ffd23f', .2); b.thr = inp.throttle; b.thr = inp.throttle; b.rpm += clamp(1800 + inp.throttle * 7200 - b.rpm, -6000 * dt, 9000 * dt); b.clutch = b.rpm; return; }
    flash('GO', '#59e08a', 1);
  }
  if (S.pit > 0) { S.pit -= dt; b.v = 0; flash(`Pit stop: refuelling ${Math.ceil(S.pit)} s`, '#ffd23f', .2); return; }
  if (b.crash) { // bike tumbles, bounces off walls and scrubs speed; no injury is depicted
    S.crashT += dt; const c = b.crash, v = c.v = Math.max(0, c.v - (c.type === 'lowside' ? 9 : 14) * dt);
    b.x += Math.sin(b.h) * v * dt; b.z -= Math.cos(b.h) * v * dt; b.v = v; S.spin = (S.spin || 0) + v * dt * .2;
    const at = track.locate(b.x, b.z, b.i), edge = track.W[at.i] / 2 + track.V[at.i] - .35;
    b.i = at.i; b.s = at.s; b.d = at.d; b.y = track.lerpAt(track.Y, at.s);
    if (Math.abs(at.d) > edge) {
      const side = Math.sign(at.d), p = track.pos(at.s, side * (edge - .1));
      b.x = p.x; b.z = p.z; b.h = 2 * track.headingAt(at.s) - b.h; c.v *= .6; if (v > 4) audio.event('scrape');
    }
    let moved = b.s - S.lastS; if (moved < -track.length / 2) moved += track.length; if (moved > track.length / 2) moved -= track.length;
    S.lastS = b.s; S.prog += moved;
    if (S.crashT > 4.5) {
      if (S.practice || S.mode === 'trial') recover(-100);
      else finish('RETIRED', [`Crashed at ${track.whereAt(b.s)}, lap ${S.lap}.`]);
    }
    return;
  }
  stepBike(track, b, inp, S.weather, dt); physicsDebug(b);
  if (b.event) { audio.event(b.event); }
  inp.shift = 0;
  let step = b.s - S.lastS; if (step < -track.length / 2) step += track.length; if (step > track.length / 2) step -= track.length;
  S.lastS = b.s; const from = S.prog; S.prog += step;
  // other riders on the road
  if (!S.practice) for (const r of f.riders) {
    if (r.done || f.clock < r.start || r.pit > 0) continue;
    let gap = (r.s - S.prog) % track.length; if (gap > track.length / 2) gap -= track.length; if (gap < -track.length / 2) gap += track.length;
    if (Math.abs(gap) < 1.7 && Math.abs(r.d - b.d) < .7 && !b.crash) {
      if (Math.abs(b.v - r.v) > 16) { b.crash = { type: 'collision', why: `Collision with #${r.number} ${r.name}`, v: b.v }; audio.event('crash'); }
      else { b.v *= .985; const push = b.d > r.d ? .08 : -.08; b.x += Math.cos(b.h) * push; b.z += Math.sin(b.h) * push; r.d -= push; audio.event('scrape'); }
    }
  }
  const p = f.player; p.s = S.prog; p.d = b.d; p.v = b.v;
  // timing: splits, laps, finish
  if (S.practice) { S.lap = 1 + Math.floor((S.prog - S.startProg) / track.length); return; }
  f.clock = p.start + S.clock;
  const split = f.time(p, from, S.prog);
  if (split) {
    const rows = f.board(split.index), pos = rows.findIndex(r => r.r.me) + 1;
    const ref = S.mode === 'trial' && S.best?.splits[split.index] != null ? S.best.splits[split.index] : rows.find(r => !r.r.me && r.t != null)?.t;
    const delta = ref == null ? null : split.time - ref;
    S.split = { text: `${split.name} ${fmt(split.time)}${delta == null ? '' : `  ${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(2)}`}`, colour: delta > 0 ? '#ff7a6d' : '#59e08a' };
    flash(`${split.name}: ${S.mode === 'trial' ? fmt(split.time) : `P${pos}`}`, '#ffd23f', 2.5);
    if (split.name === 'Grandstand') {
      const lapTime = S.clock - S.lapStart; S.lapStart = S.clock; S.fastest = Math.min(S.fastest ?? 1e9, lapTime);
      if (split.lap + 1 >= S.laps) { S.finishing = 3; flash(`Chequered flag  ${fmt(split.time)}`, '#ffd23f', 3); }
      else {
        S.lap = split.lap + 2; flash(`Lap ${fmt(lapTime)}${lapTime === S.fastest ? '  fastest' : ''}`, '#ffd23f', 3);
        if (S.lap % 2 === 1) { S.pit = PIT; b.fuel = b.c.tank; b.v = 0; b.gear = 1; b.wear = 0; }
      }
    }
  }
}

// ---------------------------------------------------------------- drawing
const look = V(), D = new THREE.Object3D(), colour = new THREE.Color();
function place(visual, x, y, z, heading, lean, slope, pitch, wheel) {
  visual.group.position.set(x, y + Math.sin(pitch) * .71, z); visual.roll?.(wheel); if (visual === S?.visual) { blob.position.set(x, y + .025, z); blob.rotation.set(Math.atan(slope), -heading, 0, 'YXZ'); blob.visible = true; } visual.group.rotation.set(Math.atan(slope) + pitch, -heading, -lean);
  visual.wheels.forEach(w => w.rotation.x = -wheel);
}
function drawGuide() {
  const b = S.bike; let n = 0;
  if (showGuide && S.practice && !replay) for (; n < 50; n++) {
    const s = b.s + 10 + n * 8, i = Math.floor((s % track.length) / track.ds) % track.N, p = track.pos(s, track.line[i]);
    D.position.set(p.x, p.y + .03, p.z); D.rotation.set(Math.atan(track.slopeAt(s)), -p.h, 0, 'YXZ'); D.updateMatrix(); guide.setMatrixAt(n, D.matrix);
    const over = b.v - S.profile[i];
    guide.setColorAt(n, colour.setHex(over > 6 ? 0xff3b30 : over > 0 ? 0xff9a00 : 0xf2d94a));
  }
  guide.count = n; guide.instanceMatrix.needsUpdate = true; if (guide.instanceColor) guide.instanceColor.needsUpdate = true;
}
function cameraFor(b, visual, dt) {
  const view = b.crash && S.crashT > .6 ? 0 : camera; // throw the rider out of the cockpit to watch the crash
  const slope = track.slopeAt(b.s), rh = track.headingAt(b.s), h = b.h + wrapAngle(rh - b.h) * .25, f = V(Math.sin(h), slope, -Math.cos(h)), g = visual.group;
  const shake = b.crash ? (Math.random() - .5) * Math.max(0, .5 - S.crashT * .12) : (Math.sin(performance.now() * .05) + Math.sin(performance.now() * .083)) * b.v * .00009 + b.susF * .25;
  g.updateMatrixWorld(true);
  if (view === 2) {
    cam.position.copy(g.localToWorld(V(EYE.x + S.hang * .11, EYE.y - (S.tuck - .55) * .07, EYE.z - (S.tuck - .55) * .04)));
    look.copy(cam.position).addScaledVector(f, 20); look.y -= 5.6 + (S.tuck - .55) * .8;
  } else {
    S.lag = (S.lag || 0) + (clamp((b.ax || 0) * .07, -.6, .7) - (S.lag || 0)) * Math.min(1, dt * 3);
    const [back0, up, side, ahead] = { 0: [3.1, 1.55, 0, 11], 1: [2.4, 1.25, 0, 11], 3: [7, 2.8, 0, 14], 4: [-4.2, 1.2, 0, 0], 5: [.2, 1.1, 3.6, 0] }[view], back = back0 + S.lag;
    // critically damped sideways spring: the bike moves across the frame first, then the camera follows
    const rx = Math.cos(h), rz = Math.sin(h), p = g.position, sp = S.spring ||= { x: p.x, z: p.z, off: 0, vel: 0 };
    const moved = (p.x - sp.x) * rx + (p.z - sp.z) * rz; sp.x = p.x; sp.z = p.z;
    if (Math.abs(moved) > 3 || b.crash) sp.off = sp.vel = 0; else sp.off -= moved;
    const W = 8; sp.vel += (-W * W * sp.off - 2 * W * sp.vel) * dt; sp.off = clamp(sp.off + sp.vel * dt, -.9, .9);
    cam.position.set(p.x, p.y, p.z).addScaledVector(f, -back); cam.position.y += up;
    cam.position.x += rx * (side + sp.off); cam.position.z += rz * (side + sp.off);
    const n = track.near(cam.position.x, cam.position.z, 30); if (n) cam.position.y = Math.max(cam.position.y, track.Y[n.i] + .9);
    look.copy(g.position).addScaledVector(f, ahead); look.x += rx * sp.off; look.z += rz * sp.off;
    // nose down on the brakes, back on the throttle
    S.dip = (S.dip || 0) + (clamp((b.ax || 0) * .005, -.05, .028) - (S.dip || 0)) * Math.min(1, dt * 4);
    look.y += .25 + Math.tan(S.dip) * (ahead + back);
  }
  if (b.crash) { // pull back and keep the fallen bike in the middle of the picture
    cam.position.copy(g.position).addScaledVector(f, -5.5); cam.position.y += 2.2; look.copy(g.position); look.y += .4;
  }
  cam.position.y += shake;
  S.roll = (S.roll || 0) + (b.phi - (S.roll || 0)) * Math.min(1, dt * 5);
  cam.up.set(0, 1, 0).applyAxisAngle(f.normalize(), b.crash ? Math.sin(S.crashT * 11) * .5 * Math.exp(-S.crashT * 2) : view === 2 ? b.phi * .65 : S.roll * .18); cam.lookAt(look);
  cam.fov = view === 2 ? 80 + b.v * .08 : 66 + b.v * .24; cam.near = view === 2 ? .05 : .15; cam.updateProjectionMatrix();
  visual.group.visible = true; visual.pov(view === 2);
  S.view = view;
  if (view === 2) pov.update(b, visual, S.weather); else pov.hide();
}
function atmosphere(x, y, z, dt) {
  const kind = track.type[S.bike.i] === 'glen' || track.type[S.bike.i] === 'mountain' ? 1 : 0;
  S.mist = (S.mist || 0) + (kind - (S.mist || 0)) * Math.min(1, dt * .4);
  weatherLook(S.weather, y, S.mist);
  sun.target.position.set(x + Math.sin(S.bike.h) * 32, y, z - Math.cos(S.bike.h) * 32); sun.position.copy(sun.target.position).addScaledVector(sunDir, 150);
  sky.position.set(x, 0, z); sky.material.uniforms.time.value += dt;
  if (rain.visible) {
    const a = rain.geometry.attributes.position.array;
    for (let i = 1; i < a.length; i += 6) { let q = a[i] - 22 * dt; if (q < 0) q += 18; a[i] = q; a[i + 3] = q + .45; }
    rain.geometry.attributes.position.needsUpdate = true; rain.position.set(cam.position.x, y - 3, cam.position.z);
  }
}
function drawRivals(dt) {
  const b = S.bike, near = [];
  if (!S.practice) for (const r of S.field.riders) {
    if (r.done || S.field.clock < r.start) continue;
    const p = track.pos(r.s % track.length, r.d), dist = Math.hypot(p.x - b.x, p.z - b.z);
    if (dist < 450) near.push({ r, p, dist });
  }
  near.sort((a, c) => a.dist - c.dist);
  rivals.forEach((v, k) => {
    const o = near[k]; v.group.visible = !!o; if (!o) { v.ao?.forEach(m => m.visible = false); return; }
    const s = o.r.s % track.length;
    place(v, o.p.x, o.p.y, o.p.z, o.p.h, o.r.lean, track.slopeAt(s), 0, o.r.s / .31);
    contact(v, o.p.x, o.p.y, o.p.z, o.p.h, track.slopeAt(s), o.r.lean, 0, 0); v.lod(o.dist); v.pose(clamp(o.r.lean * 1.3, -1, 1), .6); v.sync({}, dt); v.roll(o.r.s / .31 % 6.2832);
  });
  const rec = S.mode === 'trial' && S.best?.rec, t = S.clock;
  let g = null;
  if (rec && t > 0) { const i = rec.findIndex(q => q[0] >= t); if (i > 0) g = rec[i]; }
  ghost.group.visible = !!g && Math.abs(g[1] - (b.s)) > 3;
  if (ghost.group.visible) { const p = track.pos(g[1], g[2]); place(ghost, p.x, p.y, p.z, p.h, 0, track.slopeAt(g[1]), 0, g[1] / .31); }
}
function drawHud() {
  const b = S.bike, f = S.field, next = track.nextMark(b.s), distance = Math.round(((next.s - b.s) + track.length) % track.length / 10) * 10;
  let speed = 999; for (let s = next.s - 80; s < next.s + 80; s += 4) speed = Math.min(speed, S.profile[Math.floor(((s + track.length) % track.length) / track.ds) % track.N]);
  let board = [];
  if (!S.practice && S.mode !== 'trial') {
    const index = f.player.splits.length - 1, rows = f.board(index), lead = rows[0].t, at = rows.findIndex(r => r.r.me), from = clamp(at - 3, 0, Math.max(0, rows.length - 7));
    board = rows.slice(from, from + 7).map((r, i) => ({ me: r.r.me, pos: index < 0 ? '–' : r.t == null ? '·' : from + i + 1, name: `#${r.r.number} ${r.r.name}`, gap: index < 0 || r.t == null ? '' : r.t === lead ? fmt(r.t) : `+${(r.t - lead).toFixed(1)}` }));
  }
  hud.draw({ pov: S.view === 2, mode: hudMode, bike: Object.assign(b, { lapClock: S.clock - S.lapStart }), clock: S.clock, lapClock: S.clock - S.lapStart, lap: S.lap, laps: S.laps, dist: S.prog - S.startProg, board, split: S.split,
    others: rivals.filter(r => r.group.visible).length ? f.riders.filter(r => !r.done && f.clock >= r.start) : [],
    corner: { here: track.whereAt(b.s), next: next.name, distance, speed: S.practice && showGuide ? Math.round(speed * 3.6 / 5) * 5 : 0 },
    flash: S.flash, assist: $('assist').value === '1', fade: b.crash ? (S.crashT - 3.4) / 1 : 0,
    title: S.practice ? 'PRACTICE · R reset · G guide' : `${EVENTS[S.event].name.toUpperCase()} · No. ${f.player.number}` });
}
function drawReplay(dt) {
  replay.t += dt; if (replay.t >= (S.rec.length - 1) * .05) replay.t = 0;
  const i = Math.floor(replay.t / .05), a = S.rec[i], v = S.visual;
  place(v, a.x, a.y, a.z, a.h, a.phi, track.slopeAt(a.s), a.pitch, a.s / .31); contact(v, a.x, a.y, a.z, a.h, track.slopeAt(a.s), a.phi, a.pitch, 0); rivals.forEach(r => r.ao?.forEach(m => m.visible = false)); v.pose(clamp(a.phi * 1.3, -1, 1), .5); v.sync({}, .016); v.roll(a.s / .31 % 6.2832);
  v.group.visible = true; v.pov(false); pov.hide(); reflections(v); rivals.forEach(r => r.group.visible = false); ghost.group.visible = false; guide.count = 0;
  // trackside television cameras every 180 m
  const post = Math.floor(a.s / 180) * 180 + 120, p = track.pos(post, (Math.floor(a.s / 180) % 2 ? 1 : -1) * (track.W[Math.floor(post / track.ds) % track.N] / 2 + .5));
  cam.position.set(p.x, p.y + 2.6, p.z); cam.up.set(0, 1, 0); cam.lookAt(a.x, a.y + .8, a.z);
  cam.fov = clamp(1400 / (cam.position.distanceTo(v.group.position) + 8), 16, 62); cam.updateProjectionMatrix();
  world.update(a.s, a.x, a.z); atmosphere(a.x, a.y, a.z, dt); audio.silence();
  hud.draw({ mode: 2, bike: S.bike, flash: { text: 'REPLAY · V or Esc to leave', colour: '#fff' } });
}

let last = performance.now();
R.setAnimationLoop(now => {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!S) { // menu backdrop: a slow look down Glencrutchery Road
    const p = track.pos(20), q = track.pos(90); world.update(20, p.x, p.z); cam.position.set(p.x, p.y + 3, p.z); cam.lookAt(q.x, q.y + 1, q.z);
    sun.target.position.set(p.x, p.y, p.z); sun.position.copy(sun.target.position).addScaledVector(sunDir, 150); rain.visible = false; draw(scene, cam); return;
  }
  if (replay) { drawReplay(dt); draw(scene, cam); return; }
  const b = S.bike, v = S.visual;
  if (!paused) {
    const inp = input(), n = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < n && !S.done; i++) simulate(dt / n, inp);
    if (S.flash && (S.flash.time -= dt) <= 0) S.flash = null;
    if (S.finishing > 0 && (S.finishing -= dt) <= 0 && !S.done) result();
    // the rider moves first: weight goes inside as soon as a corner is asked for, then the bike follows
    const wantHang = clamp((b.phi * .55 + (b.target || 0) * .45) * 1.5, -1, 1) * Math.min(1, b.v / 15);
    S.hang += (wantHang - S.hang) * Math.min(1, dt * 4.5);
    const flat = inp.tuck || (inp.throttle > .8 && Math.abs(b.phi) < .15 && b.v > 45);
    const wantTuck = inp.brake > .2 ? 0 : flat ? 1 : .4 + Math.min(.3, b.v / 200) - Math.abs(b.phi) * .15;
    S.tuck += (wantTuck - S.tuck) * Math.min(1, dt * (inp.brake > .2 ? 6 : 3.5));
    S.look = (S.look || 0) + (clamp((b.target || 0) * 1.8, -1, 1) - (S.look || 0)) * Math.min(1, dt * 5);
    S.pop = b.event === 'shift' || b.blip > 0 ? 1 : Math.max(0, (S.pop || 0) - dt * 9);
    S.wheel += Math.min(b.v / .31, 19) * dt; // capped so the spokes never appear to stop or run backwards
    S.recT += dt; while (S.recT >= .05 && S.clock > 0 && !S.done) { S.recT -= .05; if (S.rec.length < 40000) S.rec.push({ t: S.clock, s: b.s, d: b.d, x: b.x, y: b.y, z: b.z, h: b.h, phi: b.phi, pitch: b.pitch }); }
    if (!S.done) audio.update(b, { water: WEATHER[S.weather].water });
  } else if (pad) input();
  let roll = b.phi, yaw = b.crash ? 0 : Math.sign(b.phi) * b.slip, hop = 0;
  if (b.crash) {
    const side = Math.sign(b.crash.phi || b.phi || 1), t = S.crashT, moving = b.crash.v > 3;
    yaw = side * S.spin * .35;
    if (b.crash.type === 'lowside') roll = side * Math.min(1.45, Math.abs(b.crash.phi) + t * 3);
    else { roll = moving ? side * S.spin : side * 1.45; hop = Math.abs(Math.sin(t * 6)) * Math.min(1.8, b.crash.v * .05) * Math.exp(-t * .8); }
  }
  if (b.crash) hop += Math.abs(Math.sin(roll)) * .36;
  place(v, b.x, b.y + hop, b.z, b.h + yaw, roll, track.slopeAt(b.s), b.pitch, S.wheel);
  contact(v, b.x, b.y, b.z, b.h + yaw, track.slopeAt(b.s), roll, b.pitch, b.crash ? 1 : hop);
  const shiver = Math.sin(performance.now() * .031) * Math.min(1, b.v / 60) * .012;
  v.pose(S.hang, S.tuck + shiver, S.look || 0); v.sync(b, paused ? 0 : dt); v.effects(b.v, sky.material.uniforms.murk.value, S.pop || 0); v.brake(b.bf > .1 || b.br > .1);
  cameraFor(b, v, dt); drawRivals(dt); drawGuide(); world.update(b.s, b.x, b.z); atmosphere(b.x, b.y, b.z, dt); reflections(v);
  const surge = Math.max(0, b.ax || 0) * Math.min(1, b.v / 20);
  draw(scene, cam, $('blur').value === '1' && !paused && !b.crash ? b.v + surge * 3 : 0, S.view === 2);
  if (!paused) drawHud();
});
// handy for tuning from the console; advance() runs the simulation without drawing
window.tt = { track, get session() { return S; }, advance(seconds, controls = {}) {
  const inp = { throttle: 0, brake: 0, rear: 0, steer: 0, assist: true, manual: false, shift: 0, tuck: false, ...controls };
  for (let t = 0; t < seconds && !S.done; t += 1 / 120) { simulate(1 / 120, inp); if (S.finishing > 0 && (S.finishing -= 1 / 120) <= 0) result(); }
  S.flash = null;
} };
