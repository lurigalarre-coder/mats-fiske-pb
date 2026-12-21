// Weather via Open-Meteo (free, no API key, CORS enabled). Historical data uses the ERA5
// archive; recent days use the forecast endpoint's past_days. All results are labelled by source.
import { degToDir, moonPhase, moonPhaseBucket, MOON_PHASES } from '../../shared/species.js';
import { tr } from './i18n.js';

const HOURLY = 'temperature_2m,surface_pressure,wind_speed_10m,wind_direction_10m,weather_code,cloud_cover';

export function codeToWeather(code) {
  if (code == null) return null;
  if (code === 0) return 'sol';
  if (code <= 2) return 'halvklart';
  if (code === 3) return 'mulet';
  if (code === 45 || code === 48) return 'dimma';
  if (code >= 51 && code <= 57) return 'duggregn';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'regn';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'sno';
  if (code >= 95) return 'aska';
  return 'mulet';
}

const ymd = (d) => new Date(d).toISOString().slice(0, 10);

export async function historicalWeather(lat, lng, when) {
  const t = new Date(when);
  const ageDays = (Date.now() - t) / 864e5;
  if (ageDays < -16) throw new Error('future');
  const url = ageDays > 6
    ? `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lng}&start_date=${ymd(t)}&end_date=${ymd(t)}&hourly=${HOURLY}&wind_speed_unit=ms&timezone=UTC`
    : `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&past_days=7&forecast_days=2&hourly=${HOURLY}&wind_speed_unit=ms&timezone=UTC`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error('weather_http');
  const j = await res.json();
  const times = j.hourly?.time || [];
  if (!times.length) throw new Error('no_data');
  let best = 0, bestDiff = Infinity;
  times.forEach((ts, i) => { const diff = Math.abs(new Date(ts + 'Z') - t); if (diff < bestDiff) { bestDiff = diff; best = i; } });
  const h = j.hourly;
  return {
    air_temp: h.temperature_2m[best], pressure: h.surface_pressure[best] != null ? Math.round(h.surface_pressure[best]) : null,
    wind_speed: h.wind_speed_10m[best], wind_dir: degToDir(h.wind_direction_10m[best]), weather: codeToWeather(h.weather_code[best]),
    weather_source: ageDays > 6 ? 'open-meteo-archive' : 'open-meteo',
  };
}

export async function forecast(lat, lng) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,surface_pressure,wind_speed_10m,wind_direction_10m,weather_code,cloud_cover&hourly=surface_pressure,temperature_2m,weather_code,wind_speed_10m&past_days=1&forecast_days=2&daily=sunrise,sunset&wind_speed_unit=ms&timezone=auto`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error('weather_http');
  const j = await res.json();
  const nowIdx = j.hourly.time.findIndex((t) => t >= j.current.time.slice(0, 13));
  const p = j.hourly.surface_pressure;
  const trend = nowIdx > 6 ? p[nowIdx] - p[nowIdx - 6] : 0;
  return {
    temp: j.current.temperature_2m, pressure: Math.round(j.current.surface_pressure), wind: j.current.wind_speed_10m,
    windDir: degToDir(j.current.wind_direction_10m), weather: codeToWeather(j.current.weather_code), cloud: j.current.cloud_cover,
    pressureTrend: trend, sunrise: j.daily.sunrise?.[0], sunset: j.daily.sunset?.[0],
    hourly: j.hourly.time.slice(nowIdx, nowIdx + 24).map((t, i) => ({ t, temp: j.hourly.temperature_2m[nowIdx + i], p: p[nowIdx + i], w: j.hourly.wind_speed_10m[nowIdx + i], code: j.hourly.weather_code[nowIdx + i] })),
  };
}

export function moonInfo(date = new Date()) {
  const b = moonPhaseBucket(date);
  const m = MOON_PHASES.find((x) => x.id === b);
  const p = moonPhase(date);
  return { id: b, icon: m.icon, name: tr(m.sv, m.en), illumination: Math.round((1 - Math.cos(2 * Math.PI * p)) / 2 * 100) };
}

/**
 * A transparent heuristic "fishing conditions" estimate (0–100). It is NOT a prediction of
 * catches — just a summary of factors many anglers consider favourable.
 */
export function conditionsScore(fc, date = new Date()) {
  if (!fc) return null;
  const factors = [];
  let s = 50;
  if (fc.pressureTrend < -1.5) { s += 15; factors.push(tr('Fallande lufttryck', 'Falling pressure')); }
  else if (fc.pressureTrend > 2) { s -= 10; factors.push(tr('Stigande lufttryck', 'Rising pressure')); }
  else { s += 5; factors.push(tr('Stabilt lufttryck', 'Stable pressure')); }
  if (fc.wind >= 2 && fc.wind <= 7) { s += 10; factors.push(tr('Lagom vind – krusning på ytan', 'Moderate wind – rippled surface')); }
  else if (fc.wind > 11) { s -= 15; factors.push(tr('Hård vind', 'Strong wind')); }
  if (['mulet', 'halvklart', 'duggregn'].includes(fc.weather)) { s += 8; factors.push(tr('Dämpat ljus', 'Subdued light')); }
  const moon = moonInfo(date);
  if (moon.id === 'ny' || moon.id === 'full') { s += 5; factors.push(`${moon.icon} ${moon.name}`); }
  const h = date.getHours();
  if (fc.sunrise && fc.sunset) {
    const sr = new Date(fc.sunrise).getHours(), ss = new Date(fc.sunset).getHours();
    if (Math.abs(h - sr) <= 2 || Math.abs(h - ss) <= 2) { s += 10; factors.push(tr('Nära gryning/skymning', 'Near dawn/dusk')); }
  }
  return { score: Math.max(5, Math.min(95, Math.round(s))), factors };
}

export function currentPosition(opts = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('no_geo'));
    navigator.geolocation.getCurrentPosition((p) => resolve({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5), accuracy: p.coords.accuracy }), reject, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000, ...opts });
  });
}
