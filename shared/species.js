// Species catalogue shared by server and client.
// shape: body length/height ratio; pattern: visual pattern for the animated fish art.
export const SPECIES = [
  { id: 'gadda', sv: 'Gädda', en: 'Pike', latin: 'Esox lucius', back: '#3f5a2a', belly: '#e9e3b4', fin: '#a2552c', pattern: 'spots', shape: 5.2, typicalKg: 3, recordKg: 25 },
  { id: 'abborre', sv: 'Abborre', en: 'Perch', latin: 'Perca fluviatilis', back: '#4d6b2b', belly: '#f2e7c1', fin: '#e0582b', pattern: 'bars', shape: 3.1, typicalKg: 0.4, recordKg: 3.2 },
  { id: 'gos', sv: 'Gös', en: 'Zander', latin: 'Sander lucioperca', back: '#5d6a5a', belly: '#ece8dc', fin: '#8a8c76', pattern: 'bars', shape: 4.4, typicalKg: 2, recordKg: 14 },
  { id: 'oring', sv: 'Öring', en: 'Brown trout', latin: 'Salmo trutta', back: '#5b5434', belly: '#f1ddb0', fin: '#8b6d3c', pattern: 'redspots', shape: 3.8, typicalKg: 1.5, recordKg: 16 },
  { id: 'lax', sv: 'Lax', en: 'Atlantic salmon', latin: 'Salmo salar', back: '#4c6170', belly: '#f2f4f2', fin: '#5e6f7a', pattern: 'xspots', shape: 4.0, typicalKg: 6, recordKg: 36 },
  { id: 'regnbage', sv: 'Regnbåge', en: 'Rainbow trout', latin: 'Oncorhynchus mykiss', back: '#536b4b', belly: '#f4ece3', fin: '#8e7a62', pattern: 'rainbow', shape: 3.6, typicalKg: 1.5, recordKg: 18 },
  { id: 'lake', sv: 'Lake', en: 'Burbot', latin: 'Lota lota', back: '#5a5330', belly: '#d8cfa4', fin: '#5a5330', pattern: 'marble', shape: 5.6, typicalKg: 1, recordKg: 6 },
  { id: 'roding', sv: 'Röding', en: 'Arctic char', latin: 'Salvelinus alpinus', back: '#3f5560', belly: '#e8743b', fin: '#e8743b', pattern: 'paledots', shape: 3.8, typicalKg: 1, recordKg: 9 },
  { id: 'harr', sv: 'Harr', en: 'Grayling', latin: 'Thymallus thymallus', back: '#5d6874', belly: '#e9e5de', fin: '#7d4a63', pattern: 'smallspots', shape: 4.0, typicalKg: 0.5, recordKg: 2.6 },
  { id: 'asp', sv: 'Asp', en: 'Asp', latin: 'Leuciscus aspius', back: '#4f6170', belly: '#f3f3f1', fin: '#9f7e78', pattern: 'plain', shape: 4.2, typicalKg: 2, recordKg: 9 },
  { id: 'karp', sv: 'Karp', en: 'Common carp', latin: 'Cyprinus carpio', back: '#6b5a2a', belly: '#e9cf86', fin: '#8b6a32', pattern: 'scales', shape: 2.8, typicalKg: 6, recordKg: 30 },
  { id: 'braxen', sv: 'Braxen', en: 'Common bream', latin: 'Abramis brama', back: '#5a5a3e', belly: '#d8cba0', fin: '#4a4a3a', pattern: 'plain', shape: 2.4, typicalKg: 1.5, recordKg: 9 },
  { id: 'sutare', sv: 'Sutare', en: 'Tench', latin: 'Tinca tinca', back: '#3d4a22', belly: '#b7a650', fin: '#3d4a22', pattern: 'plain', shape: 3.0, typicalKg: 1.2, recordKg: 7 },
  { id: 'mort', sv: 'Mört', en: 'Roach', latin: 'Rutilus rutilus', back: '#4a5d6a', belly: '#f0eee6', fin: '#c4462e', pattern: 'plain', shape: 3.0, typicalKg: 0.2, recordKg: 1.8 },
  { id: 'id', sv: 'Id', en: 'Ide', latin: 'Leuciscus idus', back: '#4e5966', belly: '#e9e2c8', fin: '#c4642e', pattern: 'scales', shape: 3.3, typicalKg: 1, recordKg: 4.5 },
  { id: 'sik', sv: 'Sik', en: 'Whitefish', latin: 'Coregonus lavaretus', back: '#5a6878', belly: '#f2f2f2', fin: '#8a95a0', pattern: 'plain', shape: 3.8, typicalKg: 0.8, recordKg: 5 },
  { id: 'sarv', sv: 'Sarv', en: 'Rudd', latin: 'Scardinius erythrophthalmus', back: '#5a6038', belly: '#efd99c', fin: '#d23d2a', pattern: 'plain', shape: 2.9, typicalKg: 0.3, recordKg: 1.6 },
  { id: 'ruda', sv: 'Ruda', en: 'Crucian carp', latin: 'Carassius carassius', back: '#6d5f2c', belly: '#e0c36a', fin: '#6d5f2c', pattern: 'scales', shape: 2.4, typicalKg: 0.5, recordKg: 2.5 },
  { id: 'al', sv: 'Ål', en: 'European eel', latin: 'Anguilla anguilla', back: '#3c3d24', belly: '#cfc27a', fin: '#3c3d24', pattern: 'plain', shape: 11, typicalKg: 0.8, recordKg: 5 },
  { id: 'malle', sv: 'Mal', en: 'Wels catfish', latin: 'Silurus glanis', back: '#3a3a33', belly: '#c9c1a4', fin: '#3a3a33', pattern: 'marble', shape: 6, typicalKg: 15, recordKg: 120 },
  { id: 'havsoring', sv: 'Havsöring', en: 'Sea trout', latin: 'Salmo trutta trutta', back: '#5b6b78', belly: '#f2f2ef', fin: '#7a8490', pattern: 'xspots', shape: 3.9, typicalKg: 2.5, recordKg: 15 },
  { id: 'torsk', sv: 'Torsk', en: 'Atlantic cod', latin: 'Gadus morhua', back: '#7d6f4a', belly: '#efe9d8', fin: '#7d6f4a', pattern: 'smallspots', shape: 4.2, typicalKg: 3, recordKg: 40 },
  { id: 'makrill', sv: 'Makrill', en: 'Mackerel', latin: 'Scomber scombrus', back: '#2f6a6a', belly: '#f1f3f2', fin: '#3e5a5a', pattern: 'waves', shape: 4.8, typicalKg: 0.4, recordKg: 2.5 },
  { id: 'piggvar', sv: 'Piggvar', en: 'Turbot', latin: 'Scophthalmus maximus', back: '#6a5b44', belly: '#e9e0cc', fin: '#6a5b44', pattern: 'marble', shape: 1.4, typicalKg: 2, recordKg: 20 },
  { id: 'halleflundra', sv: 'Hälleflundra', en: 'Atlantic halibut', latin: 'Hippoglossus hippoglossus', back: '#4d4a40', belly: '#eeeae0', fin: '#4d4a40', pattern: 'marble', shape: 2.2, typicalKg: 15, recordKg: 200 },
  { id: 'bass', sv: 'Öringabborre', en: 'Largemouth bass', latin: 'Micropterus salmoides', back: '#4d6b30', belly: '#ece3b0', fin: '#5d6b3a', pattern: 'stripe', shape: 3.0, typicalKg: 1.5, recordKg: 10, intl: true },
  { id: 'musky', sv: 'Muskellunge', en: 'Muskellunge', latin: 'Esox masquinongy', back: '#6a6a48', belly: '#ece5c8', fin: '#8a5a3a', pattern: 'bars', shape: 5.4, typicalKg: 8, recordKg: 30, intl: true },
  { id: 'tarpon', sv: 'Tarpon', en: 'Tarpon', latin: 'Megalops atlanticus', back: '#55707f', belly: '#f4f6f6', fin: '#6a7a84', pattern: 'scales', shape: 3.8, typicalKg: 30, recordKg: 130, intl: true },
  { id: 'ovrigt', sv: 'Övrig art', en: 'Other species', latin: '', back: '#5b6660', belly: '#e9e9e2', fin: '#6b7770', pattern: 'plain', shape: 3.6, typicalKg: 1, recordKg: 50 },
];

export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
export const speciesName = (id, lang = 'sv') => (SPECIES_BY_ID[id] ? SPECIES_BY_ID[id][lang === 'en' ? 'en' : 'sv'] : id);

export const METHODS = [
  { id: 'spinn', sv: 'Spinnfiske', en: 'Spinning' },
  { id: 'jerk', sv: 'Jerkbait', en: 'Jerkbait' },
  { id: 'jigg', sv: 'Jiggfiske', en: 'Jigging' },
  { id: 'vertikal', sv: 'Vertikalfiske', en: 'Vertical jigging' },
  { id: 'trolling', sv: 'Trolling', en: 'Trolling' },
  { id: 'fluga', sv: 'Flugfiske', en: 'Fly fishing' },
  { id: 'mete', sv: 'Mete', en: 'Float fishing' },
  { id: 'bottenmete', sv: 'Bottenmete', en: 'Ledgering' },
  { id: 'pimpel', sv: 'Pimpelfiske', en: 'Ice jigging' },
  { id: 'dragrorde', sv: 'Drop shot', en: 'Drop shot' },
  { id: 'dodfisk', sv: 'Död betesfisk', en: 'Dead bait' },
  { id: 'annat', sv: 'Annat', en: 'Other' },
];
export const methodName = (id, lang = 'sv') => {
  const m = METHODS.find((x) => x.id === id);
  return m ? m[lang === 'en' ? 'en' : 'sv'] : id || '';
};

export const WEATHER = [
  { id: 'sol', sv: 'Sol', en: 'Sunny', icon: '☀️' },
  { id: 'halvklart', sv: 'Halvklart', en: 'Partly cloudy', icon: '⛅' },
  { id: 'mulet', sv: 'Mulet', en: 'Overcast', icon: '☁️' },
  { id: 'regn', sv: 'Regn', en: 'Rain', icon: '🌧️' },
  { id: 'duggregn', sv: 'Duggregn', en: 'Drizzle', icon: '🌦️' },
  { id: 'sno', sv: 'Snö', en: 'Snow', icon: '🌨️' },
  { id: 'dimma', sv: 'Dimma', en: 'Fog', icon: '🌫️' },
  { id: 'aska', sv: 'Åska', en: 'Thunder', icon: '⛈️' },
];

export const WIND_DIRS = ['N', 'NO', 'O', 'SO', 'S', 'SV', 'V', 'NV'];
export const degToDir = (deg) => (deg == null || isNaN(deg) ? '' : WIND_DIRS[Math.round(((deg % 360) / 45)) % 8]);

export const GEAR_TYPES = [
  { id: 'rod', sv: 'Spö', en: 'Rod', icon: '🎣' },
  { id: 'reel', sv: 'Rulle', en: 'Reel', icon: '⚙️' },
  { id: 'line', sv: 'Lina', en: 'Line', icon: '🧵' },
  { id: 'lure', sv: 'Bete', en: 'Lure', icon: '🐟' },
  { id: 'boat', sv: 'Båt', en: 'Boat', icon: '🚤' },
  { id: 'finder', sv: 'Ekolod', en: 'Fish finder', icon: '📡' },
  { id: 'other', sv: 'Övrigt', en: 'Other', icon: '🎒' },
];

// Moon phase 0..1 (0 = new moon, 0.5 = full moon). Simple synodic approximation.
export function moonPhase(date) {
  const d = new Date(date);
  const known = Date.UTC(2000, 0, 6, 18, 14); // reference new moon
  const synodic = 29.530588853;
  const days = (d.getTime() - known) / 86400000;
  let p = (days % synodic) / synodic;
  if (p < 0) p += 1;
  return p;
}
export const MOON_PHASES = [
  { id: 'ny', sv: 'Nymåne', en: 'New moon', icon: '🌑' },
  { id: 'tilltagande', sv: 'Tilltagande', en: 'Waxing', icon: '🌓' },
  { id: 'full', sv: 'Fullmåne', en: 'Full moon', icon: '🌕' },
  { id: 'avtagande', sv: 'Avtagande', en: 'Waning', icon: '🌗' },
];
export function moonPhaseBucket(date) {
  const p = moonPhase(date);
  if (p < 0.0625 || p >= 0.9375) return 'ny';
  if (p < 0.4375) return 'tilltagande';
  if (p < 0.5625) return 'full';
  return 'avtagande';
}
