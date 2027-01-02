// F3 toggles a read-only telemetry overlay. Not part of the physics layer.
let el, on = false;
addEventListener('keydown', e => { if (e.code === 'F3') { e.preventDefault(); on = !on; if (el) el.hidden = !on; } });
export function physicsDebug(b) {
  if (!on || !b?.dyn) return;
  if (!el) {
    el = document.body.appendChild(document.createElement('pre'));
    el.style.cssText = 'position:fixed;left:8px;top:80px;z-index:99;background:#000c;color:#8f8;font:11px monospace;padding:8px;pointer-events:none';
  }
  const d = b.dyn, deg = x => (x * 57.3).toFixed(1), n = (x, k = 2) => x.toFixed(k);
  el.textContent = [`speed ${n(b.v * 3.6, 0)} km/h  lateral ${n(d.vy)} m/s`, `rpm ${n(b.rpm, 0)}  gear ${b.gear}`,
    `steer ${deg(b.delta)}°  lean ${deg(b.phi)}°  target ${deg(b.target)}°`, `roll ${deg(b.phid)}°/s  pitch ${deg(d.th)}°`,
    `load F/R ${n(d.Nf, 0)} / ${n(d.Nr, 0)} N`, `travel F/R ${n(-b.susF * 1000, 0)} / ${n(-b.susR * 1000, 0)} mm`,
    `slip ratio F/R ${n(d.kf)} / ${n(d.kr)}`, `slip angle F/R ${deg(d.af)} / ${deg(d.ar)}°`, `lat force F/R ${n(d.Fyf, 0)} / ${n(d.Fyr, 0)} N`,
    `drive/brake ${n(d.Fx, 0)} N  mu ${n(d.mu)}`, `ABS ${b.absActive}  TC ${b.tcActive}`].join('\n');
}
