// Round analogue-digital instrument, shared by the HUD and the POV cockpit.
// drawGauge draws a dial of radius R centred on (cx, cy); the side gauges reach to about 1.65 R.
const A0 = Math.PI * .75, SWEEP = Math.PI * 1.5, CYAN = '#36e4f5';
const FONT = "'Barlow Condensed', 'Arial Narrow', sans-serif";

export function drawGauge(h, cx, cy, R, b) {
  const text = (t, x, y, px, col = '#fff', w = 600) => { h.fillStyle = col; h.textAlign = 'center'; h.textBaseline = 'middle'; h.font = `${w} ${px * R}px ${FONT}`; h.fillText(t, x * R, y * R); };
  const arc = (r, a, z, col, w, ccw = false, x = 0) => { h.strokeStyle = col; h.lineWidth = w * R; h.beginPath(); h.arc(x * R, 0, r * R, a, z, ccw); h.stroke(); };
  const disc = (r, fill) => { h.fillStyle = fill; h.beginPath(); h.arc(0, 0, r * R, 0, Math.PI * 2); h.fill(); };
  const radial = (r0, r1, stops) => { const g = h.createRadialGradient(0, 0, r0 * R, 0, 0, r1 * R); stops.forEach(s => g.addColorStop(...s)); return g; };
  const scale = Math.ceil(b.c.redline / 2000 + .5) * 2, angle = rpm => A0 + Math.min(1, rpm / 1000 / scale) * SWEEP;
  h.save(); h.translate(cx, cy); h.lineCap = 'butt';

  // chrome bezel
  const chrome = h.createLinearGradient(-R, -R, R, R);
  for (const [k, c] of [[0, '#f4f6f8'], [.25, '#6d747c'], [.5, '#d7dbe0'], [.75, '#4a5058'], [1, '#c8cdd2']]) chrome.addColorStop(k, c);
  h.shadowColor = '#000a'; h.shadowBlur = R * .18; disc(1.04, chrome); h.shadowBlur = 0;
  disc(.96, '#0b0d10');
  // smoked glass face
  disc(.9, radial(0, .9, [[0, 'rgba(46,54,62,.92)'], [.62, 'rgba(22,27,33,.88)'], [1, 'rgba(8,10,13,.94)']]));

  // glowing scale ring and ticks
  h.shadowColor = CYAN; h.shadowBlur = R * .14; arc(.845, A0, A0 + SWEEP, '#e9feff', .02); arc(.815, A0, A0 + SWEEP, CYAN, .035); h.shadowBlur = 0;
  for (let i = 0; i <= scale * 5; i++) {
    const a = A0 + i / (scale * 5) * SWEEP, major = i % 10 === 0, mid = i % 5 === 0;
    h.strokeStyle = '#fff'; h.lineWidth = R * (major ? .022 : .009); h.beginPath();
    h.moveTo(Math.cos(a) * R * .84, Math.sin(a) * R * .84); h.lineTo(Math.cos(a) * R * (major ? .71 : mid ? .75 : .78), Math.sin(a) * R * (major ? .71 : mid ? .75 : .78)); h.stroke();
  }
  for (let n = 0; n <= scale; n += 2) { const a = angle(n * 1000); text(n, Math.cos(a) * .58, Math.sin(a) * .58, .16, '#fff', 500); }

  // yellow to red zone outside the ring
  const warn = angle(b.c.redline * .86), red = angle(b.c.redline * .96), end = A0 + SWEEP;
  const zone = h.createLinearGradient(R * .9, -R * .5, R * .6, R * .7); zone.addColorStop(0, '#ffd016'); zone.addColorStop(.45, '#ff7a12'); zone.addColorStop(1, '#e3161c');
  arc(.915, warn, end, zone, .085); arc(.915, red, end, '#e3161c', .085);

  // inner lens
  h.shadowColor = CYAN; h.shadowBlur = R * .16; disc(.42, radial(0, .42, [[0, 'rgba(30,48,56,.96)'], [.7, 'rgba(22,62,74,.96)'], [1, 'rgba(54,228,245,.85)']])); h.shadowBlur = 0;
  text('x1000', 0, -.25, .105, '#dff'); text('r/min', 0, -.14, .105, '#dff');

  // needle
  h.save(); h.rotate(angle(b.rpm)); h.fillStyle = '#ff2a2a'; h.shadowColor = '#f00'; h.shadowBlur = R * .1;
  h.beginPath(); h.moveTo(-R * .14, -R * .028); h.lineTo(R * .83, -R * .006); h.lineTo(R * .83, R * .006); h.lineTo(-R * .14, R * .028); h.fill(); h.restore();
  disc(.055, '#c9ced4'); disc(.028, '#3a4048');

  text(b.v < .5 ? 'N' : String(b.gear), 0, .19, .36, '#fff', 500);
  text(String(Math.round(b.v * 3.6)), 0, .6, .33, '#fff', 500); text('km/h', 0, .79, .1, '#dfe8ee', 500);

  // side gauges: engine temperature on the left, fuel on the right
  const side = (dir, value, top, bottom) => {
    const mid = dir < 0 ? Math.PI : 0, half = .62, r = 1.33, from = mid - dir * -half, to = mid - dir * half;
    const lo = dir < 0 ? Math.PI - half : half, hi = dir < 0 ? Math.PI + half : -half;
    h.shadowColor = CYAN; h.shadowBlur = R * .08; arc(r - .075, mid - half, mid + half, CYAN, .016); h.shadowBlur = 0;
    const N = 16;
    for (let i = 0; i < N; i++) {
      const a = lo + (hi - lo) * (i + .15) / N, z = lo + (hi - lo) * (i + .82) / N;
      arc(r + .025, a, z, i / N < value ? '#7df3ff' : 'rgba(255,255,255,.22)', .14, hi < lo);
    }
    const label = (t, a, col) => text(t, Math.cos(a) * (r - .09), Math.sin(a) * (r - .09) + (Math.sin(a) > 0 ? .13 : -.13), .15, col, 700);
    label(top, hi, '#ff4b4b'); label(bottom, lo, top === 'H' ? CYAN : '#ff4b4b');
  };
  side(-1, Math.min(1, Math.max(0, (b.temp - 40) / 70)), 'H', 'C');
  side(1, Math.min(1, Math.max(0, b.fuel / b.c.tank)), 'F', 'E');
  // icons: thermometer and fuel pump
  h.strokeStyle = h.fillStyle = '#fff'; h.lineWidth = R * .022;
  const line = (...p) => { h.beginPath(); p.forEach(([x, y], i) => h[i ? 'lineTo' : 'moveTo'](x * R, y * R)); h.stroke(); };
  line([-1.52, .6], [-1.52, .74]); line([-1.52, .63], [-1.47, .63]); line([-1.52, .68], [-1.47, .68]);
  h.beginPath(); h.arc(-1.52 * R, .77 * R, .035 * R, 0, 7); h.fill(); line([-1.61, .84], [-1.56, .82], [-1.52, .84], [-1.48, .82], [-1.43, .84]);
  h.strokeRect(1.45 * R, .64 * R, .09 * R, .17 * R); h.fillRect(1.47 * R, .66 * R, .05 * R, .05 * R); line([1.54, .68], [1.59, .71], [1.59, .79], [1.56, .79]); line([1.43, .82], [1.56, .82]);
  h.restore();
}

/** The cockpit cluster: a dark race TFT, 512 x 288. */
export function drawDash(h, b) {
  const box = (x, y, w, ht, r, c) => { h.fillStyle = c; h.beginPath(); h.roundRect(x, y, w, ht, r); h.fill(); };
  const text = (t, x, y, px, c = '#fff', al = 'center') => { h.fillStyle = c; h.textAlign = al; h.textBaseline = 'middle'; h.font = `italic 700 ${px}px ${FONT}`; h.fillText(t, x, y); };
  const revs = Math.min(1, b.rpm / b.c.redline), flash = revs > .95 && performance.now() % 120 < 60;
  h.clearRect(0, 0, 512, 288); box(0, 0, 512, 288, 30, '#15171a'); box(14, 14, 484, 260, 16, flash ? '#3a0508' : '#04070a');
  for (let i = 0; i < 36; i++) { // rising tachometer bar
    const k = i / 36, ht = 20 + 40 * Math.min(1, k * 1.6);
    box(30 + i * 12.6, 88 - ht, 9, ht, 2, k < revs ? (k > .88 ? '#ff2a2a' : k > .74 ? '#ffb000' : '#36e4f5') : '#17242b');
  }
  for (let n = 2; n <= 14; n += 2) text(n, 30 + n * 1000 / b.c.redline * 453, 103, 18, '#8fa3ad');
  text(b.v < .5 ? 'N' : String(b.gear), 256, 180, 140, '#ffd23f');
  text(String(Math.round(b.v * 3.6)), 190, 170, 92, '#fff', 'right'); text('km/h', 186, 224, 22, '#8fa3ad', 'right');
  const t = Math.max(0, b.lapClock || 0);
  text(`${t / 60 | 0}:${(t % 60).toFixed(1).padStart(4, '0')}`, 480, 140, 44, '#fff', 'right'); text('LAP', 480, 112, 18, '#8fa3ad', 'right');
  text(`${Math.round(Math.abs(b.phi) * 57.3)}°`, 480, 200, 48, '#36e4f5', 'right'); text('LEAN', 480, 171, 18, '#8fa3ad', 'right');
  [[`TC ${b.setup.tc}`, b.tcActive], ['ABS', b.absActive], [`${Math.round(b.temp)}°C`, b.temp > 105], [`FUEL ${Math.round(b.fuel)}L`, b.fuel < 4]]
    .forEach(([label, on], i) => { box(30 + i * 115, 238, 105, 30, 6, on ? '#ffb000' : '#14222a'); text(label, 82 + i * 115, 254, 22, on ? '#111' : '#bfeef5'); });
}
