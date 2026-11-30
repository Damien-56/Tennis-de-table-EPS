/* Pure evaluation engine. V4 / Protection C. Never round intermediate values. */
'use strict';
const FAMILIES = ['CT', 'SE', 'RE', 'RG', 'PL', 'MO', 'AD', 'EF', 'TA'];
const TARGETS = [[4,7,4,10,6,4,3,0,2], [4,11,8,13,10,7,7,2,3], [4,14,10,15,12,9,10,6,5]];
const MARKS = [[12,3,5], [10,4,6], [8,5,7]];

function calc(ids, catalog, cycle, opponents = [], rankFraction = 0) {
  if (![1,2,3].includes(cycle)) throw new Error('Cycle invalide');
  if (!Array.isArray(ids) || !Array.isArray(catalog)) throw new Error('Acquisitions invalides');
  const known = new Set(catalog.map(item => item.id));
  if (ids.some(id => !known.has(id))) throw new Error('Acquisition inconnue');
  if (catalog.some(item => !FAMILIES.includes(item.famille) || !Number.isInteger(item.points) || item.points < 1)) {
    throw new Error('Catalogue invalide');
  }
  if (!Array.isArray(opponents) || opponents.some(t => !Number.isFinite(t) || t < 0 || t > 100) ||
      !Number.isFinite(rankFraction) || rankFraction < 0 || rankFraction > 1) throw new Error('Comparaison invalide');
  const chosen = new Set(ids);
  const targets = TARGETS[cycle - 1];
  const [w, a, l] = MARKS[cycle - 1];
  const s = targets.reduce((sum, g) => sum + g, 0);
  const n = targets.filter(Boolean).length;
  const points = FAMILIES.map(f => catalog.filter(x => x.famille === f && chosen.has(x.id)).map(x => x.points));
  const totals = points.map(xs => xs.reduce((sum, x) => sum + x, 0));
  const capital = totals.reduce((sum, x) => sum + x, 0);
  const h = (t, c, d) => Math.min(w / 2,
    w / 2 * (Math.min(1, t / s) + .15 * d / n * Math.min(1, 2 * c / s)));
  const final = h(capital, totals.reduce((c, t, i) => c + Math.min(t, targets[i]), 0),
    totals.reduce((d, t, i) => d + (targets[i] ? Math.min(1, t / targets[i]) ** .7 : 0), 0));
  if (!opponents.length) return { capital, final, session: null };

  const relative = t => {
    const p = opponents.reduce((sum, other) => sum + 1 / (1 + 10 ** ((other - t) / 50)), 0) / opponents.length;
    const i = rankFraction >= p ? (rankFraction - p) / (1 - p) : (rankFraction - p) / p;
    return l * (1 + i) / 2;
  };
  // Each DP state stores the largest diversity attainable by actual subsets.
  let frontier = new Map([['0,0', 0]]);
  points.forEach((xs, family) => {
    const sums = new Set([0]);
    for (const x of xs) for (const value of [...sums]) sums.add(value + x);
    const next = new Map();
    for (const [key, diversity] of frontier) {
      const [t, c] = key.split(',').map(Number);
      for (const value of sums) {
        const nextKey = `${t + value},${c + Math.min(value, targets[family])}`;
        const d = diversity + (targets[family] ? Math.min(1, value / targets[family]) ** .7 : 0);
        next.set(nextKey, Math.max(next.get(nextKey) ?? -1, d));
      }
    }
    frontier = next;
  });
  let protectedPart = -Infinity;
  for (const [key, d] of frontier) {
    const [t, c] = key.split(',').map(Number);
    protectedPart = Math.max(protectedPart, h(t, c, d) + relative(t));
  }
  const q = Math.max(-1, Math.min(1, (opponents.reduce((sum, t) => sum + t, 0) / opponents.length - s) / s));
  const absolute = a * (rankFraction + .5 * q * rankFraction * (1 - rankFraction));
  const rawRelative = relative(capital);
  return { capital, final, session: protectedPart + absolute, absolute,
    rawRelative, rawContinuous: final, protectionGain: Math.max(0, protectedPart - final - rawRelative) };
}

function acquiredIds(database, studentId) {
  return [...new Set(database.events.filter(e => e.studentId === studentId).map(e => e.acquisitionId))];
}

function evaluateStudent(database, catalog, studentId) {
  const cycle = database.cycle;
  const parts = [];
  for (const session of database.sessions.filter(s => s.cycle === cycle)) {
    const me = session.rows.find(row => row.studentId === studentId);
    if (!me || me.status !== 'valid') continue;
    // Keep the v02 comparator policy: only valid participants, excluding sporting ties.
    const others = session.rows.filter(row => row.status === 'valid' && row.rank !== me.rank);
    if (!others.length) continue;
    const opponents = others.map(row => calc(row.ids, catalog, cycle).capital);
    const r = others.filter(row => row.rank > me.rank).length / others.length;
    const score = calc(me.ids, catalog, cycle, opponents, r);
    parts.push({ ...score, id: session.id, weight: session.weight, mode: session.mode });
  }
  const current = calc(acquiredIds(database, studentId), catalog, cycle);
  const denominator = parts.reduce((sum, p) => sum + p.weight, 0);
  const grade = denominator ? current.final + parts.reduce((sum, p) => sum + p.session * p.weight, 0) / denominator : null;
  return { ...current, grade, n: parts.length, parts, denominator,
    complete: parts.length >= 4 && new Set(parts.map(p => p.mode)).size === 3 };
}
if (typeof module !== 'undefined') module.exports = { calc, acquiredIds, evaluateStudent, FAMILIES, TARGETS, MARKS };
