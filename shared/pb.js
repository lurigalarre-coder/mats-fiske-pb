// Personal-best logic shared by the server (authoritative) and client (instant feedback offline).

const byTime = (a, b) => new Date(a.caught_at) - new Date(b.caught_at) || (a.id || 0) - (b.id || 0);

/**
 * Given all catches for one species (one user), compute the record progression.
 * Returns { weight: [{catch, prev}], length: [{catch, prev}] } where each entry was a new record at the time.
 */
export function progression(catches) {
  const sorted = [...catches].sort(byTime);
  const out = { weight: [], length: [] };
  let bw = null, bl = null;
  for (const c of sorted) {
    if (c.weight_g > 0 && (!bw || c.weight_g > bw.weight_g)) {
      out.weight.push({ catch: c, prev: bw });
      bw = c;
    }
    if (c.length_cm > 0 && (!bl || c.length_cm > bl.length_cm)) {
      out.length.push({ catch: c, prev: bl });
      bl = c;
    }
  }
  return out;
}

export const pct = (now, prev) => (prev && prev > 0 ? ((now - prev) / prev) * 100 : null);

/** Summarise PB state for a species. */
export function speciesPB(catches) {
  const prog = progression(catches);
  const wRec = prog.weight.at(-1);
  const lRec = prog.length.at(-1);
  const top10 = [...catches].filter((c) => c.weight_g > 0 || c.length_cm > 0)
    .sort((a, b) => (b.weight_g || 0) - (a.weight_g || 0) || (b.length_cm || 0) - (a.length_cm || 0))
    .slice(0, 10);
  const first = prog.weight[0]?.catch;
  return {
    count: catches.length,
    heaviest: wRec?.catch || null,
    prevHeaviest: wRec?.prev || null,
    longest: lRec?.catch || null,
    prevLongest: lRec?.prev || null,
    weightImprovement: wRec?.prev ? pct(wRec.catch.weight_g, wRec.prev.weight_g) : null,
    lengthImprovement: lRec?.prev ? pct(lRec.catch.length_cm, lRec.prev.length_cm) : null,
    totalImprovement: first && wRec ? pct(wRec.catch.weight_g, first.weight_g) : null,
    progression: prog,
    top10,
  };
}

/**
 * Detect whether `candidate` beats the existing catches (excluding itself).
 * Only counts if the candidate isn't older than the record (retro-registered old fish
 * still counts as PB if it is the heaviest ever — that's what anglers expect).
 */
export function detectPB(existing, candidate) {
  const same = existing.filter((c) => c.species === candidate.species && c.id !== candidate.id && (!candidate.client_id || c.client_id !== candidate.client_id));
  const maxW = same.reduce((m, c) => (c.weight_g > (m?.weight_g || 0) ? c : m), null);
  const maxL = same.reduce((m, c) => (c.length_cm > (m?.length_cm || 0) ? c : m), null);
  const res = { weight: null, length: null, firstOfSpecies: same.length === 0 };
  if (candidate.weight_g > 0 && (!maxW || candidate.weight_g > maxW.weight_g)) {
    res.weight = { prev: maxW ? maxW.weight_g : null, now: candidate.weight_g, prevDate: maxW?.caught_at || null, improvement: maxW ? pct(candidate.weight_g, maxW.weight_g) : null };
  }
  if (candidate.length_cm > 0 && (!maxL || candidate.length_cm > maxL.length_cm)) {
    res.length = { prev: maxL ? maxL.length_cm : null, now: candidate.length_cm, prevDate: maxL?.caught_at || null, improvement: maxL ? pct(candidate.length_cm, maxL.length_cm) : null };
  }
  res.isPB = !!(res.weight || res.length);
  return res;
}

export function formatWeight(g, unit = 'kg') {
  if (g == null || g === '' || isNaN(g)) return '–';
  if (unit === 'g' || g < 1000) return `${Math.round(g)} g`;
  return `${(g / 1000).toLocaleString('sv-SE', { minimumFractionDigits: g % 1000 ? 2 : 0, maximumFractionDigits: 2 })} kg`;
}
export const formatLength = (cm) => (cm ? `${Number(cm).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} cm` : '–');
