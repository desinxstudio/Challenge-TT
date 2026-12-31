// Canvas dashboard and timing screen. Every indicator reads live physics or timing data.
const TAU = Math.PI * 2;
export const fmt = (t, dp = 2) => t == null ? '--' : `${t / 60 | 0}:${(t % 60).toFixed(dp).padStart(dp + 3, '0')}`;

export function createHud(track) {
  const el = document.createElement('canvas');
  el.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none'; document.body.append(el);
  const h = el.getContext('2d');
  const text = (t, x, y, px, col = '#fff', al = 'center', w = 700) => { h.fillStyle = col; h.textAlign = al; h.font = `italic ${w} ${px}px 'Barlow Condensed', sans-serif`; h.fillText(t, x, y); };
  const arc = (x, y, r, a, b, col, w) => { h.strokeStyle = col; h.lineWidth = w; h.beginPath(); h.arc(x, y, r, a, b); h.stroke(); };
  const disc = (x, y, r, col) => { h.fillStyle = col; h.beginPath(); h.arc(x, y, r, 0, TAU); h.fill(); };
  const box = (x, y, w, ht, col = '#0b0f14b0') => { h.fillStyle = col; h.fillRect(x, y, w, ht); };
  let needle = 0;
  function dial(b) {
    const c = b.c, top = Math.ceil(c.redline / 1000) + 1, A = v => 2.3 + v / top * 4.82;
    needle += (b.rpm / 1000 - needle) * .35;
    disc(0, 0, 150, '#777d84'); disc(0, 0, 140, '#07090b'); disc(0, 0, 128, '#1b1f23');
    arc(0, 0, 133, A(c.redline / 1000 * .9), A(c.redline / 1000), '#ffc21a', 9); arc(0, 0, 133, A(c.redline / 1000), A(top), '#e5231b', 9);
    for (let i = 0; i <= top; i++) { const a = A(i), x = Math.cos(a), y = Math.sin(a); h.strokeStyle = '#fff'; h.lineWidth = 3; h.beginPath(); h.moveTo(x * 108, y * 108); h.lineTo(x * 122, y * 122); h.stroke(); text(i, x * 91, y * 91 + 8, top > 13 ? 21 : 25); }
    disc(0, 0, 54, '#0b3b42'); text(b.v < .5 ? 'N' : b.gear, 0, 20, 62); text('x1000 rpm', 0, -24, 14);
    const a = A(needle); h.strokeStyle = '#ff2a20'; h.lineWidth = 5; h.beginPath(); h.moveTo(Math.cos(a) * 56, Math.sin(a) * 56); h.lineTo(Math.cos(a) * 118, Math.sin(a) * 118); h.stroke();
    text(Math.round(b.v * 3.6), 0, 100, 46); text('km/h', 0, 119, 15);
    // shift lights
    const f = (b.rpm / c.redline - .78) / .18;
    for (let i = 0; i < 8; i++) disc(-77 + i * 22, -168, 8, f > i / 8 ? (i < 4 ? '#3ddc61' : i < 6 ? '#ffd23f' : '#ff3b30') : '#ffffff25');
    // fuel and temperature arcs
    for (const [side, v, label, col] of [[-1, (b.temp - 40) / 80, `${Math.round(b.temp)}°C`, b.temp > 105 ? '#ff5a4d' : '#35e0ee'], [1, b.fuel / c.tank, `${b.fuel.toFixed(1)} L`, b.fuel < 5 ? '#ff5a4d' : '#35e0ee']]) {
      const mid = side < 0 ? Math.PI : 0;
      for (let i = 0; i < 12; i++) { const q = mid - side * (-.55 + i * .1); arc(0, 0, 172, q - .032, q + .032, (11 - i) / 12 < v ? col : '#ffffff28', 17); }
      text(label, side * 135, 138, 20, col);
    }
  }
  const lamp = (label, on, armed, x, y) => { box(x, y, 52, 24, on ? '#ffb000' : armed ? '#24414a' : '#0009'); text(label, x + 26, y + 18, 17, on ? '#111' : armed ? '#bfeef5' : '#777'); };

  function mini(x, y, r, b, others) {
    disc(x, y, r, '#0a0e12b0'); arc(x, y, r, 0, TAU, '#ffffff70', 2);
    h.save(); h.beginPath(); h.arc(x, y, r - 2, 0, TAU); h.clip(); h.translate(x, y); h.rotate(-b.h); h.scale(.3, .3); h.translate(-b.x, -b.z);
    h.strokeStyle = '#fff'; h.lineWidth = 17; h.beginPath();
    for (let i = -250; i <= 250; i += 4) { const j = track.wrapI(b.i + i); h.lineTo(track.X[j], track.Z[j]); }
    h.stroke(); for (const o of others) { const p = track.pos(o.s % track.length, o.d); disc(p.x, p.z, 17, '#ff4fa0'); } disc(b.x, b.z, 22, '#ffb000'); h.restore();
  }
  let outline;
  function course(x, y, w, ht, b, others) {
    if (!outline) { let a = 1e9, c = -1e9, d = 1e9, e = -1e9; for (let i = 0; i < track.N; i += 20) { a = Math.min(a, track.X[i]); c = Math.max(c, track.X[i]); d = Math.min(d, track.Z[i]); e = Math.max(e, track.Z[i]); } outline = { a, d, w: c - a, h: e - d }; }
    const k = Math.min(w / outline.w, ht / outline.h), P = (px, pz) => [x + (px - outline.a) * k, y + (pz - outline.d) * k];
    h.strokeStyle = '#ffffffcc'; h.lineWidth = 2; h.beginPath(); for (let i = 0; i < track.N; i += 40) h.lineTo(...P(track.X[i], track.Z[i])); h.closePath(); h.stroke();
    for (const o of others) { const p = track.pos(o.s % track.length); disc(...P(p.x, p.z), 3, '#ff4fa0'); }
    disc(...P(b.x, b.z), 5, '#ffb000');
  }

  return {
    el,
    /** v: {mode 0 full|1 minimal|2 off, bike, clock, lapClock, lap, laps, board, split, others, corner, flash, title, assist, fade, help} */
    draw(v) {
      const W = innerWidth, H = innerHeight, p = Math.min(devicePixelRatio, 2);
      if (el.width !== (W * p | 0) || el.height !== (H * p | 0)) { el.width = W * p; el.height = H * p; }
      const u = Math.max(.45, Math.min(1.3, Math.min(W / 1280, H / 720))); h.setTransform(p, 0, 0, p, 0, 0); h.clearRect(0, 0, W, H);
      if (v.fade > 0) { h.fillStyle = `rgba(0,0,0,${Math.min(.85, v.fade)})`; h.fillRect(0, 0, W, H); }
      h.scale(u, u); const w = W / u, ht = H / u, b = v.bike;
      if (v.flash) { h.shadowColor = '#000'; h.shadowBlur = 8; text(v.flash.text, w / 2, ht * .3, v.flash.text.length > 26 ? 34 : 68, v.flash.colour); h.shadowBlur = 0; }
      if (v.mode === 2) return;
      // timing
      box(w - 340, 16, 324, 96); text(fmt(Math.max(0, v.clock)), w - 30, 66, 50, '#fff', 'right');
      text(`LAP ${v.lap}/${v.laps || '∞'}`, w - 326, 44, 24, '#ffd23f', 'left'); text(`this lap ${fmt(Math.max(0, v.lapClock))}`, w - 30, 92, 20, '#cfd8df', 'right');
      text(`avg ${v.clock > 3 ? Math.round(v.dist / v.clock * 3.6) : 0} km/h`, w - 326, 92, 20, '#cfd8df', 'left');
      if (v.split) text(v.split.text, w - 30, 136, 26, v.split.colour, 'right');
      if (v.title) text(v.title, 20, 34, 24, '#ffd23f', 'left');
      // where you are
      const cy = w < 1700 ? 108 : 0; h.save(); h.translate(0, cy); box(w / 2 - 250, 14, 500, 62); text(v.corner.here.toUpperCase(), w / 2, 40, 28);
      text(`next: ${v.corner.next}  ${v.corner.distance} m${v.corner.speed ? `  ·  about ${v.corner.speed} km/h` : ''}`, w / 2, 66, 19, '#cfd8df'); h.restore();
      const low = matchMedia('(pointer:coarse)').matches ? ht - 105 / u : ht; // keep clear of touch buttons
      if (v.mode === 0) {
        (v.board || []).forEach((r, i) => { const y = 154 + i * 30; box(w - 260, y, 244, 27, r.me ? '#c25a00cc' : '#0b0f14a8'); text(r.pos, w - 244, y + 21, 20); text(r.name, w - 224, y + 21, 19, '#fff', 'left', 500); text(r.gap, w - 24, y + 21, 19, '#fff', 'right'); });
        course(18, 52, 150, 170, b, v.others);
        mini(112, low - 112, 92, b, v.others);
        lamp(`TC ${b.setup.tc}`, b.tcActive, b.setup.tc > 0, 220, low - 58); lamp('ABS', b.absActive, b.setup.abs, 278, low - 58); lamp('AIR', b.air > 0, false, 336, low - 58); lamp('AID', false, v.assist, 394, low - 58);
        const bar = (label, val, y) => { text(label, 232, y, 18, '#cfd8df', 'left'); box(292, y - 11, 120, 9, '#ffffff25'); box(292, y - 11, 120 * val, 9, val > .5 ? '#3ddc61' : val > .25 ? '#ffd23f' : '#ff3b30'); text(`${Math.round(val * 100)}%`, 448, y, 18, '#fff', 'right'); };
        box(220, low - 136, 240, 70); bar('Tyre', 1 - b.wear, low - 114); bar('Bike', 1 - b.damage, low - 94); text(`lean ${Math.round(Math.abs(b.phi) * 57.3)}°`, 232, low - 74, 18, '#fff', 'left');
        const me = (v.board || []).find(r => r.me), left = v.laps ? Math.max(0, v.laps * track.length - v.dist) : track.length - ((v.dist % track.length) + track.length) % track.length;
        box(w - 590, 16, 240, 96); text(me ? `P${me.pos}` : 'Solo', w - 578, 66, 46, '#fff', 'left'); text(`${(left / 1000).toFixed(1)} km`, w - 362, 60, 34, '#ffd23f', 'right'); text(v.laps ? 'to finish' : 'left in lap', w - 362, 92, 18, '#cfd8df', 'right');
        box(w - 510, low - 112, 170, 92); text(Math.round(b.v * 3.6), w - 356, low - 46, 76, '#fff', 'right'); text(`km/h   gear ${b.v < .5 ? 'N' : b.gear}`, w - 356, low - 28, 18, '#ffd23f', 'right');
        h.save(); h.translate(w - 195, low - 165); h.scale(.82, .82); dial(b); h.restore();
      } else { text(`${Math.round(b.v * 3.6)}`, w - 40, low - 40, 80, '#fff', 'right'); text(`gear ${b.gear}`, w - 40, low - 16, 22, '#fff', 'right'); }
    },
    hide() { h.setTransform(1, 0, 0, 1, 0, 0); h.clearRect(0, 0, el.width, el.height); },
  };
}
