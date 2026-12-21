import { durationH } from './format.js';
import { formatWeight, formatLength } from '../../shared/pb.js';
import { tr } from './i18n.js';

export function goalProgress(g, catches, sessions) {
  const inYear = (d) => !g.year || new Date(d).getFullYear() === Number(g.year);
  const cs = catches.filter((c) => inYear(c.caught_at) && (!g.species || c.species === g.species));
  let value = 0;
  if (g.kind === 'weight') value = Math.max(0, ...catches.filter((c) => !g.species || c.species === g.species).map((c) => c.weight_g || 0));
  else if (g.kind === 'length') value = Math.max(0, ...catches.filter((c) => !g.species || c.species === g.species).map((c) => c.length_cm || 0));
  else if (g.kind === 'count') value = cs.length;
  else if (g.kind === 'species') value = new Set(catches.filter((c) => inYear(c.caught_at)).map((c) => c.species)).size;
  else if (g.kind === 'hours') value = sessions.filter((s) => inYear(s.started_at)).reduce((a, s) => a + durationH(s.started_at, s.ended_at), 0);
  const fmt = (v) => (g.kind === 'weight' ? formatWeight(v) : g.kind === 'length' ? formatLength(v) : g.kind === 'hours' ? `${Math.round(v)} h` : Math.round(v));
  return { value, ratio: Math.min(1, value / g.target), label: `${fmt(value)} / ${fmt(g.target)}`, done: value >= g.target };
}
export const GOAL_KINDS = () => [
  ['weight', tr('Vikt (art)', 'Weight (species)')], ['length', tr('Längd (art)', 'Length (species)')], ['count', tr('Antal fångster', 'Number of catches')],
  ['species', tr('Antal arter', 'Number of species')], ['hours', tr('Fisketimmar', 'Fishing hours')],
];
