// Canvas dashboard and timing screen. Every indicator reads live physics or timing data.
import { drawGauge } from './dash.js';
const TAU = Math.PI * 2;
export const fmt = (t, dp = 2) => t == null ? '--' : `${t / 60 | 0}:${(t % 60).toFixed(dp).padStart(dp + 3, '0')}`;

export function createHud(track) {
  const el = document.createElement('canvas');
  el.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none'; document.body.append(el);
  const h = el.getContext('2d');
  // frosted-glass panels: real backdrop blur needs DOM elements, kept just behind the canvas
  const layer = document.createElement('div'); layer.style.cssText = 'position:fixed;inset:0;pointer-events:none'; document.body.insertBefore(layer, el);
  const panes = []; let used = 0, unit = 1;
  const glass = (x, y, w, ht, radius = 14, tint = '') => {
    const d = panes[used] || (panes[used] = layer.appendChild(document.createElement('div'))); used++;
    const css = `position:absolute;left:${x * unit}px;top:${y * unit}px;width:${w * unit}px;height:${ht * unit}px;border-radius:${radius * unit}px;` +
      `background:${tint}linear-gradient(145deg,rgba(255,255,255,.2),rgba(30,40,55,.3) 45%,rgba(10,16,28,.48));` +
      `backdrop-filter:blur(14px) saturate(1.5);-webkit-backdrop-filter:blur(14px) saturate(1.5);border:1px solid rgba(255,255,255,.34);box-shadow:0 8px 28px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.35)`;
    if (d.dataset.css !== css) { d.dataset.css = css; d.style.cssText = css; }
  };
  const flush = () => { for (let i = used; i < panes.length; i++) { panes[i].style.cssText = 'display:none'; panes[i].dataset.css = ''; } };
  const text = (t, x, y, px, col = '#fff', al = 'center', w = 700) => { h.fillStyle = col; h.textAlign = al; h.font = `italic ${w} ${px}px 'Barlow Condensed', sans-serif`; h.fillText(t, x, y); };
  const arc = (x, y, r, a, b, col, w) => { h.strokeStyle = col; h.lineWidth = w; h.beginPath(); h.arc(x, y, r, a, b); h.stroke(); };
  const disc = (x, y, r, col) => { h.fillStyle = col; h.beginPath(); h.arc(x, y, r, 0, TAU); h.fill(); };
  const box = (x, y, w, ht, col) => { h.fillStyle = col; h.fillRect(x, y, w, ht); };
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
      const u = Math.max(.45, Math.min(1.05, Math.min(W / 1600, H / 900))); h.setTransform(p, 0, 0, p, 0, 0); h.clearRect(0, 0, W, H);
      if (v.fade > 0) { h.fillStyle = `rgba(0,0,0,${Math.min(.85, v.fade)})`; h.fillRect(0, 0, W, H); }
      unit = u; used = 0; h.scale(u, u); const w = W / u, ht = H / u, b = v.bike;
      if (v.flash) { h.shadowColor = '#000'; h.shadowBlur = 8; text(v.flash.text, w / 2, ht * .3, v.flash.text.length > 26 ? 34 : 68, v.flash.colour); h.shadowBlur = 0; }
      if (v.mode === 2) { flush(); return; }
      // lap top left, time top right, standings right, local map bottom left, gear and revs bottom right
      const low = matchMedia('(pointer:coarse)').matches ? ht - 105 / u : ht;
      const shade = (t, x, y, px, col, al) => { h.shadowColor = '#000c'; h.shadowBlur = 6; text(t, x, y, px, col, al); h.shadowBlur = 0; };
      const accent = (x, y, len) => { const g = h.createLinearGradient(x, 0, x + len, 0); g.addColorStop(0, '#ff7a0000'); g.addColorStop(.5, '#ff8a1c'); g.addColorStop(1, '#ff7a0000'); box(x, y, len, 4, g); };
      shade(`${v.lap}/${v.laps || '∞'}`, 120, 58, 44, '#fff', 'center'); accent(40, 66, 170);
      const t = Math.max(0, v.clock);
      shade(fmt(t, 3), w - 40, 58, 44, '#fff', 'right'); accent(w - 220, 66, 190);
      if (v.split) shade(v.split.text, w - 40, 100, 22, v.split.colour, 'right');
      shade(v.corner.here.toUpperCase(), w / 2, 36, 24, '#fff', 'center');
      shade(`${v.corner.next}  ${v.corner.distance} m${v.corner.speed ? `  ·  ${v.corner.speed} km/h` : ''}`, w / 2, 58, 17, '#e4e9ee', 'center');
      if (v.mode === 0 && !v.pov) {
        (v.board || []).forEach((r, i) => {
          const x = w - 262 + i * 5, y = 190 + i * 31;
          box(x, y, 250 - i * 5, 28, r.me ? '#c8680ecc' : '#0008'); text(`${r.pos}`, x + 10, y + 21, 22, '#fff', 'left');
          text(r.name, w - 74, y + 20, 16, '#fff', 'right', 500); text(r.gap, w - 20, y + 20, 14, '#ffd9a8', 'right', 500);
        });
        mini(108, low - 112, 84, b, v.others);
        text(`TC ${b.setup.tc}   ${b.setup.abs ? 'ABS' : ''}   tyre ${Math.round((1 - b.wear) * 100)}%`, 108, low - 12, 15, '#e4e9ee');
      }
      if (!v.pov) {
        const x = w - 132, y = low - 118, A = Math.PI * .6, S = Math.PI * 1.25, max = 15, rev = Math.min(1, b.rpm / 1000 / max);
        disc(x, y, 104, '#0000004d');
        arc(x, y, 90, A, A + S, '#ffffff45', 5); arc(x, y, 90, A, A + S * rev, rev > .85 ? '#ff3b30' : '#ff9a2a', 7);
        for (let n = 0; n <= max; n++) { const a = A + S * n / max; text(`${n}`, x + Math.cos(a) * 74, y + Math.sin(a) * 74 + 5, 14, n > 12 ? '#ff7a6d' : '#fff'); }
        shade(`${b.gear}`, x - 4, y + 32, 92, '#fff', 'center');
        shade(`${Math.round(Math.abs(b.v) * 3.6)}`, x + 30, y - 112, 46, '#fff', 'center'); text('km/h', x + 92, y - 112, 15, '#fff');
      }
      flush();
    },
    hide() { used = 0; flush(); h.setTransform(1, 0, 0, 1, 0, 0); h.clearRect(0, 0, el.width, el.height); },
  };
}
