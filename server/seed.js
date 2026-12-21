// Realistic Swedish demonstration data. Everything inserted here is flagged is_demo = 1
// and is shown with a DEMO badge in the UI. Run `npm run seed` to reset it.
import { db, one, all, run, tx } from './db.js';
import { hashPassword } from './auth.js';
import { DEFAULT_PRIVACY } from './access.js';
import { syncAchievements } from './services.js';
import { degToDir } from '../shared/species.js';

let seed = 20261221;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (a, b) => a + rnd() * (b - a);
const round = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;

export const DEMO_PASSWORD = 'fiskepb2026';

const WATERS = {
  malaren: { name: 'Mälaren, Västerås', lat: 59.565, lng: 16.62, region: 'Mälardalen' },
  malaren2: { name: 'Mälaren, Granfjärden', lat: 59.33, lng: 17.25, region: 'Mälardalen' },
  hjalmaren: { name: 'Hjälmaren', lat: 59.245, lng: 15.9, region: 'Örebro' },
  vanern: { name: 'Vänern, Kinneviken', lat: 58.62, lng: 13.35, region: 'Västra Götaland' },
  vattern: { name: 'Vättern, Hjo', lat: 58.3, lng: 14.32, region: 'Jönköping' },
  skargard: { name: 'Stockholms skärgård, Värmdö', lat: 59.31, lng: 18.6, region: 'Stockholm' },
  asnen: { name: 'Åsnen', lat: 56.65, lng: 14.68, region: 'Småland' },
  bolmen: { name: 'Bolmen', lat: 56.94, lng: 13.68, region: 'Småland' },
  storsjon: { name: 'Storsjön, Östersund', lat: 63.18, lng: 14.6, region: 'Jämtland' },
  morrum: { name: 'Mörrumsån', lat: 56.19, lng: 14.745, region: 'Blekinge' },
  klaralven: { name: 'Klarälven, Ekshärad', lat: 60.17, lng: 13.49, region: 'Värmland' },
  ringsjon: { name: 'Ringsjön', lat: 55.87, lng: 13.52, region: 'Skåne' },
  roxen: { name: 'Roxen', lat: 58.5, lng: 15.6, region: 'Östergötland' },
  siljan: { name: 'Siljan, Rättvik', lat: 60.88, lng: 15.08, region: 'Dalarna' },
  dalalven: { name: 'Dalälven, Älvkarleby', lat: 60.57, lng: 17.44, region: 'Uppland' },
  put: { name: 'Lilla Ullevi Put & Take', lat: 59.69, lng: 16.79, region: 'Mälardalen' },
};

// species, length range, weight coefficient (g = a·L³), months, waters, methods, lures
const PROFILES = {
  gadda: { L: [48, 112], a: 0.0078, months: [3, 4, 5, 8, 9, 10, 11], waters: ['malaren', 'malaren2', 'hjalmaren', 'skargard', 'asnen', 'bolmen'], methods: ['jerk', 'spinn', 'trolling', 'jigg', 'dodfisk'],
    lures: [['Strike Pro', 'Buster Jerk', 'Firetiger', '15 cm'], ['Westin', 'Swim Glidebait', 'Baltic Herring', '12 cm'], ['Svartzonker', 'McRubber', 'Natural Perch', '17 cm'], ['Savage Gear', '4D Line Thru Pike', 'Pike', '20 cm'], ['Salmo', 'Slider', 'Real Perch', '12 cm'], ['Fox Rage', 'Replicant', 'UV Motoroil', '18 cm']] },
  abborre: { L: [21, 47], a: 0.0152, months: [5, 6, 7, 8, 9, 10, 11, 0, 1, 2], waters: ['malaren', 'malaren2', 'hjalmaren', 'skargard', 'asnen', 'roxen'], methods: ['jigg', 'dragrorde', 'spinn', 'vertikal', 'pimpel'],
    lures: [['Berkley', 'PowerBait Ripple Shad', 'Motoroil', '7 cm'], ['Westin', 'ShadTeez', 'Natural Perch', '9 cm'], ['Abu Garcia', 'Droppen', 'Silver/Röd', '12 g'], ['Kinetic', 'Sling Shad', 'Brown Craw', '7.5 cm'], ['Nils Master', 'Balanspirk', 'Abborre', '5 cm'], ['Savage Gear', 'Craw', 'Motoroil UV', '10 cm']] },
  gos: { L: [42, 83], a: 0.0094, months: [5, 6, 7, 8, 9, 10], waters: ['malaren', 'malaren2', 'hjalmaren', 'roxen', 'bolmen'], methods: ['trolling', 'jigg', 'vertikal'],
    lures: [['Rapala', 'Shad Rap SR7', 'Firetiger', '7 cm'], ['Rapala', 'Tail Dancer', 'Silver Flash', '9 cm'], ['Westin', 'ShadTeez', 'Pink Pearl', '12 cm'], ['Fox Rage', 'Slick Shad', 'UV Lemon Tiger', '11 cm']] },
  oring: { L: [32, 72], a: 0.0118, months: [3, 4, 5, 8, 9], waters: ['vattern', 'siljan', 'klaralven', 'dalalven'], methods: ['trolling', 'spinn', 'fluga'],
    lures: [['Abu Garcia', 'Toby', 'Silver/Blå', '18 g'], ['Rapala', 'X-Rap 10', 'Brown Trout', '10 cm'], ['Mörrums', 'Hansen Fiskeflugor', 'Svart/Gul', '#6']] },
  havsoring: { L: [38, 68], a: 0.0115, months: [2, 3, 4, 9, 10, 11], waters: ['skargard'], methods: ['spinn', 'fluga'],
    lures: [['Kinetic', 'Sölvpilen', 'Blå/Silver', '18 g'], ['Snaps', 'Snaps Draget', 'Pink/Silver', '22 g'], ['Fly', 'Pattegrisen', 'Rosa', '#6']] },
  lax: { L: [62, 104], a: 0.0108, months: [3, 4, 5, 6, 7, 8], waters: ['morrum', 'vanern', 'dalalven'], methods: ['fluga', 'spinn', 'trolling'],
    lures: [['Fly', 'Green Highlander', 'Grön/Gul', '#4'], ['Abu Garcia', 'Toby Salmo', 'Koppar', '28 g'], ['Rapala', 'Deep Tail Dancer', 'Hot Pink', '11 cm']] },
  regnbage: { L: [34, 66], a: 0.0125, months: [0, 1, 2, 3, 4, 9, 10, 11], waters: ['put'], methods: ['fluga', 'spinn', 'mete'],
    lures: [['Fly', 'Woolly Bugger', 'Olive', '#8'], ['Berkley', 'PowerBait Trout Bait', 'Chartreuse', '—'], ['Myran', 'Kroken', 'Guld', '5 g']] },
  lake: { L: [34, 67], a: 0.0068, months: [11, 0, 1, 2], waters: ['malaren', 'vattern', 'siljan'], methods: ['bottenmete', 'pimpel'], lures: [['Agn', 'Mört (död)', 'Natur', '—']] },
  roding: { L: [30, 58], a: 0.0112, months: [0, 1, 2, 3, 10, 11], waters: ['storsjon', 'vattern'], methods: ['pimpel', 'trolling'],
    lures: [['Nils Master', 'Jigger', 'Silver/Röd', '7 cm'], ['Halltorps', 'Pimpel', 'Mässing', '6 cm']] },
  harr: { L: [28, 47], a: 0.0105, months: [5, 6, 7, 8], waters: ['klaralven', 'dalalven'], methods: ['fluga', 'spinn'], lures: [['Fly', 'Klinkhamer', 'Brun', '#14'], ['Fly', 'Tjeckisk nymf', 'Olive', '#12']] },
  asp: { L: [48, 78], a: 0.0089, months: [4, 5, 6, 7], waters: ['dalalven', 'malaren', 'hjalmaren'], methods: ['spinn'], lures: [['Kinetic', 'Asp Hunter', 'Silver', '28 g'], ['Rapala', 'Skitter Walk', 'Ghost Shad', '8 cm']] },
  karp: { L: [52, 86], a: 0.021, months: [5, 6, 7, 8], waters: ['ringsjon'], methods: ['bottenmete'], lures: [['Boilie', 'Mainline Cell', 'Brun', '18 mm']] },
  braxen: { L: [38, 62], a: 0.0142, months: [5, 6, 7, 8], waters: ['malaren', 'ringsjon', 'roxen'], methods: ['bottenmete', 'mete'], lures: [['Agn', 'Majs & mask', 'Natur', '—']] },
  id: { L: [34, 58], a: 0.0122, months: [4, 5, 6], waters: ['dalalven', 'malaren'], methods: ['spinn', 'fluga'], lures: [['Mepps', 'Aglia', 'Silver', '#3']] },
  sik: { L: [28, 48], a: 0.0098, months: [9, 10, 0, 1], waters: ['storsjon', 'vattern'], methods: ['pimpel', 'mete'], lures: [['Agn', 'Fjädermygglarv', 'Natur', '—']] },
  sutare: { L: [32, 52], a: 0.0168, months: [5, 6, 7], waters: ['ringsjon', 'asnen'], methods: ['mete'], lures: [['Agn', 'Mask', 'Natur', '—']] },
  torsk: { L: [38, 82], a: 0.0095, months: [3, 4, 9, 10], waters: ['skargard'], methods: ['jigg'], lures: [['Kinetic', 'Pirk', 'Röd/Silver', '200 g']] },
  makrill: { L: [26, 40], a: 0.0062, months: [6, 7], waters: ['skargard'], methods: ['spinn'], lures: [['Paternoster', 'Makrillhäckla', 'Multi', '—']] },
};

const MONTH_AIR = [-3, -3, 0, 6, 11, 16, 19, 17, 12, 7, 2, -1];
const MONTH_WATER = [2, 2, 3, 6, 11, 17, 20, 19, 15, 10, 6, 3];
const WEATHERS = ['sol', 'halvklart', 'mulet', 'mulet', 'regn', 'duggregn', 'dimma', 'halvklart'];

function weatherFor(date, month) {
  let w = pick(WEATHERS);
  if ([11, 0, 1, 2].includes(month) && rnd() < 0.3) w = 'sno';
  return {
    air_temp: round(MONTH_AIR[month] + between(-4, 5)), water_temp: round(Math.max(0.5, MONTH_WATER[month] + between(-2, 2))),
    pressure: Math.round(between(996, 1029)), wind_speed: round(between(0.5, 9)), wind_dir: degToDir(between(0, 360)), weather: w,
  };
}

function dayInMonth(year, month) {
  const d = new Date(year, month, 1 + Math.floor(rnd() * 27));
  return d;
}

function makeCatch(userId, sp, date, { lengthBias = 0, privacy = 'hidden', visibility = 'public', sessionId = null, gearIds = {} } = {}) {
  const P = PROFILES[sp];
  const span = P.L[1] - P.L[0];
  // skewed distribution: most fish small/medium, few big ones
  const r = Math.pow(rnd(), 1.8) * (1 - lengthBias) + lengthBias * rnd();
  const L = round(P.L[0] + span * Math.min(1, r), 0);
  const W = Math.round(P.a * L ** 3 * between(0.88, 1.12) / 10) * 10;
  const wx = weatherFor(date, date.getMonth());
  const water = WATERS[pick(P.waters)];
  const lure = pick(P.lures);
  const method = pick(P.methods);
  return {
    user_id: userId, species: sp, length_cm: L, weight_g: W, girth_cm: rnd() < 0.3 ? round(L * between(0.42, 0.55), 0) : null,
    caught_at: date.toISOString(), lat: round(water.lat + between(-0.03, 0.03), 5), lng: round(water.lng + between(-0.05, 0.05), 5), water_name: water.name,
    method, lure_brand: lure[0], lure_model: lure[1], lure_color: lure[2], lure_size: lure[3], ...wx, weather_source: 'demo',
    depth_m: round(between(1, sp === 'roding' || sp === 'gos' ? 18 : 8)), released: ['gadda', 'gos', 'karp', 'harr', 'asp', 'lax', 'oring'].includes(sp) ? (rnd() < 0.85 ? 1 : 0) : (rnd() < 0.4 ? 1 : 0),
    notes: '', media: '[]', location_privacy: privacy, visibility, session_id: sessionId, is_demo: 1, ...gearIds,
  };
}

const NOTES = [
  'Hugget kom precis vid kanten av vassen när solen gick ner.', 'Tung drill i nästan fem minuter, flera rusningar under båten.',
  'Kall morgon men fisken var på hugget efter ett tryckfall.', 'Fick den på andra kastet efter att jag bytte färg.',
  'Lugnt väder, spegelblankt. Huggen kom på 6 meter.', 'Släppt tillbaka i fin kondition. Vilken fisk!',
  'Gänget hade fiskat hela dagen utan napp — sen small det.', 'Hittade ett stim på ekolodet vid grundkanten.',
];

function insert(table, row) {
  const cols = Object.keys(row);
  return Number(run(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, ...cols.map((c) => row[c] ?? null)).lastInsertRowid);
}

// The demo password is public, so on a public server the demo account must not be an admin.
const demoAdmin = () => process.env.DEMO_ADMIN === '1' || (process.env.NODE_ENV !== 'production' && process.env.DEMO_ADMIN !== '0');

export function seed_() {
  const pw = hashPassword(DEMO_PASSWORD);
  const mkUser = (u) => insert('users', { password_hash: pw, privacy: JSON.stringify({ ...DEFAULT_PRIVACY, ...(u.privacy || {}) }), is_demo: 1, ...u, privacy: undefined }) ;
  const users = {
    mats: mkUser({ email: 'mats@demo.matsfiske.se', username: 'mats_fiske', display_name: 'Mats Lindqvist', role: demoAdmin() ? 'admin' : 'user', home_region: 'Mälardalen',
      bio: 'Rovfiskejägare från Västerås. Jagar metersgäddor i Mälaren och drömmer om en 50-centimetersabborre. Catch & release när det går.',
      fav_species: JSON.stringify(['gadda', 'abborre', 'gos']), fav_methods: JSON.stringify(['jerk', 'jigg', 'trolling']) }),
    lina: mkUser({ email: 'lina@demo.matsfiske.se', username: 'lina_berg', display_name: 'Lina Berg', home_region: 'Mälardalen', bio: 'Abborrnörd med kajak. Drop shot är livet.', fav_species: JSON.stringify(['abborre', 'gos']), fav_methods: JSON.stringify(['dragrorde', 'jigg']) }),
    johan: mkUser({ email: 'johan@demo.matsfiske.se', username: 'johan_ek', display_name: 'Johan Ek', home_region: 'Västra Götaland', bio: 'Trollar Vänern från maj till oktober.', fav_species: JSON.stringify(['lax', 'oring']), fav_methods: JSON.stringify(['trolling']) }),
    sara: mkUser({ email: 'sara@demo.matsfiske.se', username: 'sara_holm', display_name: 'Sara Holm', home_region: 'Jönköping', bio: 'Flugfiske i strömmande vatten och röding på isen.', fav_species: JSON.stringify(['harr', 'roding', 'oring']), fav_methods: JSON.stringify(['fluga', 'pimpel']) }),
    erik: mkUser({ email: 'erik@demo.matsfiske.se', username: 'erik_nystrom', display_name: 'Erik Nyström', home_region: 'Jämtland', bio: 'Pimplar röding på Storsjön så fort isen bär.', fav_species: JSON.stringify(['roding', 'sik']), fav_methods: JSON.stringify(['pimpel']) }),
    anna: mkUser({ email: 'anna@demo.matsfiske.se', username: 'anna_sjoberg', display_name: 'Anna Sjöberg', home_region: 'Mälardalen', bio: 'Gädda från flytring. Stora beten, stora fiskar.', fav_species: JSON.stringify(['gadda']), fav_methods: JSON.stringify(['jerk']), privacy: { profile: 'followers' } }),
    oskar: mkUser({ email: 'oskar@demo.matsfiske.se', username: 'oskar_lund', display_name: 'Oskar Lund', home_region: 'Skåne', bio: 'Karp och sutare i Ringsjön. Tålamod är en dygd.', fav_species: JSON.stringify(['karp', 'sutare']), fav_methods: JSON.stringify(['bottenmete']) }),
  };

  // ---- Mats' gear
  const G = (type, brand, model, details = '', color = null, size = null) => insert('gear', { user_id: users.mats, type, brand, model, details, color, size, is_demo: 1 });
  const gear = {
    rodPike: G('rod', 'Westin', 'W4 Powerstrike 2nd', '7\'1" XH 40–130 g'), rodPerch: G('rod', 'Abu Garcia', 'Zenon', '7\'0" ML 5–21 g'),
    rodTroll: G('rod', 'Daiwa', 'Prorex Troll', '8\'0" 15 lb'), rodFly: G('rod', 'Sage', 'X', '9\' #6'), rodIce: G('rod', 'Rapala', 'Flatstick', '30 cm'),
    reelPike: G('reel', 'Abu Garcia', 'Revo Beast 41', 'Multirulle'), reelPerch: G('reel', 'Shimano', 'Stradic FL 2500', 'Haspel'), reelTroll: G('reel', 'Daiwa', 'Saltist LC', 'Linräknare'),
    linePike: G('line', 'PowerPro', 'Super 8 Slick', '0.32 mm flätlina'), linePerch: G('line', 'Sufix', '832 Advanced', '0.10 mm'), lineFluoro: G('line', 'Seaguar', 'Fluoro Premier', '0.40 mm tafs'),
    lure1: G('lure', 'Strike Pro', 'Buster Jerk', 'Jerkbait', 'Firetiger', '15 cm'), lure2: G('lure', 'Svartzonker', 'McRubber', 'Softbait', 'Natural Perch', '17 cm'),
    lure3: G('lure', 'Westin', 'ShadTeez', 'Softbait', 'Natural Perch', '9 cm'), lure4: G('lure', 'Berkley', 'PowerBait Ripple Shad', 'Softbait', 'Motoroil', '7 cm'),
    lure5: G('lure', 'Rapala', 'Shad Rap SR7', 'Wobbler', 'Firetiger', '7 cm'),
    boat: G('boat', 'Linder', 'Sportsman 445', 'Mercury 40 hk'), finder: G('finder', 'Garmin', 'ECHOMAP UHD2 93sv', 'LiveScope-ready'), other: G('other', 'Rapala', 'Digital våg 25 kg', 'Kalibrerad 2026'),
  };
  const lureMap = { 'Buster Jerk': gear.lure1, McRubber: gear.lure2, ShadTeez: gear.lure3, 'PowerBait Ripple Shad': gear.lure4, 'Shad Rap SR7': gear.lure5 };
  const gearFor = (c) => {
    const pike = ['gadda', 'gos', 'asp'].includes(c.species);
    const troll = c.method === 'trolling';
    return {
      rod_id: c.method === 'fluga' ? gear.rodFly : c.method === 'pimpel' ? gear.rodIce : troll ? gear.rodTroll : pike ? gear.rodPike : gear.rodPerch,
      reel_id: troll ? gear.reelTroll : pike ? gear.reelPike : gear.reelPerch,
      line_id: pike ? gear.linePike : gear.linePerch, lure_id: lureMap[c.lure_model] || null,
    };
  };

  // ---- Mats' catches 2024–2026 grouped into fishing sessions
  const matsPlan = [ // [species, count per year]
    ['gadda', 22], ['abborre', 30], ['gos', 10], ['oring', 3], ['lax', 1], ['regnbage', 4], ['lake', 2], ['roding', 2], ['harr', 3], ['asp', 3], ['braxen', 2], ['karp', 1], ['id', 2], ['sik', 1], ['havsoring', 2], ['torsk', 2],
  ];
  const companions = ['Lina', 'Johan', 'Pappa', 'Anna', 'Erik', ''];
  const now = new Date('2026-12-21T12:00:00Z');
  for (const year of [2024, 2025, 2026]) {
    const trips = {};
    for (const [sp, n] of matsPlan) {
      const count = Math.round(n * (year === 2024 ? 0.75 : year === 2025 ? 0.9 : 1));
      for (let i = 0; i < count; i++) {
        const month = pick(PROFILES[sp].months);
        let d = dayInMonth(year, month);
        if (d > now) continue;
        // evenings and dawns are more productive in Mats' history
        const hour = rnd() < 0.45 ? Math.floor(between(17, 22)) : rnd() < 0.5 ? Math.floor(between(5, 9)) : Math.floor(between(9, 17));
        d.setHours(hour, Math.floor(rnd() * 60));
        const key = d.toISOString().slice(0, 10);
        trips[key] ||= { date: new Date(d), catches: [] };
        trips[key].catches.push({ sp, d });
      }
    }
    for (const [key, t] of Object.entries(trips)) {
      const hours = t.catches.map((c) => c.d.getHours());
      const start = new Date(t.date); start.setHours(Math.max(0, Math.min(...hours) - 2), 0);
      const end = new Date(t.date); end.setHours(Math.min(23, Math.max(...hours) + 1), 30);
      const firstSp = t.catches[0].sp;
      const water = WATERS[pick(PROFILES[firstSp].waters)];
      const sid = insert('sessions', { user_id: users.mats, started_at: start.toISOString(), ended_at: end.toISOString(), water_name: water.name, lat: water.lat, lng: water.lng,
        companions: pick(companions), gear_ids: '[]', weather: JSON.stringify(weatherFor(start, start.getMonth())), notes: pick(['Bra dag på sjön.', 'Fisken stod djupt idag.', 'Blåsigt men värt det.', '']), media: '[]', is_demo: 1 });
      for (const { sp, d } of t.catches) {
        const c = makeCatch(users.mats, sp, d, { lengthBias: year === 2026 ? 0.25 : year === 2025 ? 0.12 : 0, privacy: pick(['hidden', 'hidden', 'approx', 'exact']), visibility: pick(['public', 'public', 'followers']), sessionId: sid });
        c.water_name = water.name; c.lat = round(water.lat + between(-0.03, 0.03), 5); c.lng = round(water.lng + between(-0.05, 0.05), 5);
        if (rnd() < 0.35) c.notes = pick(NOTES);
        Object.assign(c, gearFor(c));
        insert('catches', c);
      }
    }
    // blank sessions (no fish) — they count for success rate
    for (let i = 0; i < 8; i++) {
      const d = dayInMonth(year, pick([2, 4, 6, 9, 10, 11]));
      if (d > now) continue;
      d.setHours(6);
      const e = new Date(d); e.setHours(10);
      const w = pick(Object.values(WATERS));
      insert('sessions', { user_id: users.mats, started_at: d.toISOString(), ended_at: e.toISOString(), water_name: w.name, lat: w.lat, lng: w.lng, companions: '', gear_ids: '[]', weather: JSON.stringify(weatherFor(d, d.getMonth())), notes: 'Nollat. Nästa gång!', media: '[]', is_demo: 1 });
    }
  }
  // Signature fish: the October 2026 metre pike — the profile's headline PB.
  const pbSession = insert('sessions', { user_id: users.mats, started_at: '2026-10-17T13:00:00.000Z', ended_at: '2026-10-17T18:30:00.000Z', water_name: WATERS.malaren.name, lat: WATERS.malaren.lat, lng: WATERS.malaren.lng, companions: 'Lina', gear_ids: JSON.stringify([gear.rodPike, gear.reelPike, gear.boat]), weather: JSON.stringify({ air_temp: 8.5, pressure: 1004, wind_speed: 5.2, wind_dir: 'SV', weather: 'mulet' }), notes: 'Dagen då metersgäddan kom. Fallande tryck, mulet, perfekt.', media: '[]', is_demo: 1 });
  insert('catches', { user_id: users.mats, species: 'gadda', length_cm: 112, weight_g: 11420, girth_cm: 54, caught_at: '2026-10-17T16:42:00.000Z', lat: 59.571, lng: 16.588, water_name: WATERS.malaren.name,
    method: 'jerk', lure_brand: 'Svartzonker', lure_model: 'McRubber', lure_color: 'Natural Perch', lure_size: '17 cm', water_temp: 10.2, air_temp: 8.5, wind_dir: 'SV', wind_speed: 5.2, pressure: 1004, weather: 'mulet', weather_source: 'demo',
    depth_m: 4.5, released: 1, notes: 'Livets fisk. 112 cm och 11,42 kg. Hugget kom i ett av sista kasten mot grundkanten vid Ängsö. Lina håvade. Släppt tillbaka efter snabb vägning och bild.', media: '[]',
    location_privacy: 'approx', visibility: 'public', session_id: pbSession, is_demo: 1, rod_id: gear.rodPike, reel_id: gear.reelPike, line_id: gear.linePike, lure_id: gear.lure2 });
  // Recent perch PB
  insert('catches', { user_id: users.mats, species: 'abborre', length_cm: 47.5, weight_g: 1640, caught_at: '2026-11-08T14:10:00.000Z', lat: 59.43, lng: 16.95, water_name: WATERS.malaren.name, method: 'jigg', lure_brand: 'Westin', lure_model: 'ShadTeez', lure_color: 'Natural Perch', lure_size: '9 cm',
    water_temp: 6.1, air_temp: 3, wind_dir: 'V', wind_speed: 3, pressure: 1018, weather: 'halvklart', weather_source: 'demo', depth_m: 9, released: 1, notes: 'Ny PB! Stod i ett stim på 9 meter.', media: '[]', location_privacy: 'hidden', visibility: 'public', is_demo: 1, rod_id: gear.rodPerch, reel_id: gear.reelPerch, line_id: gear.linePerch, lure_id: gear.lure3 });

  // ---- other anglers' catches
  const others = { lina: ['abborre', 'abborre', 'gos', 'gadda'], johan: ['lax', 'oring', 'gadda'], sara: ['harr', 'roding', 'oring', 'regnbage'], erik: ['roding', 'sik', 'abborre', 'lake'], anna: ['gadda', 'gadda', 'abborre'], oskar: ['karp', 'sutare', 'braxen', 'gadda'] };
  for (const [name, sps] of Object.entries(others)) {
    for (let i = 0; i < 45; i++) {
      const sp = pick(sps);
      const year = pick([2025, 2026, 2026]);
      const d = dayInMonth(year, pick(PROFILES[sp].months));
      if (d > now) continue;
      d.setHours(Math.floor(between(5, 22)), Math.floor(rnd() * 60));
      const c = makeCatch(users[name], sp, d, { lengthBias: 0.1, privacy: pick(['hidden', 'approx']), visibility: pick(['public', 'public', 'followers']) });
      if (rnd() < 0.3) c.notes = pick(NOTES);
      insert('catches', c);
    }
  }

  // ---- follows
  for (const [a, b] of [['mats', 'lina'], ['mats', 'johan'], ['mats', 'sara'], ['mats', 'erik'], ['lina', 'mats'], ['johan', 'mats'], ['sara', 'mats'], ['anna', 'mats'], ['erik', 'mats'], ['lina', 'johan'], ['oskar', 'mats'], ['mats', 'anna']]) {
    run('INSERT OR IGNORE INTO follows (follower_id, followee_id) VALUES (?, ?)', users[a], users[b]);
  }

  // ---- likes & comments on Mats' big catches
  const bigOnes = all('SELECT id FROM catches WHERE user_id = ? AND visibility = ? ORDER BY weight_g DESC LIMIT 8', users.mats, 'public');
  const COMMENTS = ['Vilket monster! 🔥', 'Grattis till nytt PB!', 'Snyggt fångat, vilket bete?', 'Den där färgen är magisk i Mälaren.', 'Respekt för släppet 👏', 'Nu måste vi ut igen!'];
  for (const { id } of bigOnes) {
    for (const u of ['lina', 'johan', 'sara', 'erik', 'anna']) if (rnd() < 0.7) run('INSERT OR IGNORE INTO likes (user_id, catch_id) VALUES (?, ?)', users[u], id);
    for (let k = 0; k < 2; k++) if (rnd() < 0.7) insert('comments', { catch_id: id, user_id: users[pick(['lina', 'johan', 'sara', 'anna'])], body: pick(COMMENTS) });
  }

  // ---- competitions
  const comp = (o) => insert('competitions', { is_demo: 1, visibility: 'public', photo_required: 0, invite_code: Math.random().toString(36).slice(2, 10), source: 'user', ...o, species: JSON.stringify(o.species || []) });
  const C = {
    pimpelHj: comp({ title: 'Hjälmarens Vinterpimpel', owner_id: users.lina, start_at: '2027-01-24T07:00:00Z', end_at: '2027-01-24T13:00:00Z', location_name: 'Hjälmaren, Kvismaren', region: 'Örebro', lat: 59.22, lng: 15.42, species: ['abborre', 'gos', 'mort'], entry_fee: 150, format: 'individual', venue: 'ice', mode: 'physical', scoring: 'total_weight', organiser_name: 'Örebro Sportfiskeklubb (demo)', organiser_contact: 'pimpel@demo.example', description: 'Traditionell pimpeltävling på Hjälmarens is. Säker is krävs — tävlingen ställs in vid osäkra förhållanden.', rules: '• Endast pimpelspö och ett krok/bete per spö\n• Fångsten vägs vid invägningen kl 13:15\n• Isdubbar och flytoverall obligatoriskt\n• Minsta avstånd 10 m mellan deltagare', prizes: '1:a 3 000 kr presentkort\n2:a 1 500 kr\n3:a 750 kr\nStörsta abborre: Isborr', max_participants: 150 }),
    rodStor: comp({ title: 'Storsjöpimpeln 2027', owner_id: users.erik, start_at: '2027-02-14T08:00:00Z', end_at: '2027-02-14T14:00:00Z', location_name: 'Storsjön, Frösön', region: 'Jämtland', lat: 63.18, lng: 14.55, species: ['roding', 'sik', 'abborre'], entry_fee: 200, venue: 'ice', scoring: 'total_weight', organiser_name: 'Jämtlands Pimpelförening (demo)', description: 'Rödingpimpel med utsikt över fjällen.', rules: 'Max två spön per deltagare. Vägning av total fångstvikt.', prizes: 'Presentkort och pokaler till topp 10.' }),
    morrum: comp({ title: 'Mörrums Laxpremiär – Största lax', owner_id: users.johan, start_at: '2027-04-01T05:00:00Z', end_at: '2027-04-07T20:00:00Z', location_name: 'Mörrumsån', region: 'Blekinge', lat: 56.19, lng: 14.745, species: ['lax', 'havsoring'], entry_fee: 0, venue: 'shore', catch_release: 1, scoring: 'biggest_length', photo_required: 1, manual_approval: 1, organiser_name: 'Mörrums Kronolaxfiske (demo)', description: 'Premiärveckan. Störst lax på längd vinner. Fiskekort krävs separat.', rules: 'Mät på mätmatta, fotografera fisken på mattan. Endast C&R.', prizes: 'Handgjort laxspö' }),
    vanern: comp({ title: 'Vänern Trolling Cup', owner_id: users.johan, start_at: '2027-05-22T04:00:00Z', end_at: '2027-05-23T16:00:00Z', location_name: 'Vänern, Hammarö', region: 'Värmland', lat: 59.3, lng: 13.5, species: ['lax', 'oring'], entry_fee: 1200, format: 'team', venue: 'boat', scoring: 'best3', organiser_name: 'Vänerns Trollingklubb (demo)', description: 'Lagtävling i trolling, max 3 personer per båt.', rules: 'Tre tyngsta fiskarna per lag räknas. Max 12 spön per båt.', prizes: '1:a 20 000 kr' }),
    roxen: comp({ title: 'Roxen Gösjakt', owner_id: users.lina, start_at: '2027-06-12T16:00:00Z', end_at: '2027-06-13T04:00:00Z', location_name: 'Roxen, Sättuna', region: 'Östergötland', lat: 58.5, lng: 15.6, species: ['gos'], min_length_cm: 45, entry_fee: 600, format: 'team', venue: 'boat', scoring: 'total_length', catch_release: 1, organiser_name: 'Linköpings Gösklubb (demo)', description: 'Nattlig gösjakt. Total längd av alla gösar över 45 cm.', rules: 'Gösar under 45 cm räknas inte. Fotografera på mätbräda.', prizes: 'Ekolod till vinnande lag' }),
    kajak: comp({ title: 'Kajakabborren Mälaren', owner_id: users.lina, start_at: '2027-08-21T05:00:00Z', end_at: '2027-08-21T15:00:00Z', location_name: 'Mälaren, Västerås', region: 'Mälardalen', lat: 59.58, lng: 16.55, species: ['abborre'], entry_fee: 250, venue: 'kayak', catch_release: 1, scoring: 'best5', photo_required: 1, organiser_name: 'Lina Berg (demo)', description: 'Catch & release-tävling från kajak. Fem längsta abborrarna.', rules: 'Flytväst obligatoriskt. Mät på godkänd mätmatta.', prizes: 'Kajakpaket och beten' }),
    digital: comp({ title: 'PB-ligan 2027 – Årets gädda', owner_id: users.mats, start_at: '2027-01-01T00:00:00Z', end_at: '2027-12-31T23:59:00Z', location_name: 'Hela Sverige', region: 'Sverige', species: ['gadda'], mode: 'digital', venue: 'mixed', catch_release: 1, scoring: 'best3', photo_required: 1, organiser_name: 'Mats Fiske PB (demo)', description: 'Digital helårsliga — registrera dina gäddor med foto i appen. Tre tyngsta räknas.', rules: 'Fångsten måste registreras inom 48 h med foto på våg eller mätmatta. Manuell granskning.', prizes: 'Årets gäddfiskare + märke', manual_approval: 1 }),
    skargard: comp({ title: 'Skärgårdens Gäddcup', owner_id: users.anna, start_at: '2027-04-17T05:00:00Z', end_at: '2027-04-17T16:00:00Z', location_name: 'Värmdö, Stockholms skärgård', region: 'Stockholm', lat: 59.31, lng: 18.6, species: ['gadda'], entry_fee: 800, format: 'team', venue: 'boat', catch_release: 1, scoring: 'biggest_length', organiser_name: 'Skärgårdsgäddan (demo)', description: 'Vårens stora gäddtävling i skärgården. Observera fredningstider.', rules: 'Endast C&R. Längsta gäddan vinner.', prizes: 'Båtmotor 9,9 hk' }),
    bolmen: comp({ title: 'Bolmen Gös & Gädda', owner_id: users.oskar, start_at: '2027-09-11T06:00:00Z', end_at: '2027-09-11T16:00:00Z', location_name: 'Bolmen, Bolmsö', region: 'Småland', lat: 56.95, lng: 13.68, species: ['gos', 'gadda'], entry_fee: 500, venue: 'boat', scoring: 'biggest', organiser_name: 'Bolmens FVO (demo)', description: 'Höstklassiker i Smålands största sjö.' }),
    karp: comp({ title: 'Ringsjöns Karphelg (48 h)', owner_id: users.oskar, start_at: '2027-07-02T16:00:00Z', end_at: '2027-07-04T16:00:00Z', location_name: 'Ringsjön, Höör', region: 'Skåne', lat: 55.87, lng: 13.52, species: ['karp'], entry_fee: 400, format: 'team', venue: 'shore', catch_release: 1, scoring: 'total_weight', organiser_name: 'Skånes Karpfiskare (demo)', description: '48 timmars karpmaraton, tvåmannalag.' }),
    // Past competitions with results
    hostgadda: comp({ title: 'Höstgäddan Mälaren 2026', owner_id: users.lina, start_at: '2026-10-17T05:00:00Z', end_at: '2026-10-17T19:00:00Z', location_name: 'Mälaren, Västerås', region: 'Mälardalen', lat: 59.565, lng: 16.62, species: ['gadda'], entry_fee: 300, venue: 'boat', scoring: 'biggest', catch_release: 1, finalized: 1, organiser_name: 'Västerås Rovfiskeklubb (demo)', description: 'Höstens gäddtävling. Tyngsta gäddan vinner.', prizes: 'Pokal + 5 000 kr' }),
    abborrkamp: comp({ title: 'Abborrkampen Västerås 2026', owner_id: users.mats, start_at: '2026-09-05T05:00:00Z', end_at: '2026-09-05T15:00:00Z', location_name: 'Mälaren, Västerås', region: 'Mälardalen', lat: 59.58, lng: 16.5, species: ['abborre'], entry_fee: 200, venue: 'mixed', scoring: 'best5', finalized: 1, organiser_name: 'Mats Lindqvist (demo)' }),
    // Ongoing private weekend competition among friends
    helg: comp({ title: 'Helgkampen – Julfisket', owner_id: users.mats, visibility: 'private', start_at: '2026-12-19T06:00:00Z', end_at: '2026-12-23T20:00:00Z', location_name: 'Valfritt vatten', region: 'Mälardalen', lat: 59.6, lng: 16.55, species: ['gadda', 'abborre', 'gos'], venue: 'mixed', scoring: 'total_length', mode: 'digital', organiser_name: 'Mats Lindqvist (demo)', description: 'Kompisligan inför jul. Förloraren bjuder på glögg.', rules: 'Total längd på alla gäddor, abborrar och gösar. Bild krävs.', prizes: 'Äran + glögg' }),
  };
  const join = (c, u, team = null) => run('INSERT OR IGNORE INTO comp_participants (comp_id, user_id, team_id) VALUES (?, ?, ?)', c, users[u], team);
  for (const u of ['mats', 'lina', 'anna', 'johan']) join(C.hostgadda, u);
  for (const u of ['mats', 'lina', 'erik']) join(C.abborrkamp, u);
  for (const u of ['mats', 'lina', 'johan', 'anna']) join(C.helg, u);
  for (const u of ['lina', 'erik', 'sara']) join(C.pimpelHj, u);
  for (const u of ['erik', 'sara']) join(C.rodStor, u);
  for (const u of ['mats', 'anna', 'lina', 'johan']) join(C.digital, u);
  const tA = insert('comp_teams', { comp_id: C.skargard, name: 'Gäddgänget' }); const tB = insert('comp_teams', { comp_id: C.skargard, name: 'Värmdö Vikings' });
  join(C.skargard, 'anna', tA); join(C.skargard, 'mats', tA); join(C.skargard, 'johan', tB);

  const addEntry = (compId, uname, sp, when, len, w) => {
    const cid = insert('catches', { user_id: users[uname], species: sp, length_cm: len, weight_g: w, caught_at: when, water_name: WATERS.malaren.name, lat: WATERS.malaren.lat, lng: WATERS.malaren.lng,
      method: 'jerk', released: 1, media: '[]', location_privacy: 'approx', visibility: 'public', is_demo: 1, notes: 'Tävlingsfisk', weather_source: 'demo' });
    insert('comp_entries', { comp_id: compId, user_id: users[uname], catch_id: cid, status: 'approved' });
    return cid;
  };
  // Mats' metre pike was caught during Höstgäddan → he won.
  const matsPike = one('SELECT id FROM catches WHERE user_id = ? AND length_cm = 112', users.mats).id;
  insert('comp_entries', { comp_id: C.hostgadda, user_id: users.mats, catch_id: matsPike, status: 'approved' });
  addEntry(C.hostgadda, 'lina', 'gadda', '2026-10-17T11:20:00Z', 94, 7350);
  addEntry(C.hostgadda, 'anna', 'gadda', '2026-10-17T09:05:00Z', 101, 8900);
  addEntry(C.hostgadda, 'johan', 'gadda', '2026-10-17T14:45:00Z', 78, 3950);
  for (const [u, lens] of [['mats', [38, 36, 35, 33, 31]], ['lina', [41, 37, 34, 30, 29]], ['erik', [33, 31, 28]]]) lens.forEach((l, i) => addEntry(C.abborrkamp, u, 'abborre', `2026-09-05T${String(7 + i).padStart(2, '0')}:15:00Z`, l, Math.round(0.0152 * l ** 3)));
  addEntry(C.helg, 'mats', 'gadda', '2026-12-19T10:20:00Z', 86, 5100);
  addEntry(C.helg, 'mats', 'abborre', '2026-12-20T13:05:00Z', 38, 820);
  addEntry(C.helg, 'lina', 'abborre', '2026-12-19T09:40:00Z', 42, 1080);
  addEntry(C.helg, 'lina', 'abborre', '2026-12-20T09:10:00Z', 36, 690);
  addEntry(C.helg, 'lina', 'gos', '2026-12-20T15:30:00Z', 64, 2300);
  addEntry(C.helg, 'johan', 'gadda', '2026-12-20T12:00:00Z', 73, 3100);
  // A pending entry so the organiser can try manual approval
  const pend = insert('catches', { user_id: users.anna, species: 'gadda', length_cm: 91, weight_g: 6400, caught_at: '2026-12-21T09:30:00Z', water_name: 'Mälaren', released: 1, media: '[]', location_privacy: 'hidden', visibility: 'public', is_demo: 1, weather_source: 'demo' });
  join(C.helg, 'anna');
  insert('comp_entries', { comp_id: C.helg, user_id: users.anna, catch_id: pend, status: 'pending' });

  // ---- groups
  const grp = (o) => insert('groups', { is_demo: 1, invite_code: Math.random().toString(36).slice(2, 10), ...o });
  const g1 = grp({ name: 'Mälarens Rovfiskare', description: 'Lokal community för gädda, gös och abborre i Mälaren.', region: 'Mälardalen', kind: 'local', private: 0, owner_id: users.lina });
  const g2 = grp({ name: 'Helgfiskarna', description: 'Privat grupp för gänget. Planering, skryt och bilder.', region: 'Mälardalen', kind: 'group', private: 1, owner_id: users.mats });
  const g3 = grp({ name: 'Vätternfiskare', description: 'Röding, öring och lax i Vättern.', region: 'Jönköping', kind: 'local', private: 0, owner_id: users.sara });
  const g4 = grp({ name: 'Flugfiske Norrland', description: 'Harr och öring i norrländska älvar.', region: 'Jämtland', kind: 'group', private: 0, owner_id: users.erik });
  const g5 = grp({ name: 'Skånes Karpfiskare', description: 'Karp, sutare och braxen i södra Sverige.', region: 'Skåne', kind: 'local', private: 0, owner_id: users.oskar });
  const mem = (g, u, role = 'member') => run('INSERT OR IGNORE INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)', g, users[u], role);
  mem(g1, 'lina', 'owner'); mem(g1, 'mats'); mem(g1, 'anna');
  mem(g2, 'mats', 'owner'); mem(g2, 'lina'); mem(g2, 'johan'); mem(g2, 'anna');
  mem(g3, 'sara', 'owner'); mem(g3, 'johan'); mem(g4, 'erik', 'owner'); mem(g4, 'sara'); mem(g5, 'oskar', 'owner');
  const post = (g, u, body, at) => insert('group_posts', { group_id: g, user_id: users[u], body, created_at: at });
  post(g1, 'lina', 'Isen har lagt sig i Kvicksundsviken, men inte säker än. Vänta minst en vecka!', '2026-12-18 09:12:00');
  post(g1, 'anna', 'Gäddorna stod grunt vid Ängsö i helgen. Fick tre på jerk.', '2026-12-15 17:40:00');
  post(g2, 'mats', 'Helgkampen är igång! Kom ihåg bild på mätmatta 📏', '2026-12-19 06:05:00');
  post(g2, 'johan', 'Jag har en 73:a inne. Lina, du ligger illa till 😎', '2026-12-20 12:10:00');
  post(g2, 'lina', 'Gösen på 64 säger något annat… 😏', '2026-12-20 15:45:00');
  post(g3, 'sara', 'Rödingen har börjat gå grunt utanför Hjo.', '2026-12-10 08:00:00');

  // ---- monthly challenges
  for (const ch of [
    { month: '2026-12', title_sv: 'Decemberabborren', title_en: 'December perch', desc_sv: 'Längsta abborren i december vinner.', desc_en: 'Longest perch in December wins.', species: 'abborre', metric: 'longest' },
    { month: '2027-01', title_sv: 'Vinterns artjakt', title_en: 'Winter species hunt', desc_sv: 'Flest arter under januari.', desc_en: 'Most species during January.', species: null, metric: 'species' },
    { month: '2027-02', title_sv: 'Pimpelmånaden', title_en: 'Ice-jigging month', desc_sv: 'Flest registrerade fångster i februari.', desc_en: 'Most registered catches in February.', species: null, metric: 'count' },
  ]) insert('challenges', { ...ch, is_demo: 1 });

  // ---- POIs and saved spots
  const spot = (o) => insert('spots', { is_demo: 1, privacy: 'public', notes: '', ...o });
  spot({ kind: 'ramp', name: 'Båtramp Lögarängen (demo)', lat: 59.6055, lng: 16.5530, notes: 'Bred ramp, parkering för trailer.' });
  spot({ kind: 'ramp', name: 'Båtramp Hjulsta (demo)', lat: 59.5305, lng: 17.0150 });
  spot({ kind: 'ramp', name: 'Båtramp Kvicksund (demo)', lat: 59.4520, lng: 16.3200 });
  spot({ kind: 'ramp', name: 'Båtramp Hjo hamn (demo)', lat: 58.3050, lng: 14.2900 });
  spot({ kind: 'shop', name: 'Fiskeboden Västerås (demo)', lat: 59.6110, lng: 16.5450, notes: 'Exempelbutik för demonstration.' });
  spot({ kind: 'shop', name: 'Sportfiske Östersund (demo)', lat: 63.1770, lng: 14.6400, notes: 'Exempelbutik för demonstration.' });
  spot({ kind: 'shop', name: 'Kustfiske Värmdö (demo)', lat: 59.3150, lng: 18.4000, notes: 'Exempelbutik för demonstration.' });
  for (const k of ['malaren', 'hjalmaren', 'vanern', 'vattern']) spot({ kind: 'permit', name: `Fritt handredskapsfiske – ${WATERS[k].name.split(',')[0]}`, lat: WATERS[k].lat + 0.05, lng: WATERS[k].lng + 0.05, url: 'https://www.havochvatten.se/fiske-och-handel/regler-och-fiskeforvaltning.html', notes: 'Fritt fiske med handredskap i de stora sjöarna och längs kusten. Kontrollera alltid lokala fredningstider och regler.' });
  for (const k of ['morrum', 'klaralven', 'storsjon', 'put', 'ringsjon', 'roxen']) spot({ kind: 'permit', name: `Fiskekort – ${WATERS[k].name.split(',')[0]}`, lat: WATERS[k].lat + 0.02, lng: WATERS[k].lng + 0.02, url: 'https://www.ifiske.se', notes: 'Fiskekort krävs. Köp via fiskevårdsområdet eller iFiske.' });
  for (const w of Object.values(WATERS)) spot({ kind: 'water', name: w.name, lat: w.lat, lng: w.lng, notes: w.region });
  spot({ user_id: users.mats, kind: 'spot', name: 'Ängsö grundkant', lat: 59.571, lng: 16.588, privacy: 'private', notes: 'Metersgäddans plats. Bäst i oktober på fallande tryck.' });
  spot({ user_id: users.mats, kind: 'spot', name: 'Abborrberget 9 m', lat: 59.43, lng: 16.95, privacy: 'private', notes: 'Stim på 8–10 m nov–dec.' });
  spot({ user_id: users.mats, kind: 'spot', name: 'Gösgropen Granfjärden', lat: 59.335, lng: 17.24, privacy: 'private', notes: 'Kvällstrolling, 6–7 m.' });

  // ---- goals
  for (const g of [
    { title: 'Abborre 50 cm', kind: 'length', species: 'abborre', target: 50 }, { title: 'Gädda över 12 kg', kind: 'weight', species: 'gadda', target: 12000 },
    { title: '120 fångster 2026', kind: 'count', species: null, target: 120 }, { title: '14 arter 2026', kind: 'species', species: null, target: 14 }, { title: '250 fisketimmar', kind: 'hours', species: null, target: 250 },
  ]) insert('goals', { user_id: users.mats, year: 2026, is_demo: 1, ...g });

  // ---- notifications for Mats
  const N = (type, payload, read = 0, at = null) => insert('notifications', { user_id: users.mats, type, payload: JSON.stringify(payload), read, ...(at ? { created_at: at } : {}) });
  N('friend_pb', { user: 'lina_berg', user_id: users.lina, species: 'gos', length_cm: 64, weight_g: 2300 }, 0, '2026-12-20 15:31:00');
  N('entry_pending', { comp_id: C.helg, title: 'Helgkampen – Julfisket', user: 'anna_sjoberg' }, 0, '2026-12-21 09:31:00');
  N('comment', { user: 'johan_ek', user_id: users.johan, catch_id: matsPike, body: 'Vilket monster! 🔥' }, 1, '2026-10-17 19:02:00');

  for (const id of Object.values(users)) syncAchievements(id, { silent: true });
  return users;
}

export function seedIfEmpty() {
  const n = one('SELECT COUNT(*) n FROM users').n;
  if (n === 0 && process.env.NO_DEMO !== '1') {
    tx(() => seed_());
    console.log(`Demo data seeded. Demo login: mats@demo.matsfiske.se / ${DEMO_PASSWORD}`);
  }
}

if (process.argv[1]?.endsWith('seed.js')) {
  if (process.argv.includes('--reset')) {
    // remove only demo data; real users and their data are kept
    tx(() => {
      for (const t of ['catches', 'sessions', 'gear', 'spots', 'competitions', 'groups', 'goals', 'challenges']) run(`DELETE FROM ${t} WHERE is_demo = 1`);
      run('DELETE FROM users WHERE is_demo = 1');
    });
  }
  tx(() => seed_());
  console.log('Demo data reset.');
}
