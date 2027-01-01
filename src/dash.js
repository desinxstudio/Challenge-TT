// The instrument cluster, drawn from the supplied reference: round tachometer, digital speed and
// gear in the middle, four arc gauges at the sides. Used on the HUD and on the bike in POV.
// Coordinates below are reference pixels (584 x 350); R is the outer bezel radius on screen.
const FONT = "'Barlow Condensed', 'Arial Narrow', sans-serif";
const D = Math.PI / 180;

export function drawGauge(h, cx, cy, R, b, weather) {
  const k = R / 134;
  h.save(); h.translate(cx, cy); h.scale(k, k); h.lineCap = 'butt';
  const text = (t, x, y, px, col = '#fff', al = 'center', w = 700) => { h.fillStyle = col; h.textAlign = al; h.textBaseline = 'middle'; h.font = `${w} ${px}px ${FONT}`; h.fillText(t, x, y); };
  const arc = (r, a, z, col, w) => { h.strokeStyle = col; h.lineWidth = w; h.beginPath(); h.arc(0, 0, r, a, z); h.stroke(); };
  const line = (x0, y0, x1, y1, col, w) => { h.strokeStyle = col; h.lineWidth = w; h.beginPath(); h.moveTo(x0, y0); h.lineTo(x1, y1); h.stroke(); };
  const disc = (r, fill) => { h.fillStyle = fill; h.beginPath(); h.arc(0, 0, r, 0, 7); h.fill(); };

  h.fillStyle = '#000'; h.beginPath(); h.roundRect(-292, -175, 584, 350, 34); h.fill();
  // bezel
  const metal = h.createLinearGradient(-134, -134, 134, 134);
  [[0, '#9a9da1'], [.3, '#3c3e42'], [.55, '#85888d'], [1, '#2a2c2f']].forEach(s => metal.addColorStop(...s));
  disc(134, '#d8dadd'); disc(132, '#0a0a0b'); disc(126, metal); disc(114, '#050506');
  for (let i = 0; i < 12; i++) { const a = i * 30 * D; line(Math.cos(a) * 120, Math.sin(a) * 120, Math.cos(a) * 134, Math.sin(a) * 134, '#fff', 3); }
  // glowing blue face
  const face = h.createRadialGradient(0, 0, 55, 0, 0, 112);
  face.addColorStop(0, '#000'); face.addColorStop(.7, '#02080e'); face.addColorStop(.93, '#0d5a86'); face.addColorStop(1, '#2fb4ee');
  disc(112, face);

  // tachometer: zero at the bottom, clockwise through 300 degrees
  const top = Math.max(10, Math.ceil(b.c.redline / 1000)), ang = n => (90 + n / top * 300) * D;
  const red = b.c.redline / 1000 * .92;
  const zone = h.createLinearGradient(0, -90, 0, 90); zone.addColorStop(0, '#ff7a30'); zone.addColorStop(1, '#c90c0c');
  arc(106, ang(red - 1.6), ang(top), zone, 13);
  for (let i = 0; i <= top * 5; i++) { const a = ang(i / 5), major = i % 5 === 0; line(Math.cos(a) * (major ? 98 : 104), Math.sin(a) * (major ? 98 : 104), Math.cos(a) * 112, Math.sin(a) * 112, '#fff', major ? 2.4 : 1); }
  for (let n = 0; n <= top; n++) { const a = ang(n); text(n, Math.cos(a) * 86, Math.sin(a) * 86, top > 12 ? 17 : 21); }
  text('x1000', 24, 96, 12); text('r/min', 24, 107, 11);
  // needle
  h.save(); h.rotate(ang(Math.min(top, b.rpm / 1000)));
  const blade = h.createLinearGradient(20, 0, 104, 0); blade.addColorStop(0, '#1773c9'); blade.addColorStop(1, '#e8f7ff');
  h.fillStyle = blade; h.shadowColor = '#39b6ff'; h.shadowBlur = 8 * k;
  h.beginPath(); h.moveTo(22, -4); h.lineTo(106, -1.2); h.lineTo(106, 1.2); h.lineTo(22, 4); h.fill(); h.restore();

  text(String(Math.round(b.v * 3.6)), 0, -46, 52); text('km/h', 0, -18, 15);
  line(-52, -7, 48, -7, '#aeb4ba', 2); arc(0, 0, 0, 0, '#000', 0);
  h.strokeStyle = '#fff'; h.lineWidth = 2.5; h.beginPath(); h.arc(-60, -7, 6, 0, 7); h.stroke();
  text(b.v < .5 ? 'N' : String(b.gear), 0, 19, 46);
  text('TRIP A', -34, 45, 13); text(`${((b.dist || 0) / 1000).toFixed(1)} km`, 30, 46, 17);
  text(`TC ${b.setup.tc}`, -20, 63, 13, b.tcActive ? '#ffb000' : '#5d7682'); text('ABS', 18, 63, 13, b.absActive ? '#ffb000' : '#5d7682');

  // side arcs
  const side = (dir, upper, value, labels, unit) => {
    const a0 = upper ? -50 : 8, a1 = upper ? -8 : 50, ang2 = a => (dir > 0 ? a : 180 - a) * D;
    const P = (a, r) => [Math.cos(ang2(a)) * r, Math.sin(ang2(a)) * r];
    const stroke = (from, to, r, col, w) => { h.strokeStyle = col; h.lineWidth = w; h.beginPath(); for (let i = 0; i <= 20; i++) h.lineTo(...P(from + (to - from) * i / 20, r)); h.stroke(); };
    const low = upper ? a1 : a1, high = a0, v = Math.max(.04, Math.min(1, value));
    stroke(a0, a1, 196, '#fff', 2); stroke(low, low + (high - low) * v, 184, upper || labels[0] !== '1/1' ? '#fff' : '#ffb52e', 10);
    for (let i = 0; i <= 4; i++) { const a = low + (high - low) * i / 4; line(...P(a, 188), ...P(a, 196), '#fff', 2); }
    stroke(high, high + 7, 196, '#e3161c', 3);
    labels.forEach((t, i) => { const [x, y] = P(low + (high - low) * (i ? 0 : 1), 170); text(t, x, y, 13); });
    if (unit) text(unit, dir * 150, upper ? -62 : 62, 14);
  };
  const temp = b.temp || 60, oil = temp + 12, press = b.rpm > 100 ? 1.6 + 4.6 * Math.min(1, b.rpm / 8000) : 0;
  side(-1, true, (temp - 40) / 90, ['130', '40'], '≈ °C');
  side(-1, false, b.fuel / b.c.tank, ['1/1', '0'], 'FUEL');
  side(1, true, (oil - 40) / 120, ['160', '40'], 'OIL °C');
  side(1, false, press / 8, ['8', '0'], 'x100kPa');
  text(`${weather === 'rain' ? 14 : weather === 'overcast' ? 18 : 24}°C`, -222, 0, 24);
  const now = new Date(); text(`${String(now.getHours()).padStart(2, '0')} ${String(now.getMinutes()).padStart(2, '0')}`, 222, 0, 24);
  h.restore();
}
