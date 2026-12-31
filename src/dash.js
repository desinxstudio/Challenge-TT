// One instrument design for both the POV cockpit and the on-screen HUD. Draws into 512 x 256.
export function drawDash(h, b) {
  const text = (t, x, y, px, col = '#fff', al = 'center') => { h.fillStyle = col; h.textAlign = al; h.font = `700 ${px}px 'Barlow Condensed', sans-serif`; h.fillText(t, x, y); };
  h.fillStyle = '#080b10'; h.fillRect(0, 0, 512, 256);
  const revs = b.rpm / b.c.redline;
  for (let i = 0; i < 30; i++) { const on = i / 30 < revs; h.fillStyle = !on ? '#1d242d' : i > 26 ? '#ff3b30' : i > 22 ? '#ffc21a' : '#35e0ee'; h.fillRect(16 + i * 16.1, 14, 12, 34 + i * .7); }
  text(Math.round(b.v * 3.6), 318, 190, 140, '#fff', 'right'); text('km/h', 328, 190, 30, '#8fa0b0', 'left');
  h.strokeStyle = '#35e0ee'; h.lineWidth = 4; h.strokeRect(406, 88, 88, 112);
  text(b.v < .5 ? 'N' : b.gear, 450, 178, 96); text('GEAR', 450, 228, 24, '#8fa0b0');
  text(`${Math.round(b.rpm / 100) * 100} rpm`, 18, 236, 30, '#fff', 'left'); text(`${Math.round(b.temp)}°C`, 190, 236, 30, '#8fa0b0', 'left'); text(`${b.fuel.toFixed(1)} L`, 280, 236, 30, '#8fa0b0', 'left');
}
