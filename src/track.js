// Mountain Course geometry. Pure JavaScript (no rendering) so it can be tested in Node.
// x = east, z = south, metres. Heading h: forward = (sin h, -cos h). Positive d and k = right.
export const G = 9.81;
const STEP = 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));

// Road character by the landmark where each stretch begins: [name, type, width m, verge m]
// ESTIMATES: open map data has almost no road widths for the island.
const ZONES = [
  ['TT Grandstand', 'town', 11, 2.0], ["St Ninian's Crossroads", 'town', 9, 1.8], ['Quarterbridge', 'suburb', 8, 1.2],
  ['Union Mills', 'village', 7.2, 1.0], ['Ballahutchin Hill', 'country', 7.6, 0.8], ['Glen Vine', 'village', 7.4, 1.2],
  ['The Highlander', 'country', 7.6, 0.9], ['Ballacraine', 'glen', 6.8, 0.5], ["Creg Willey's", 'country', 7.0, 0.8],
  ['Kirk Michael', 'village', 6.4, 1.2], ['Rhencullen', 'country', 6.8, 0.7], ['Ballaugh Bridge', 'village', 6.2, 1.2],
  ['Ballacrye', 'country', 7.0, 0.8], ['Sulby Straight', 'country', 7.8, 1.0], ['Ginger Hall', 'country', 6.8, 0.6],
  ['School House Corner', 'town', 7.6, 1.8], ['Ramsey Hairpin', 'glen', 7.0, 0.8], ['Gooseneck', 'mountain', 7.6, 3.0],
  ["Kate's Cottage", 'mountain', 7.8, 1.6], ['Creg-ny-Baa', 'country', 7.6, 0.9], ['Cronk-ny-Mona', 'suburb', 7.8, 1.6],
  ["Governor's Bridge", 'glen', 6.0, 1.0], ['Glencrutchery Road', 'town', 10, 2.0]];

export function buildTrack(data) {
  // 1. centripetal Catmull-Rom through the map nodes, then even resampling
  const P = data.points, n = P.length, dense = [];
  const knot = (a, b) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1e-3;
  for (let i = 0; i < n; i++) {
    const p0 = P[(i + n - 1) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    const t1 = knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3);
    const steps = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])));
    for (let j = 0; j < steps; j++) {
      const t = t1 + (t2 - t1) * j / steps, q = [0, 0];
      for (const c of [0, 1]) {
        const lerp = (a, b, ta, tb) => a + (b - a) * (t - ta) / (tb - ta);
        const a1 = lerp(p0[c], p1[c], 0, t1), a2 = lerp(p1[c], p2[c], t1, t2), a3 = lerp(p2[c], p3[c], t2, t3);
        q[c] = lerp(lerp(a1, a2, 0, t2), lerp(a2, a3, t1, t3), t1, t2);
      }
      dense.push(q);
    }
  }
  const cum = [0];
  for (let i = 0; i < dense.length; i++) {
    const a = dense[i], b = dense[(i + 1) % dense.length];
    cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[dense.length], N = Math.round(length / STEP), ds = length / N;
  const X = new Float64Array(N), Z = new Float64Array(N);
  for (let i = 0, j = 0; i < N; i++) {
    const s = i * ds;
    while (cum[j + 1] < s) j++;
    const u = (s - cum[j]) / (cum[j + 1] - cum[j] || 1), a = dense[j], b = dense[(j + 1) % dense.length];
    X[i] = a[0] + (b[0] - a[0]) * u; Z[i] = a[1] + (b[1] - a[1]) * u;
  }
  const wrapI = i => ((i % N) + N) % N;
  // map nodes are a few metres out here and there: round off the kinks without moving the road
  for (const arr of [X, Z]) for (let pass = 0; pass < 3; pass++) {
    const src = arr.slice();
    for (let i = 0; i < N; i++) { let sum = 0; for (let o = -4; o <= 4; o++) sum += src[wrapI(i + o)]; arr[i] = sum / 9; }
  }
  const H = new Float64Array(N), K = new Float64Array(N);
  for (let i = 0; i < N; i++) H[i] = Math.atan2(X[wrapI(i + 2)] - X[wrapI(i - 2)], -(Z[wrapI(i + 2)] - Z[wrapI(i - 2)]));
  for (let i = 0; i < N; i++) K[i] = wrapAngle(H[wrapI(i + 4)] - H[wrapI(i - 4)]) / (8 * ds);

  // 2. elevation: monotone cubic through the landmark heights, plus known crests
  const rawS = data.marks.map(m => m.s / data.length * length);
  const marks = data.marks.map((m, i) => ({ ...m, s: rawS[i] }));
  const ks = marks.map(m => m.s), kh = marks.map(m => m.h), K2 = ks.length;
  const slopeAt = i => {
    const a = (i + K2 - 1) % K2, b = (i + 1) % K2;
    const d0 = (kh[i] - kh[a]) / ((ks[i] - ks[a] + length) % length || 1);
    const d1 = (kh[b] - kh[i]) / ((ks[b] - ks[i] + length) % length || 1);
    return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1);
  };
  const tan = ks.map((_, i) => slopeAt(i)), Y = new Float64Array(N);
  for (let i = 0, j = 0; i < N; i++) {
    const s = i * ds;
    while (j < K2 - 1 && ks[j + 1] <= s) j++;
    const b = (j + 1) % K2, h = (ks[b] - ks[j] + length) % length || 1, t = (s - ks[j]) / h, t2 = t * t, t3 = t2 * t;
    Y[i] = (2 * t3 - 3 * t2 + 1) * kh[j] + (t3 - 2 * t2 + t) * h * tan[j] + (-2 * t3 + 3 * t2) * kh[b] + (t3 - t2) * h * tan[b];
  }
  const mark = name => marks.find(m => m.name === name);
  // crest/dip: [landmark, offset m, height m, half-length m]
  const BUMPS = [['Bray Hill', 210, -1.6, 45], ['Quarterbridge Road', 160, 1.1, 26], ['Crosby Jump', 0, 0.8, 20],
    ['Rhencullen', 0, 1.1, 22], ['Ballaugh Bridge', 0, 1.25, 9], ['Ballacrye', 0, 1.0, 20], ["Handley's Corner", 420, 0.6, 18]];
  for (const [name, off, amp, half] of BUMPS) {
    const c = mark(name).s + off;
    for (let i = Math.floor((c - half) / ds); i <= (c + half) / ds; i++) {
      const u = (i * ds - c) / half;
      if (Math.abs(u) < 1) Y[wrapI(i)] += amp * (0.5 + 0.5 * Math.cos(Math.PI * u));
    }
  }

  // 3. width, verge and scenery type per sample
  const zoneStarts = ZONES.map(z => ({ s: mark(z[0]).s, type: z[1], width: z[2], verge: z[3] }));
  const W = new Float32Array(N), V = new Float32Array(N), type = new Array(N);
  for (let i = 0, j = 0; i < N; i++) {
    const s = i * ds;
    while (j < zoneStarts.length - 1 && zoneStarts[j + 1].s <= s) j++;
    W[i] = zoneStarts[j].width; V[i] = zoneStarts[j].verge; type[i] = zoneStarts[j].type;
  }
  const smooth = (arr, r) => {
    const src = arr.slice(); let sum = 0;
    for (let i = -r; i <= r; i++) sum += src[wrapI(i)];
    for (let i = 0; i < N; i++) { arr[i] = sum / (2 * r + 1); sum += src[wrapI(i + r + 1)] - src[wrapI(i - r)]; }
  };
  smooth(W, 30); smooth(V, 30);

  // 4. racing line: relax towards minimum curvature inside the road
  const CS = 4, M = Math.floor(N / CS), off = new Float64Array(M);
  const rx = i => -(-Math.cos(H[i])), rz = i => Math.sin(H[i]); // right vector (cos h, sin h)
  const px = j => X[j * CS] + rx(j * CS) * off[j], pz = j => Z[j * CS] + rz(j * CS) * off[j];
  for (const [stride, iters] of [[8, 120], [3, 120], [1, 60]]) {
    for (let it = 0; it < iters; it++) for (let j = 0; j < M; j++) {
      const a = (j + M - stride) % M, b = (j + stride) % M, i = j * CS;
      const mx = (px(a) + px(b)) / 2 - X[i], mz = (pz(a) + pz(b)) / 2 - Z[i];
      const lim = Math.max(0, W[i] / 2 - 1.3);
      off[j] = clamp(off[j] + (mx * rx(i) + mz * rz(i) - off[j]) * 0.6, -lim, lim);
    }
  }
  const line = new Float32Array(N), lineK = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const j = Math.floor(i / CS) % M, u = (i % CS) / CS;
    line[i] = off[j] + (off[(j + 1) % M] - off[j]) * u;
  }
  // a rider cannot jink across the road: limit sideways movement and round it off
  for (let n = 0; n < 2; n++) {
    for (let i = 1; i < N; i++) line[i] = clamp(line[i], line[i - 1] - .05 * ds, line[i - 1] + .05 * ds);
    for (let i = N - 2; i >= 0; i--) line[i] = clamp(line[i], line[i + 1] - .05 * ds, line[i + 1] + .05 * ds);
  }
  smooth(line, 12); smooth(line, 12);
  const LX = i => X[i] + rx(i) * line[i], LZ = i => Z[i] + rz(i) * line[i];
  for (let i = 0; i < N; i++) {
    const a = wrapI(i - 5), b = wrapI(i + 5);
    const ax = LX(i) - LX(a), az = LZ(i) - LZ(a), bx = LX(b) - LX(i), bz = LZ(b) - LZ(i);
    lineK[i] = wrapAngle(Math.atan2(bx, -bz) - Math.atan2(ax, -az)) / ((Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2 || 1);
  }

  // 5. spatial hash for nearest-road queries
  const CELL = 40, grid = new Map(), key = (x, z) => (Math.floor(x / CELL) + 4096) * 8192 + Math.floor(z / CELL) + 4096;
  for (let i = 0; i < N; i += 2) {
    const k = key(X[i], Z[i]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i);
  }
  /** Nearest sample within `radius` metres, or null. */
  function near(x, z, radius = 40) {
    let best = -1, bd = radius * radius; const r = Math.ceil(radius / CELL);
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      const cell = grid.get((cx + a + 4096) * 8192 + cz + b + 4096); if (!cell) continue;
      for (const i of cell) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } }
    }
    return best < 0 ? null : { i: best, dist: Math.sqrt(bd) };
  }
  /** Lowest road height and nearest distance within `radius` (keeps terrain under hairpins). */
  function under(x, z, radius) {
    let dist = Infinity, low = Infinity; const r = Math.ceil(radius / CELL), cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      const cell = grid.get((cx + a + 4096) * 8192 + cz + b + 4096); if (!cell) continue;
      for (const i of cell) { const d = Math.hypot(X[i] - x, Z[i] - z); if (d < dist) dist = d; if (d < 24 && Y[i] < low) low = Y[i]; }
    }
    if (dist > radius) return null;
    if (low === Infinity) low = Y[near(x, z, radius).i];
    return { dist, y: low };
  }
  /** Follow a moving object: local search from the last known sample. */
  function locate(x, z, hint) {
    let best = hint, bd = Infinity;
    for (let o = -25; o <= 25; o++) {
      const i = wrapI(hint + o), d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; best = i; }
    }
    const fx = Math.sin(H[best]), fz = -Math.cos(H[best]), dx = x - X[best], dz = z - Z[best];
    const along = dx * fx + dz * fz;
    return { i: best, s: ((best * ds + along) % length + length) % length, d: dx * -fz + dz * fx };
  }
  const lerpAt = (arr, s) => {
    const f = (((s % length) + length) % length) / ds, i = Math.floor(f) % N, u = f - Math.floor(f);
    return arr[i] + (arr[(i + 1) % N] - arr[i]) * u;
  };
  const headingAt = s => {
    const f = (((s % length) + length) % length) / ds, i = Math.floor(f) % N;
    return H[i] + wrapAngle(H[(i + 1) % N] - H[i]) * (f - Math.floor(f));
  };
  /** World position at station s, offset d to the right. */
  const pos = (s, d = 0) => {
    const h = headingAt(s);
    return { x: lerpAt(X, s) + Math.cos(h) * d, y: lerpAt(Y, s), z: lerpAt(Z, s) + Math.sin(h) * d, h };
  };
  const slopeAtS = s => (lerpAt(Y, s + 3) - lerpAt(Y, s - 3)) / 6;
  const whereAt = s => {
    s = ((s % length) + length) % length;
    let best = marks[0];
    for (const m of marks) if (m.s <= s + 60) best = m; else break;
    return best.name;
  };
  const nextMark = s => { s = ((s % length) + length) % length; return marks.find(m => m.s > s + 5) || marks[0]; };
  return { length, N, ds, X, Y, Z, H, K, W, V, type, line, lineK, marks, mark, wrapI, near, under, locate, lerpAt, headingAt, pos, slopeAt: slopeAtS, whereAt, nextMark };
}
