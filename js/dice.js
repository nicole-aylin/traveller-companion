// Dice helpers. Every roll returns the individual dice so the UI can show them.
export const d6 = () => 1 + Math.floor(Math.random() * 6);
export const d3 = () => 1 + Math.floor(Math.random() * 3);
export const d10 = () => 1 + Math.floor(Math.random() * 10); // 1-10
export const nd = n => Array.from({ length: Math.max(0, n) }, d6);
export const sum = a => a.reduce((s, x) => s + x, 0);

// Roll nD6 and return {dice, total}
export function roll(n) { const dice = nd(n); return { dice, total: sum(dice) }; }

// D66: first die tens, second die units
export function d66() { const a = d6(), b = d6(); return { dice: [a, b], value: a * 10 + b }; }

// Parse expressions like "2D", "3D+2", "1DD", "D3", "4D-6", "2D x 10", "1D×5"
export function parseDice(expr) {
  const s = String(expr || '').replace(/\s+/g, '').toUpperCase().replace('×', 'X');
  let m = s.match(/^(\d*)D(D)?([+-]\d+)?(X(\d+))?$/);
  if (m) return { n: +(m[1] || 1), mult: (m[2] ? 10 : 1) * (m[5] ? +m[5] : 1), mod: +(m[3] || 0), sides: 6 };
  m = s.match(/^(\d*)D3([+-]\d+)?$/);
  if (m) return { n: +(m[1] || 1), mult: 1, mod: +(m[2] || 0), sides: 3 };
  m = s.match(/^([+-]?\d+)$/);
  if (m) return { n: 0, mult: 1, mod: +m[1], sides: 6 };
  return null;
}

export function rollExpr(expr) {
  const p = parseDice(expr);
  if (!p) return null;
  const dice = Array.from({ length: p.n }, p.sides === 3 ? d3 : d6);
  const total = (sum(dice) + p.mod) * p.mult;
  return { expr, dice, mod: p.mod, mult: p.mult, total };
}

// Probability distribution of nD6 sums: Map total -> probability
export function distribution(n) {
  let dist = new Map([[0, 1]]);
  for (let i = 0; i < n; i++) {
    const next = new Map();
    for (const [t, p] of dist) for (let f = 1; f <= 6; f++) next.set(t + f, (next.get(t + f) || 0) + p / 6);
    dist = next;
  }
  return dist;
}

// Chance (0-1) that 2D + dm >= target
export function chance2D(dm, target) {
  let p = 0;
  for (const [t, q] of distribution(2)) if (t + dm >= target) p += q;
  return p;
}
