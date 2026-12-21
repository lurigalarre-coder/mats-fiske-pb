import fs from 'node:fs';
import path from 'node:path';
import * as webpushNS from 'web-push';
const webpush = webpushNS.default || webpushNS;
import { DATA_DIR, all, one, run, J } from './db.js';
import { achievementContext, evaluateAchievements, xpFor, levelFor, ACHIEVEMENTS } from '../shared/achievements.js';

// ---------- Web push (VAPID keys are generated once and stored in data/) ----------
const vapidFile = path.join(DATA_DIR, 'vapid.json');
export const vapid = process.env.VAPID_PUBLIC_KEY
  ? { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY }
  : fs.existsSync(vapidFile) ? JSON.parse(fs.readFileSync(vapidFile, 'utf8'))
  : (() => { const k = webpush.generateVAPIDKeys(); fs.writeFileSync(vapidFile, JSON.stringify(k), { mode: 0o600 }); return k; })();
webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@matsfiske.local', vapid.publicKey, vapid.privateKey);

export function notify(userId, type, payload = {}) {
  run('INSERT INTO notifications (user_id, type, payload) VALUES (?, ?, ?)', userId, type, JSON.stringify(payload));
  const subs = all('SELECT * FROM push_subs WHERE user_id = ?', userId);
  for (const s of subs) {
    webpush.sendNotification({ endpoint: s.endpoint, keys: J(s.keys, {}) }, JSON.stringify({ type, ...payload }))
      .catch((e) => { if (e.statusCode === 404 || e.statusCode === 410) run('DELETE FROM push_subs WHERE endpoint = ?', s.endpoint); });
  }
}

// ---------- Achievements / XP ----------
export function userContext(userId) {
  const catches = all('SELECT id, species, weight_g, length_cm, caught_at, released, media FROM catches WHERE user_id = ?', userId);
  const sessions = one('SELECT COUNT(*) n FROM sessions WHERE user_id = ? AND ended_at IS NOT NULL', userId).n;
  const gear = one('SELECT COUNT(*) n FROM gear WHERE user_id = ?', userId).n;
  const competitions = one('SELECT COUNT(*) n FROM comp_participants WHERE user_id = ?', userId).n;
  const wins = competitionWins(userId);
  return achievementContext({ catches, sessions, gear, competitions, wins });
}

export function competitionWins(userId) {
  const comps = all(`SELECT c.* FROM competitions c JOIN comp_participants p ON p.comp_id = c.id
                     WHERE p.user_id = ? AND c.end_at < datetime('now')`, userId);
  let wins = 0;
  for (const c of comps) {
    const lb = leaderboard(c);
    if (lb.individual[0]?.user_id === userId && lb.individual[0].score > 0) wins++;
  }
  return wins;
}

/** Award newly unlocked achievements; returns the list of new codes. */
export function syncAchievements(userId, { silent = false } = {}) {
  const ctx = userContext(userId);
  const have = new Set(all('SELECT code FROM user_achievements WHERE user_id = ?', userId).map((r) => r.code));
  const fresh = evaluateAchievements(ctx).filter((a) => a.done && !have.has(a.code)).map((a) => a.code);
  for (const code of fresh) {
    run('INSERT OR IGNORE INTO user_achievements (user_id, code) VALUES (?, ?)', userId, code);
    if (!silent) notify(userId, 'achievement', { code });
  }
  return fresh;
}

export function progressFor(userId) {
  const ctx = userContext(userId);
  const earned = all('SELECT code, earned_at FROM user_achievements WHERE user_id = ?', userId);
  const xp = xpFor(ctx, earned.map((e) => e.code));
  return { level: levelFor(xp), earned, evaluated: evaluateAchievements(ctx), ctx: { pbBreaks: ctx.pbBreaks, speciesCount: ctx.speciesCount, catches: ctx.catches.length, sessions: ctx.sessions, competitions: ctx.competitions, wins: ctx.wins } };
}
export const ACH_CODES = ACHIEVEMENTS.map((a) => a.code);

// ---------- Competition scoring ----------
export function scoreEntries(entries, scoring) {
  const w = entries.map((e) => e.weight_g || 0).sort((a, b) => b - a);
  const l = entries.map((e) => e.length_cm || 0).sort((a, b) => b - a);
  switch (scoring) {
    case 'total_weight': return { score: w.reduce((a, b) => a + b, 0), unit: 'g' };
    case 'total_length': return { score: l.reduce((a, b) => a + b, 0), unit: 'cm' };
    case 'best3': return { score: w.slice(0, 3).reduce((a, b) => a + b, 0), unit: 'g' };
    case 'best5': return { score: w.slice(0, 5).reduce((a, b) => a + b, 0), unit: 'g' };
    case 'biggest_length': return { score: l[0] || 0, unit: 'cm' };
    case 'biggest':
    default: return { score: w[0] || 0, unit: 'g' };
  }
}

export function leaderboard(comp) {
  const entries = all(`SELECT e.id entry_id, e.user_id, e.status, c.id catch_id, c.species, c.weight_g, c.length_cm, c.caught_at, c.media
                       FROM comp_entries e JOIN catches c ON c.id = e.catch_id
                       WHERE e.comp_id = ? AND e.status = 'approved'`, comp.id);
  const parts = all(`SELECT p.user_id, p.team_id, u.username, u.display_name, u.avatar_url, t.name team_name
                     FROM comp_participants p JOIN users u ON u.id = p.user_id LEFT JOIN comp_teams t ON t.id = p.team_id
                     WHERE p.comp_id = ?`, comp.id);
  const byUser = {};
  for (const e of entries) (byUser[e.user_id] ||= []).push(e);
  const individual = parts.map((p) => {
    const list = byUser[p.user_id] || [];
    const s = scoreEntries(list, comp.scoring);
    return { ...p, score: s.score, unit: s.unit, entries: list.length, best: list.sort((a, b) => (b.weight_g || 0) - (a.weight_g || 0))[0] || null };
  }).sort((a, b) => b.score - a.score);
  individual.forEach((r, i) => { r.rank = i + 1; });
  const teams = {};
  for (const p of parts) if (p.team_id) {
    const t = (teams[p.team_id] ||= { team_id: p.team_id, name: p.team_name, members: [], list: [] });
    t.members.push(p.username);
    t.list.push(...(byUser[p.user_id] || []));
  }
  const teamBoard = Object.values(teams).map((t) => ({ ...t, ...scoreEntries(t.list, comp.scoring), list: undefined }))
    .sort((a, b) => b.score - a.score);
  return { individual, teams: teamBoard };
}

// ---------- External competition sources (iCalendar feeds) ----------
export function parseICS(text) {
  const lines = text.replace(/\r\n[ \t]/g, '').split(/\r?\n/);
  const events = [];
  let cur = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') cur = {};
    else if (line === 'END:VEVENT') { if (cur) events.push(cur); cur = null; }
    else if (cur) {
      const idx = line.indexOf(':');
      if (idx < 0) continue;
      const key = line.slice(0, idx).split(';')[0].toUpperCase();
      const val = line.slice(idx + 1).replace(/\\n/g, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';');
      cur[key] = val;
    }
  }
  const toISO = (v) => {
    if (!v) return null;
    const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
    if (!m) return null;
    return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0))).toISOString();
  };
  return events.map((e) => {
    const geo = (e.GEO || '').split(';').map(Number);
    return {
      external_id: e.UID || `${e.SUMMARY}-${e.DTSTART}`,
      title: e.SUMMARY || 'Fisketävling',
      description: e.DESCRIPTION || '',
      location_name: e.LOCATION || '',
      start_at: toISO(e.DTSTART), end_at: toISO(e.DTEND) || toISO(e.DTSTART),
      lat: Number.isFinite(geo[0]) && geo.length === 2 ? geo[0] : null,
      lng: Number.isFinite(geo[1]) && geo.length === 2 ? geo[1] : null,
      registration_url: e.URL || null,
    };
  }).filter((e) => e.start_at);
}

export async function syncSource(src) {
  try {
    const res = await fetch(src.url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const items = src.kind === 'json' ? JSON.parse(text) : parseICS(text);
    let n = 0;
    for (const e of items) {
      if (!e.start_at || !e.title) continue;
      run(`INSERT INTO competitions (title, description, start_at, end_at, location_name, lat, lng, registration_url, source, source_url, external_id, organiser_name, visibility)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'external', ?, ?, ?, 'public')
           ON CONFLICT(source, external_id) DO UPDATE SET title = excluded.title, description = excluded.description,
             start_at = excluded.start_at, end_at = excluded.end_at, location_name = excluded.location_name,
             lat = excluded.lat, lng = excluded.lng, registration_url = excluded.registration_url`,
        String(e.title).slice(0, 200), String(e.description || '').slice(0, 5000), e.start_at, e.end_at || e.start_at,
        e.location_name || '', e.lat ?? null, e.lng ?? null, e.registration_url || null, src.url, `${src.id}:${e.external_id}`, src.name);
      n++;
    }
    run(`UPDATE comp_sources SET last_sync = datetime('now'), last_status = ? WHERE id = ?`, `ok: ${n}`, src.id);
    return { ok: true, imported: n };
  } catch (e) {
    run(`UPDATE comp_sources SET last_sync = datetime('now'), last_status = ? WHERE id = ?`, `error: ${e.message}`, src.id);
    return { ok: false, error: e.message };
  }
}
