// "AI Fishing Assistant" engine: statistical analysis of the user's own history.
// Observations describe what HAS happened. Predictions are explicitly uncertain and never guarantee success.
import { speciesName, methodName, WEATHER } from '../../shared/species.js';
import { tr, getLang } from './i18n.js';
import { timeOfDay, moonDistribution, lureKey } from './stats.js';
import { kg, fmtNum } from './format.js';

const MONTHS = () => Array.from({ length: 12 }, (_, i) => new Date(2026, i, 1).toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'sv-SE', { month: 'long' }));
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

export function generateInsights(catches, sessions = [], { forecast } = {}) {
  const L = getLang();
  const out = [];
  if (catches.length < 5) {
    return [{ kind: 'info', icon: '🌱', text: tr('Registrera minst 5 fångster så börjar assistenten hitta mönster i din fiskehistorik.', 'Register at least 5 catches and the assistant will start finding patterns in your history.') }];
  }
  const bySp = {};
  for (const c of catches) (bySp[c.species] ||= []).push(c);
  const topSpecies = Object.entries(bySp).sort((a, b) => b[1].length - a[1].length).slice(0, 3).map(([s]) => s);

  for (const sp of topSpecies) {
    const list = bySp[sp].filter((c) => c.weight_g > 0);
    if (list.length < 5) continue;
    // month of largest fish (top quartile by weight)
    const sorted = [...list].sort((a, b) => b.weight_g - a.weight_g).slice(0, Math.max(3, Math.ceil(list.length / 4)));
    const months = {};
    for (const c of sorted) { const m = new Date(c.caught_at).getMonth(); months[m] = (months[m] || 0) + 1; }
    const [bm, bn] = Object.entries(months).sort((a, b) => b[1] - a[1])[0];
    out.push({ kind: 'observation', icon: '📅', species: sp, text: tr(`Dina största ${speciesName(sp, L).toLowerCase()} har historiskt fångats i ${MONTHS()[bm]} (${bn} av dina ${sorted.length} tyngsta).`, `Your largest ${speciesName(sp, L).toLowerCase()} have historically been caught in ${MONTHS()[bm]} (${bn} of your ${sorted.length} heaviest).`) });

    // most successful lure
    const lures = {};
    for (const c of bySp[sp]) { const k = lureKey(c); if (k) (lures[k] ||= []).push(c); }
    const bestLure = Object.entries(lures).sort((a, b) => b[1].length - a[1].length)[0];
    if (bestLure && bestLure[1].length >= 3) {
      const colors = {};
      for (const c of bestLure[1]) if (c.lure_color) colors[c.lure_color] = (colors[c.lure_color] || 0) + 1;
      const col = Object.entries(colors).sort((a, b) => b[1] - a[1])[0]?.[0];
      out.push({ kind: 'observation', icon: '🎣', species: sp, text: tr(`Ditt mest framgångsrika bete för ${speciesName(sp, L).toLowerCase()} är ${bestLure[0]}${col ? ` i färgen ${col}` : ''} – ${bestLure[1].length} fångster.`, `Your most successful ${speciesName(sp, L).toLowerCase()} lure is ${bestLure[0]}${col ? ` in ${col}` : ''} – ${bestLure[1].length} catches.`) });
    }

    // year-over-year average weight
    const thisYear = new Date().getFullYear();
    const a = list.filter((c) => new Date(c.caught_at).getFullYear() === thisYear).map((c) => c.weight_g);
    const b = list.filter((c) => new Date(c.caught_at).getFullYear() === thisYear - 1).map((c) => c.weight_g);
    if (a.length >= 3 && b.length >= 3) {
      const d = ((avg(a) - avg(b)) / avg(b)) * 100;
      out.push({ kind: 'observation', icon: d >= 0 ? '📈' : '📉', species: sp, text: tr(`Din genomsnittliga ${speciesName(sp, L).toLowerCase()}vikt har ${d >= 0 ? 'ökat' : 'minskat'} med ${Math.abs(d).toFixed(0)} % jämfört med förra året (${kg(avg(b))} → ${kg(avg(a))} kg).`, `Your average ${speciesName(sp, L).toLowerCase()} weight has ${d >= 0 ? 'increased' : 'decreased'} by ${Math.abs(d).toFixed(0)}% compared with last year (${kg(avg(b))} → ${kg(avg(a))} kg).`) });
    }
  }

  // time of day
  const tod = timeOfDay(catches);
  const names = { natt: tr('natten', 'night'), gryning: tr('gryningen', 'dawn'), formiddag: tr('förmiddagen', 'the morning'), eftermiddag: tr('eftermiddagen', 'the afternoon'), kvall: tr('kvällen', 'the evening') };
  const [bt, bc] = Object.entries(tod).sort((a, b) => b[1] - a[1])[0];
  out.push({ kind: 'observation', icon: '🕰️', text: tr(`Du registrerar flest fångster under ${names[bt]} – ${Math.round((bc / catches.length) * 100)} % av alla fångster.`, `You register the most catches during ${names[bt]} – ${Math.round((bc / catches.length) * 100)}% of all catches.`) });

  // pressure
  const withP = catches.filter((c) => c.pressure);
  if (withP.length >= 10) {
    const low = withP.filter((c) => c.pressure < 1008).length / withP.length;
    const hi = withP.filter((c) => c.pressure > 1020).length / withP.length;
    out.push({ kind: 'observation', icon: '🌡️', text: tr(`${Math.round(low * 100)} % av dina fångster med lufttryck registrerat skedde under 1008 hPa, ${Math.round(hi * 100)} % över 1020 hPa.`, `${Math.round(low * 100)}% of your catches with recorded pressure happened below 1008 hPa, ${Math.round(hi * 100)}% above 1020 hPa.`) });
  }
  // weather
  const wx = {};
  for (const c of catches) if (c.weather) wx[c.weather] = (wx[c.weather] || 0) + 1;
  const bw = Object.entries(wx).sort((a, b) => b[1] - a[1])[0];
  if (bw) { const w = WEATHER.find((x) => x.id === bw[0]); out.push({ kind: 'observation', icon: w?.icon || '☁️', text: tr(`Vanligaste vädret vid dina fångster: ${w?.sv.toLowerCase()} (${bw[1]} fångster).`, `Most common weather for your catches: ${w?.en.toLowerCase()} (${bw[1]} catches).`) }); }
  // moon
  const moon = moonDistribution(catches);
  const mn = { ny: tr('nymåne', 'new moon'), tilltagande: tr('tilltagande måne', 'waxing moon'), full: tr('fullmåne', 'full moon'), avtagande: tr('avtagande måne', 'waning moon') };
  // normalise by phase length (new & full ≈ 12.5 % each of the cycle, waxing/waning ≈ 37.5 %)
  const norm = { ny: moon.ny / 0.125, full: moon.full / 0.125, tilltagande: moon.tilltagande / 0.375, avtagande: moon.avtagande / 0.375 };
  const [bmn] = Object.entries(norm).sort((a, b) => b[1] - a[1])[0];
  out.push({ kind: 'observation', icon: '🌙', text: tr(`Justerat för fasens längd har du fått relativt flest fiskar vid ${mn[bmn]}.`, `Adjusted for phase length, you have caught relatively most fish around the ${mn[bmn]}.`) });
  // waters
  const waters = {};
  for (const c of catches) if (c.water_name) waters[c.water_name] = (waters[c.water_name] || 0) + 1;
  const bwtr = Object.entries(waters).sort((a, b) => b[1] - a[1])[0];
  if (bwtr) out.push({ kind: 'observation', icon: '📍', text: tr(`${bwtr[0]} är ditt mest produktiva vatten med ${bwtr[1]} fångster.`, `${bwtr[0]} is your most productive water with ${bwtr[1]} catches.`) });
  // sessions
  const ended = sessions.filter((s) => s.ended_at);
  if (ended.length >= 5) {
    const zero = ended.filter((s) => !s.catch_count).length;
    out.push({ kind: 'observation', icon: '📓', text: tr(`${Math.round(((ended.length - zero) / ended.length) * 100)} % av dina loggade fisketurer gav minst en fisk.`, `${Math.round(((ended.length - zero) / ended.length) * 100)}% of your logged trips produced at least one fish.`) });
  }
  // release rate
  const rel = catches.filter((c) => c.released).length;
  out.push({ kind: 'observation', icon: '🤲', text: tr(`Du har återutsatt ${rel} av ${catches.length} fiskar (${Math.round((rel / catches.length) * 100)} %).`, `You have released ${rel} of ${catches.length} fish (${Math.round((rel / catches.length) * 100)}%).`) });

  // ---------- predictions (clearly uncertain)
  const next = new Date(); next.setMonth(next.getMonth() + 1);
  const nm = next.getMonth();
  const inNext = catches.filter((c) => new Date(c.caught_at).getMonth() === nm);
  if (inNext.length) {
    const spc = {};
    for (const c of inNext) spc[c.species] = (spc[c.species] || 0) + 1;
    const [s, n] = Object.entries(spc).sort((a, b) => b[1] - a[1])[0];
    out.push({ kind: 'prediction', icon: '🔮', text: tr(`Om dina tidigare mönster upprepar sig kan ${MONTHS()[nm]} vara en bra månad för ${speciesName(s, L).toLowerCase()} – du har ${n} fångster då tidigare år. Detta är en uppskattning, inte en garanti.`, `If your previous patterns repeat, ${MONTHS()[nm]} may be a good month for ${speciesName(s, L).toLowerCase()} – you have ${n} catches then in previous years. This is an estimate, not a guarantee.`) });
  }
  if (forecast && withP.length >= 10) {
    const near = withP.filter((c) => Math.abs(c.pressure - forecast.pressure) <= 4).length / withP.length;
    out.push({ kind: 'prediction', icon: '🧭', text: tr(`Lufttrycket just nu är ${forecast.pressure} hPa. ${Math.round(near * 100)} % av dina fångster har skett vid liknande tryck (±4 hPa). Fiskelyckan kan aldrig garanteras.`, `Current air pressure is ${forecast.pressure} hPa. ${Math.round(near * 100)}% of your catches happened at similar pressure (±4 hPa). Fishing success can never be guaranteed.`) });
  }
  const evening = catches.filter((c) => { const h = new Date(c.caught_at).getHours(); return h >= 17 && h < 22; }).length / catches.length;
  if (evening > 0.3) out.push({ kind: 'prediction', icon: '🌅', text: tr(`Baserat på din historik kan kvällspass (17–22) ge dig större chans till fisk – ${fmtNum(evening * 100)} % av dina fångster sker då.`, `Based on your history, evening sessions (17–22) may give you a better chance – ${fmtNum(evening * 100)}% of your catches happen then.`) });
  return out;
}
