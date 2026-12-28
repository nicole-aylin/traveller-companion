// Seeded randomness and noise for anything that must come out the same every time
// (system sketches, body positions, world maps). Nothing here uses Math.random.

// 32-bit string hash (FNV-1a)
export function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

// mulberry32: returns a function giving floats in [0, 1)
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A small toolkit around one seeded stream
export function rng(seed) {
  const r = mulberry32(typeof seed === 'string' ? hash(seed) : seed);
  const d6 = () => 1 + Math.floor(r() * 6);
  return {
    next: r,
    d6,
    roll: n => { let s = 0; for (let i = 0; i < n; i++) s += d6(); return s; },
    range: (a, b) => a + r() * (b - a),
    int: (a, b) => a + Math.floor(r() * (b - a + 1)),
    pick: arr => arr[Math.floor(r() * arr.length)],
    // point uniformly on the unit sphere
    sphere: () => { const z = 2 * r() - 1, t = 2 * Math.PI * r(), s = Math.sqrt(1 - z * z); return [s * Math.cos(t), s * Math.sin(t), z]; },
  };
}

// Run fn with Math.random replaced by a seeded stream, so existing dice code
// (dice.js, wbh.js) becomes repeatable. Always restores Math.random.
export function withSeed(seed, fn) {
  const orig = Math.random;
  Math.random = mulberry32(typeof seed === 'string' ? hash(seed) : seed);
  try { return fn(); } finally { Math.random = orig; }
}

// ---------- 3D gradient noise (Perlin "improved noise", seeded permutation) ----------
export function makeNoise3(seed) {
  const r = mulberry32(typeof seed === 'string' ? hash(seed) : seed);
  const p = new Uint8Array(512);
  const base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [base[i], base[j]] = [base[j], base[i]]; }
  for (let i = 0; i < 512; i++) p[i] = base[i & 255];
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const lerp = (t, a, b) => a + t * (b - a);
  const grad = (h, x, y, z) => {
    const g = h & 15, u = g < 8 ? x : y, v = g < 4 ? y : g === 12 || g === 14 ? x : z;
    return ((g & 1) ? -u : u) + ((g & 2) ? -v : v);
  };
  function noise(x, y, z) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = fade(x), v = fade(y), w = fade(z);
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
    return lerp(w,
      lerp(v, lerp(u, grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z)), lerp(u, grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z))),
      lerp(v, lerp(u, grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1)), lerp(u, grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1))));
  }
  // fractal Brownian motion: octaves of noise, each at double frequency and `gain` amplitude.
  // Result is roughly in [-1, 1].
  function fbm(x, y, z, octaves = 5, gain = 0.5, lac = 2) {
    let a = 1, f = 1, s = 0, n = 0;
    for (let i = 0; i < octaves; i++) { s += a * noise(x * f, y * f, z * f); n += a; a *= gain; f *= lac; }
    return s / n * 1.6;
  }
  return { noise, fbm };
}

// Vector helpers on 3-element arrays
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const latLonOf = v => [Math.asin(Math.max(-1, Math.min(1, v[2]))), Math.atan2(v[1], v[0])];
export const fromLatLon = (lat, lon) => [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
