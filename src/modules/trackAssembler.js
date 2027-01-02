// Splits the course into streaming chunks made of reusable road sections.
export const CHUNK = 200;
export const indexAt = (track, s) => Math.floor((((s % track.length) + track.length) % track.length) / track.ds) % track.N;
// what lies beside a country road changes every few hundred metres
export const fieldAt = (s, side) => { const n = Math.floor(s / 420) * 2 + (side > 0 ? 1 : 0); return ['wheat', 'wood', 'pasture', 'wheat', 'wood', 'pasture', 'wood'][(n * 5 + 3) % 7]; };
/** chunks[k] = { s0, s1, sections: [{ s0, s1, type }] }; a new section starts wherever the road type changes. */
export function assembleTrack(track) {
  return Array.from({ length: Math.ceil(track.length / CHUNK) }, (_, k) => {
    const s0 = k * CHUNK, s1 = Math.min(track.length, s0 + CHUNK), sections = [];
    for (let s = s0; s < s1; s += 2) {
      const type = track.type[indexAt(track, s)], last = sections[sections.length - 1];
      if (!last || last.type !== type) { if (last) last.s1 = s; sections.push({ s0: s, s1, type }); }
    }
    return { s0, s1, sections };
  });
}
