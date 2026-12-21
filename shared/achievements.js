// Achievement catalogue + evaluator. Evaluated on the server after every catch / competition
// event and mirrored in the client for progress bars.
import { progression } from './pb.js';

const kg = (c) => (c.weight_g || 0) / 1000;
const sp = (id) => (c) => c.species === id;
const hourOf = (c) => new Date(c.caught_at).getHours();
const monthOf = (c) => new Date(c.caught_at).getMonth();

export const ACHIEVEMENTS = [
  { code: 'first_catch', icon: '🎣', tier: 'bronze', xp: 50, sv: ['Första fångsten', 'Registrera din första fångst'], en: ['First catch', 'Register your first catch'], progress: (x) => [x.catches.length, 1] },
  { code: 'first_pb', icon: '🏆', tier: 'bronze', xp: 75, sv: ['Första PB', 'Slå ditt första personbästa'], en: ['First personal best', 'Beat your first personal best'], progress: (x) => [x.pbBreaks, 1] },
  { code: 'pike_100cm', icon: '📏', tier: 'gold', xp: 400, sv: ['Metersgädda', 'Fånga en gädda på 100 cm'], en: ['Metre pike', 'Catch a 100 cm pike'], progress: (x) => [Math.max(0, ...x.catches.filter(sp('gadda')).map((c) => c.length_cm || 0)), 100] },
  { code: 'pike_10kg', icon: '🐊', tier: 'gold', xp: 400, sv: ['Tiokilosgädda', 'Fånga en gädda på 10 kg'], en: ['10 kg pike', 'Catch a 10 kg pike'], progress: (x) => [Math.max(0, ...x.catches.filter(sp('gadda')).map(kg)), 10] },
  { code: 'perch_50cm', icon: '🎯', tier: 'gold', xp: 400, sv: ['Femtiocentimetersabborre', 'Fånga en abborre på 50 cm'], en: ['50 cm perch', 'Catch a 50 cm perch'], progress: (x) => [Math.max(0, ...x.catches.filter(sp('abborre')).map((c) => c.length_cm || 0)), 50] },
  { code: 'perch_2kg', icon: '💪', tier: 'gold', xp: 400, sv: ['Tvåkilosabborre', 'Fånga en abborre på 2 kg'], en: ['2 kg perch', 'Catch a 2 kg perch'], progress: (x) => [Math.max(0, ...x.catches.filter(sp('abborre')).map(kg)), 2] },
  { code: 'zander_80cm', icon: '🌙', tier: 'silver', xp: 200, sv: ['Storgös', 'Fånga en gös på 80 cm'], en: ['Big zander', 'Catch an 80 cm zander'], progress: (x) => [Math.max(0, ...x.catches.filter(sp('gos')).map((c) => c.length_cm || 0)), 80] },
  { code: 'species_5', icon: '🐠', tier: 'bronze', xp: 100, sv: ['Artjägare', '5 olika arter'], en: ['Species hunter', '5 different species'], progress: (x) => [x.speciesCount, 5] },
  { code: 'species_10', icon: '🌈', tier: 'silver', xp: 250, sv: ['Tio arter', '10 olika arter'], en: ['10 species', '10 different species'], progress: (x) => [x.speciesCount, 10] },
  { code: 'species_15', icon: '🧭', tier: 'gold', xp: 500, sv: ['Artmästare', '15 olika arter'], en: ['Species master', '15 different species'], progress: (x) => [x.speciesCount, 15] },
  { code: 'catches_10', icon: '🔟', tier: 'bronze', xp: 50, sv: ['Tio fångster', '10 registrerade fångster'], en: ['10 catches', '10 registered catches'], progress: (x) => [x.catches.length, 10] },
  { code: 'catches_100', icon: '💯', tier: 'silver', xp: 300, sv: ['Hundra fångster', '100 registrerade fångster'], en: ['100 catches', '100 registered catches'], progress: (x) => [x.catches.length, 100] },
  { code: 'catches_500', icon: '🏅', tier: 'gold', xp: 800, sv: ['Femhundra fångster', '500 registrerade fångster'], en: ['500 catches', '500 registered catches'], progress: (x) => [x.catches.length, 500] },
  { code: 'winter_angler', icon: '❄️', tier: 'silver', xp: 150, sv: ['Vinterfiskare', '10 fångster under dec–feb'], en: ['Winter angler', '10 catches in Dec–Feb'], progress: (x) => [x.catches.filter((c) => [11, 0, 1].includes(monthOf(c))).length, 10] },
  { code: 'night_angler', icon: '🌌', tier: 'silver', xp: 150, sv: ['Nattfiskare', '5 fångster mellan 22 och 04'], en: ['Night angler', '5 catches between 22:00 and 04:00'], progress: (x) => [x.catches.filter((c) => hourOf(c) >= 22 || hourOf(c) < 4).length, 5] },
  { code: 'dawn_patrol', icon: '🌅', tier: 'bronze', xp: 100, sv: ['Gryningspatrull', '5 fångster före 06'], en: ['Dawn patrol', '5 catches before 06:00'], progress: (x) => [x.catches.filter((c) => hourOf(c) >= 4 && hourOf(c) < 6).length, 5] },
  { code: 'competitor', icon: '🚩', tier: 'bronze', xp: 100, sv: ['Tävlingsfiskare', 'Delta i en tävling'], en: ['Competitor', 'Join a competition'], progress: (x) => [x.competitions, 1] },
  { code: 'competition_champion', icon: '👑', tier: 'gold', xp: 500, sv: ['Tävlingsmästare', 'Vinn en tävling'], en: ['Competition champion', 'Win a competition'], progress: (x) => [x.wins, 1] },
  { code: 'pb_breaker', icon: '🔥', tier: 'silver', xp: 300, sv: ['PB-krossare', 'Slå 10 personbästan'], en: ['PB breaker', 'Break 10 personal bests'], progress: (x) => [x.pbBreaks, 10] },
  { code: 'release_champion', icon: '🤲', tier: 'silver', xp: 250, sv: ['C&R-mästare', 'Återutsätt 50 fiskar'], en: ['Catch & release champion', 'Release 50 fish'], progress: (x) => [x.catches.filter((c) => c.released).length, 50] },
  { code: 'trip_logger', icon: '📓', tier: 'bronze', xp: 100, sv: ['Dagboksförare', 'Logga 10 fisketurer'], en: ['Trip logger', 'Log 10 fishing trips'], progress: (x) => [x.sessions, 10] },
  { code: 'gear_head', icon: '🧰', tier: 'bronze', xp: 50, sv: ['Prylnörd', 'Registrera 10 utrustningar'], en: ['Gear head', 'Register 10 pieces of gear'], progress: (x) => [x.gear, 10] },
];

export function achievementContext({ catches = [], sessions = 0, gear = 0, competitions = 0, wins = 0 }) {
  const bySpecies = {};
  for (const c of catches) (bySpecies[c.species] ||= []).push(c);
  let pbBreaks = 0;
  for (const list of Object.values(bySpecies)) {
    const p = progression(list);
    // the very first fish of a species is not a "break"; every following record is.
    pbBreaks += Math.max(0, p.weight.length - 1);
  }
  return { catches, sessions, gear, competitions, wins, pbBreaks, speciesCount: Object.keys(bySpecies).length };
}

export function evaluateAchievements(ctx) {
  return ACHIEVEMENTS.map((a) => {
    const [cur, target] = a.progress(ctx);
    const value = Number.isFinite(cur) ? cur : 0;
    return { code: a.code, value, target, done: value >= target, ratio: Math.min(1, value / target) };
  });
}

// XP & levels
export function xpFor(ctx, earnedCodes = []) {
  let xp = 0;
  for (const c of ctx.catches) xp += 10 + (c.released ? 5 : 0) + (c.media && c.media !== '[]' ? 5 : 0);
  xp += ctx.pbBreaks * 50;
  xp += ctx.sessions * 15 + ctx.competitions * 25 + ctx.wins * 200;
  for (const code of earnedCodes) xp += ACHIEVEMENTS.find((a) => a.code === code)?.xp || 0;
  return xp;
}
export const LEVEL_TITLES = {
  sv: ['Nybörjare', 'Metare', 'Kastare', 'Spinnare', 'Drillare', 'Rovfiskare', 'Storfiskare', 'Mästerfiskare', 'Sjökung', 'Legend'],
  en: ['Rookie', 'Dabbler', 'Caster', 'Spinner', 'Fighter', 'Predator hunter', 'Big game angler', 'Master angler', 'Lake king', 'Legend'],
};
export function levelFor(xp) {
  // Level n needs 150*n*(n-1)/2 xp cumulatively.
  let level = 1;
  while (150 * level * (level + 1) / 2 <= xp) level++;
  const base = 150 * (level - 1) * level / 2;
  const next = 150 * level * (level + 1) / 2;
  return { level, xp, base, next, ratio: (xp - base) / (next - base) };
}
export const levelTitle = (level, lang = 'sv') => {
  const t = LEVEL_TITLES[lang === 'en' ? 'en' : 'sv'];
  return t[Math.min(t.length - 1, Math.floor((level - 1) / 2))];
};
