// Analytics over the user's own catch history. Pure functions, so they work offline.
import { moonPhaseBucket, speciesName, methodName } from '../../shared/species.js';
import { progression } from '../../shared/pb.js';
import { durationH } from './format.js';

export function applyFilters(catches, f = {}) {
  return catches.filter((c) => {
    const d = new Date(c.caught_at);
    if (f.from && d < new Date(f.from)) return false;
    if (f.to && d > new Date(f.to + 'T23:59:59')) return false;
    if (f.year && d.getFullYear() !== Number(f.year)) return false;
    if (f.species && c.species !== f.species) return false;
    if (f.water && c.water_name !== f.water) return false;
    if (f.method && c.method !== f.method) return false;
    if (f.gear && ![c.rod_id, c.reel_id, c.line_id, c.lure_id].map(String).includes(String(f.gear))) return false;
    if (f.lure && `${c.lure_brand} ${c.lure_model}` !== f.lure) return false;
    return true;
  });
}

const groupBy = (arr, fn) => arr.reduce((m, x) => { const k = fn(x); if (k != null && k !== '') (m[k] ||= []).push(x); return m; }, {});
const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
const nz = (arr, k) => arr.map((c) => c[k]).filter((x) => x > 0);

export function summary(catches, sessions = []) {
  const hours = sessions.reduce((s, x) => s + durationH(x.started_at, x.ended_at), 0);
  const ended = sessions.filter((s) => s.ended_at);
  const success = ended.filter((s) => (s.catch_count ?? 0) > 0).length;
  return {
    count: catches.length,
    species: new Set(catches.map((c) => c.species)).size,
    avgWeight: avg(nz(catches, 'weight_g')),
    avgLength: avg(nz(catches, 'length_cm')),
    hours,
    perHour: hours ? catches.filter((c) => c.session_id).length / hours : null,
    released: catches.filter((c) => c.released).length,
    sessions: ended.length,
    successRate: ended.length ? success / ended.length : null,
  };
}

export function perMonth(catches) {
  const months = Array.from({ length: 12 }, (_, m) => ({ m, count: 0, weight: 0 }));
  for (const c of catches) { const d = new Date(c.caught_at); months[d.getMonth()].count++; months[d.getMonth()].weight += c.weight_g || 0; }
  return months;
}
export function perYear(catches) {
  const g = groupBy(catches, (c) => new Date(c.caught_at).getFullYear());
  return Object.entries(g).sort().map(([y, list]) => ({ year: y, count: list.length, species: new Set(list.map((c) => c.species)).size, avgWeight: avg(nz(list, 'weight_g')), maxWeight: Math.max(0, ...nz(list, 'weight_g')) }));
}
export function yearMonthMatrix(catches) {
  const years = [...new Set(catches.map((c) => new Date(c.caught_at).getFullYear()))].sort();
  return Array.from({ length: 12 }, (_, m) => {
    const row = { m };
    for (const y of years) row[y] = catches.filter((c) => { const d = new Date(c.caught_at); return d.getFullYear() === y && d.getMonth() === m; }).length;
    return row;
  });
}
export function byHour(catches) {
  const h = Array.from({ length: 24 }, (_, i) => ({ h: i, count: 0 }));
  for (const c of catches) h[new Date(c.caught_at).getHours()].count++;
  return h;
}
export function timeOfDay(catches) {
  const buckets = { natt: 0, gryning: 0, formiddag: 0, eftermiddag: 0, kvall: 0 };
  for (const c of catches) {
    const h = new Date(c.caught_at).getHours();
    if (h < 4 || h >= 22) buckets.natt++; else if (h < 8) buckets.gryning++; else if (h < 12) buckets.formiddag++; else if (h < 17) buckets.eftermiddag++; else buckets.kvall++;
  }
  return buckets;
}
export const SEASONS = { vinter: [11, 0, 1], var: [2, 3, 4], sommar: [5, 6, 7], host: [8, 9, 10] };
export function biggestBySeason(catches) {
  return Object.entries(SEASONS).map(([s, months]) => {
    const list = catches.filter((c) => months.includes(new Date(c.caught_at).getMonth()));
    const best = list.reduce((m, c) => ((c.weight_g || 0) > (m?.weight_g || 0) ? c : m), null);
    return { season: s, best, count: list.length };
  });
}
export function topBy(catches, keyFn, n = 8) {
  const g = groupBy(catches, keyFn);
  return Object.entries(g).map(([k, list]) => ({ key: k, count: list.length, avgWeight: avg(nz(list, 'weight_g')), maxWeight: Math.max(0, ...nz(list, 'weight_g')), species: new Set(list.map((c) => c.species)).size }))
    .sort((a, b) => b.count - a.count).slice(0, n);
}
export const lureKey = (c) => (c.lure_brand || c.lure_model ? `${c.lure_brand || ''} ${c.lure_model || ''}`.trim() : null);
export function moonDistribution(catches) {
  const g = { ny: 0, tilltagande: 0, full: 0, avtagande: 0 };
  for (const c of catches) g[moonPhaseBucket(c.caught_at)]++;
  return g;
}
export function histogram(catches, key, step, min, max) {
  const bins = [];
  for (let x = min; x < max; x += step) bins.push({ from: x, to: x + step, label: `${x}–${x + step}`, count: 0 });
  for (const c of catches) {
    const v = c[key];
    if (v == null) continue;
    const i = Math.min(bins.length - 1, Math.max(0, Math.floor((v - min) / step)));
    bins[i].count++;
  }
  return bins;
}
export function weatherDistribution(catches) {
  const g = groupBy(catches, (c) => c.weather);
  return Object.entries(g).map(([k, l]) => ({ key: k, count: l.length })).sort((a, b) => b.count - a.count);
}
export function speciesDistribution(catches, lang) {
  const g = groupBy(catches, (c) => c.species);
  return Object.entries(g).map(([k, l]) => ({ key: k, name: speciesName(k, lang), count: l.length })).sort((a, b) => b.count - a.count);
}
export function pbTimeline(catches, species, key = 'weight') {
  const prog = progression(catches.filter((c) => c.species === species));
  return prog[key].map((p) => ({ date: new Date(p.catch.caught_at).getTime(), value: key === 'weight' ? p.catch.weight_g / 1000 : p.catch.length_cm, id: p.catch.id }));
}
export function methodStats(catches, lang) {
  return topBy(catches, (c) => c.method).map((x) => ({ ...x, name: methodName(x.key, lang) }));
}
export function gearStats(catches, gear) {
  return gear.map((g) => {
    const list = catches.filter((c) => [c.rod_id, c.reel_id, c.line_id, c.lure_id].includes(g.id));
    return { gear: g, count: list.length, species: new Set(list.map((c) => c.species)).size, maxWeight: Math.max(0, ...nz(list, 'weight_g')), avgWeight: avg(nz(list, 'weight_g')), pbs: 0 };
  }).sort((a, b) => b.count - a.count);
}
