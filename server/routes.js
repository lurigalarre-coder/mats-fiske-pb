import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { db, one, all, run, tx, J, UPLOAD_DIR } from './db.js';
import { hashPassword, verifyPassword, signToken, requireAuth, requireAdmin, rateLimit, adminEmails } from './auth.js';
import { relation, allowed, maskCatch, canSeeCatch, publicUser, selfUser, privacyOf, DEFAULT_PRIVACY } from './access.js';
import { notify, syncAchievements, progressFor, leaderboard, syncSource, vapid, competitionWins } from './services.js';
import { detectPB, speciesPB } from '../shared/pb.js';
import { SPECIES_BY_ID } from '../shared/species.js';

export const api = express.Router();
const v = (x) => (x === undefined || x === '' ? null : x);
const num = (x) => (x === undefined || x === null || x === '' || isNaN(Number(x)) ? null : Number(x));
const str = (x, max = 500) => (x == null ? null : String(x).slice(0, max));
const bad = (res, error, code = 400) => res.status(code).json({ error });
const code = () => crypto.randomBytes(5).toString('base64url');
const oneOf = (x, list, d) => (list.includes(x) ? x : d);

// ------------------------------------------------------------------ auth
api.post('/auth/register', rateLimit(10, 60_000), (req, res) => {
  const { email, username, password, display_name } = req.body || {};
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '')) return bad(res, 'invalid_email');
  if (!/^[a-zA-Z0-9_.åäöÅÄÖ-]{3,24}$/.test(username || '')) return bad(res, 'invalid_username');
  if (!password || password.length < 8) return bad(res, 'weak_password');
  if (one('SELECT 1 FROM users WHERE lower(email) = lower(?) OR lower(username) = lower(?)', email, username)) return bad(res, 'taken', 409);
  const r = run('INSERT INTO users (email, username, password_hash, display_name, privacy) VALUES (?, ?, ?, ?, ?)',
    email.trim().toLowerCase(), username.trim(), hashPassword(password), str(display_name || username, 60), JSON.stringify(DEFAULT_PRIVACY));
  if (adminEmails().includes(email.trim().toLowerCase())) run("UPDATE users SET role = 'admin' WHERE id = ?", r.lastInsertRowid);
  const u = one('SELECT * FROM users WHERE id = ?', r.lastInsertRowid);
  res.json({ token: signToken(u), user: selfUser(u) });
});

api.post('/auth/login', rateLimit(20, 60_000), (req, res) => {
  const { email, password } = req.body || {};
  const u = one('SELECT * FROM users WHERE lower(email) = lower(?) OR lower(username) = lower(?)', email || '', email || '');
  if (!u || !verifyPassword(password || '', u.password_hash)) return bad(res, 'invalid_credentials', 401);
  if (u.banned) return bad(res, 'banned', 403);
  res.json({ token: signToken(u), user: selfUser(u) });
});

api.get('/auth/me', requireAuth, (req, res) => res.json({ user: selfUser(req.user), progress: progressFor(req.user.id) }));
api.post('/auth/logout-all', requireAuth, (req, res) => {
  if (req.user.is_demo) return bad(res, 'demo_account', 403);
  run('UPDATE users SET token_version = token_version + 1 WHERE id = ?', req.user.id);
  res.json({ ok: true });
});

api.patch('/me', requireAuth, (req, res) => {
  const b = req.body || {};
  const u = req.user;
  if (b.username && b.username !== u.username) {
    if (!/^[a-zA-Z0-9_.åäöÅÄÖ-]{3,24}$/.test(b.username)) return bad(res, 'invalid_username');
    if (one('SELECT 1 FROM users WHERE lower(username) = lower(?) AND id != ?', b.username, u.id)) return bad(res, 'taken', 409);
  }
  const privacy = b.privacy ? JSON.stringify({ ...privacyOf(u), ...b.privacy }) : u.privacy;
  run(`UPDATE users SET username = ?, display_name = ?, bio = ?, home_region = ?, avatar_url = ?, cover_url = ?,
       fav_species = ?, fav_methods = ?, privacy = ?, lang = ? WHERE id = ?`,
    str(b.username ?? u.username, 24), str(b.display_name ?? u.display_name, 60), str(b.bio ?? u.bio, 600), str(b.home_region ?? u.home_region, 80),
    v(b.avatar_url !== undefined ? b.avatar_url : u.avatar_url), v(b.cover_url !== undefined ? b.cover_url : u.cover_url),
    b.fav_species ? JSON.stringify(b.fav_species) : u.fav_species, b.fav_methods ? JSON.stringify(b.fav_methods) : u.fav_methods,
    privacy, oneOf(b.lang, ['sv', 'en'], u.lang), u.id);
  res.json({ user: selfUser(one('SELECT * FROM users WHERE id = ?', u.id)) });
});

api.post('/me/password', requireAuth, (req, res) => {
  if (req.user.is_demo) return bad(res, 'demo_account', 403);
  const { current, next } = req.body || {};
  if (!verifyPassword(current || '', req.user.password_hash)) return bad(res, 'invalid_credentials', 401);
  if (!next || next.length < 8) return bad(res, 'weak_password');
  run('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', hashPassword(next), req.user.id);
  res.json({ token: signToken(one('SELECT * FROM users WHERE id = ?', req.user.id)) });
});

api.get('/me/export', requireAuth, (req, res) => {
  const id = req.user.id;
  res.setHeader('Content-Disposition', 'attachment; filename="mats-fiske-pb-export.json"');
  res.json({
    user: selfUser(req.user),
    catches: all('SELECT * FROM catches WHERE user_id = ?', id), sessions: all('SELECT * FROM sessions WHERE user_id = ?', id),
    gear: all('SELECT * FROM gear WHERE user_id = ?', id), spots: all('SELECT * FROM spots WHERE user_id = ?', id),
    goals: all('SELECT * FROM goals WHERE user_id = ?', id),
  });
});

api.delete('/me', requireAuth, (req, res) => {
  if (req.user.is_demo) return bad(res, 'demo_account', 403);
  if (!verifyPassword(req.body?.password || '', req.user.password_hash)) return bad(res, 'invalid_credentials', 401);
  run('DELETE FROM users WHERE id = ?', req.user.id);
  res.json({ ok: true });
});

// ------------------------------------------------------------------ uploads
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 6)}`),
  }),
  limits: { fileSize: 60 * 1024 * 1024, files: 8 },
  fileFilter: (_req, file, cb) => cb(null, /^(image\/(jpeg|png|webp|gif|heic|heif)|video\/(mp4|quicktime|webm))$/.test(file.mimetype)),
});
api.post('/upload', requireAuth, upload.array('files', 8), (req, res) => {
  res.json({ files: (req.files || []).map((f) => ({ url: `/uploads/${f.filename}`, type: f.mimetype.startsWith('video') ? 'video' : 'image' })) });
});

// ------------------------------------------------------------------ catches
const CATCH_FIELDS = ['species', 'weight_g', 'length_cm', 'girth_cm', 'caught_at', 'lat', 'lng', 'water_name', 'method', 'lure_brand', 'lure_model',
  'lure_color', 'lure_size', 'rod_id', 'reel_id', 'line_id', 'lure_id', 'rod_text', 'reel_text', 'line_text', 'water_temp', 'air_temp', 'wind_dir',
  'wind_speed', 'pressure', 'weather', 'weather_source', 'depth_m', 'released', 'notes', 'media', 'location_privacy', 'visibility', 'session_id'];
const NUMERIC = new Set(['weight_g', 'length_cm', 'girth_cm', 'lat', 'lng', 'rod_id', 'reel_id', 'line_id', 'lure_id', 'water_temp', 'air_temp', 'wind_speed', 'pressure', 'depth_m', 'session_id']);

function cleanCatch(b, user) {
  const p = privacyOf(user);
  const c = {};
  for (const f of CATCH_FIELDS) {
    if (NUMERIC.has(f)) c[f] = num(b[f]);
    else c[f] = v(b[f]) == null ? null : str(b[f], f === 'notes' ? 4000 : 200);
  }
  c.released = b.released ? 1 : 0;
  c.media = JSON.stringify(Array.isArray(b.media) ? b.media.filter((m) => m && typeof m.url === 'string' && m.url.startsWith('/uploads/')).slice(0, 8) : []);
  c.location_privacy = oneOf(b.location_privacy, ['hidden', 'approx', 'exact'], p.defaultLocationPrivacy);
  c.visibility = oneOf(b.visibility, ['public', 'followers', 'private'], p.defaultCatchVisibility);
  c.caught_at = b.caught_at && !isNaN(Date.parse(b.caught_at)) ? new Date(b.caught_at).toISOString() : new Date().toISOString();
  if (!SPECIES_BY_ID[c.species]) return null;
  if (c.weight_g != null && (c.weight_g < 0 || c.weight_g > 500000)) return null;
  if (c.length_cm != null && (c.length_cm < 0 || c.length_cm > 400)) return null;
  // gear and sessions must belong to the user
  for (const g of ['rod_id', 'reel_id', 'line_id', 'lure_id']) if (c[g] && !one('SELECT 1 FROM gear WHERE id = ? AND user_id = ?', c[g], user.id)) c[g] = null;
  if (c.session_id && !one('SELECT 1 FROM sessions WHERE id = ? AND user_id = ?', c.session_id, user.id)) c.session_id = null;
  return c;
}

function withOwner(c, viewer) {
  const rel = relation(viewer, c.user_id);
  const m = maskCatch(c, viewer, rel);
  const u = one('SELECT id, username, display_name, avatar_url, is_demo FROM users WHERE id = ?', c.user_id);
  m.owner = u ? { ...u, is_demo: !!u.is_demo } : null;
  m.likes = one('SELECT COUNT(*) n FROM likes WHERE catch_id = ?', c.id).n;
  m.liked = viewer ? !!one('SELECT 1 FROM likes WHERE catch_id = ? AND user_id = ?', c.id, viewer.id) : false;
  m.comments = one('SELECT COUNT(*) n FROM comments WHERE catch_id = ? AND hidden = 0', c.id).n;
  m.is_demo = !!c.is_demo;
  return m;
}

api.get('/catches', (req, res) => {
  const target = req.query.user === 'me' || !req.query.user ? req.user?.id : Number(req.query.user);
  if (!target) return bad(res, 'auth_required', 401);
  const rel = relation(req.user, target);
  const rows = all('SELECT * FROM catches WHERE user_id = ? ORDER BY caught_at DESC', target);
  res.json({ catches: rows.filter((c) => canSeeCatch(c, req.user, rel)).map((c) => ({ ...maskCatch(c, req.user, rel), is_demo: !!c.is_demo })) });
});

api.get('/catches/:id', (req, res) => {
  const c = one('SELECT * FROM catches WHERE id = ?', req.params.id);
  if (!c) return bad(res, 'not_found', 404);
  const rel = relation(req.user, c.user_id);
  if (!canSeeCatch(c, req.user, rel)) return bad(res, 'not_found', 404);
  const out = withOwner(c, req.user);
  out.comment_list = all(`SELECT cm.id, cm.body, cm.created_at, u.id user_id, u.username, u.display_name, u.avatar_url
                          FROM comments cm JOIN users u ON u.id = cm.user_id WHERE cm.catch_id = ? AND cm.hidden = 0 ORDER BY cm.created_at`, c.id);
  if (rel === 'self') {
    out.gear = all('SELECT * FROM gear WHERE id IN (?, ?, ?, ?)', c.rod_id || 0, c.reel_id || 0, c.line_id || 0, c.lure_id || 0);
  }
  // PB context for this species (owner's visible catches)
  const sameSpecies = all('SELECT * FROM catches WHERE user_id = ? AND species = ?', c.user_id, c.species).filter((x) => canSeeCatch(x, req.user, rel));
  const pb = speciesPB(sameSpecies);
  out.pb_context = { isWeightPB: pb.heaviest?.id === c.id, isLengthPB: pb.longest?.id === c.id, rankByWeight: pb.top10.findIndex((x) => x.id === c.id) + 1 || null };
  res.json({ catch: out });
});

api.post('/catches', requireAuth, (req, res) => {
  const b = req.body || {};
  const clientId = str(b.client_id, 64);
  if (clientId) {
    const dup = one('SELECT * FROM catches WHERE user_id = ? AND client_id = ?', req.user.id, clientId);
    if (dup) return res.json({ catch: maskCatch(dup, req.user, 'self'), pb: null, achievements: [], duplicate: true });
  }
  const c = cleanCatch(b, req.user);
  if (!c) return bad(res, 'invalid_catch');
  const existing = all('SELECT id, species, weight_g, length_cm, caught_at FROM catches WHERE user_id = ? AND species = ?', req.user.id, c.species);
  const pb = detectPB(existing, c);
  const cols = [...CATCH_FIELDS, 'user_id', 'client_id'];
  const r = run(`INSERT INTO catches (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, ...CATCH_FIELDS.map((f) => c[f]), req.user.id, clientId);
  const saved = one('SELECT * FROM catches WHERE id = ?', r.lastInsertRowid);
  const achievements = syncAchievements(req.user.id);
  if (pb.isPB && !pb.firstOfSpecies && saved.visibility !== 'private') {
    const followers = all('SELECT follower_id FROM follows WHERE followee_id = ?', req.user.id);
    for (const f of followers) {
      if (saved.visibility === 'public' || saved.visibility === 'followers') {
        notify(f.follower_id, 'friend_pb', { user: req.user.username, user_id: req.user.id, catch_id: saved.id, species: saved.species, weight_g: saved.weight_g, length_cm: saved.length_cm });
      }
    }
  }
  if (pb.isPB) notify(req.user.id, 'own_pb', { catch_id: saved.id, species: saved.species, weight_g: saved.weight_g, length_cm: saved.length_cm });
  res.json({ catch: maskCatch(saved, req.user, 'self'), pb, achievements });
});

api.put('/catches/:id', requireAuth, (req, res) => {
  const old = one('SELECT * FROM catches WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!old) return bad(res, 'not_found', 404);
  const c = cleanCatch({ ...maskCatch(old, req.user, 'self'), ...req.body }, req.user);
  if (!c) return bad(res, 'invalid_catch');
  run(`UPDATE catches SET ${CATCH_FIELDS.map((f) => `${f} = ?`).join(', ')} WHERE id = ?`, ...CATCH_FIELDS.map((f) => c[f]), old.id);
  syncAchievements(req.user.id);
  res.json({ catch: maskCatch(one('SELECT * FROM catches WHERE id = ?', old.id), req.user, 'self') });
});

api.delete('/catches/:id', requireAuth, (req, res) => {
  const r = run('DELETE FROM catches WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  res.json({ ok: r.changes > 0 });
});

api.post('/catches/:id/like', requireAuth, (req, res) => {
  const c = one('SELECT * FROM catches WHERE id = ?', req.params.id);
  if (!c || !canSeeCatch(c, req.user, relation(req.user, c.user_id))) return bad(res, 'not_found', 404);
  const had = one('SELECT 1 FROM likes WHERE user_id = ? AND catch_id = ?', req.user.id, c.id);
  if (had) run('DELETE FROM likes WHERE user_id = ? AND catch_id = ?', req.user.id, c.id);
  else {
    run('INSERT INTO likes (user_id, catch_id) VALUES (?, ?)', req.user.id, c.id);
    if (c.user_id !== req.user.id) notify(c.user_id, 'like', { user: req.user.username, user_id: req.user.id, catch_id: c.id });
  }
  res.json({ liked: !had, likes: one('SELECT COUNT(*) n FROM likes WHERE catch_id = ?', c.id).n });
});

api.post('/catches/:id/comments', requireAuth, (req, res) => {
  const c = one('SELECT * FROM catches WHERE id = ?', req.params.id);
  if (!c || !canSeeCatch(c, req.user, relation(req.user, c.user_id))) return bad(res, 'not_found', 404);
  const body = str((req.body?.body || '').trim(), 1000);
  if (!body) return bad(res, 'empty');
  const r = run('INSERT INTO comments (catch_id, user_id, body) VALUES (?, ?, ?)', c.id, req.user.id, body);
  if (c.user_id !== req.user.id) notify(c.user_id, 'comment', { user: req.user.username, user_id: req.user.id, catch_id: c.id, body: body.slice(0, 80) });
  res.json({ comment: { id: Number(r.lastInsertRowid), body, created_at: new Date().toISOString(), user_id: req.user.id, username: req.user.username, display_name: req.user.display_name, avatar_url: req.user.avatar_url } });
});

api.delete('/comments/:id', requireAuth, (req, res) => {
  const cm = one('SELECT cm.*, c.user_id owner FROM comments cm JOIN catches c ON c.id = cm.catch_id WHERE cm.id = ?', req.params.id);
  if (!cm) return bad(res, 'not_found', 404);
  if (![cm.user_id, cm.owner].includes(req.user.id) && req.user.role !== 'admin') return bad(res, 'forbidden', 403);
  run('DELETE FROM comments WHERE id = ?', cm.id);
  res.json({ ok: true });
});

api.get('/feed', requireAuth, (req, res) => {
  const scope = req.query.scope || 'following';
  const demo = req.query.demo !== '0';
  const limit = Math.min(50, Number(req.query.limit) || 20);
  const before = req.query.before || '9999';
  let rows;
  if (scope === 'following') {
    rows = all(`SELECT c.* FROM catches c WHERE c.hidden = 0 AND c.caught_at < ? AND (c.user_id = ? OR c.user_id IN (SELECT followee_id FROM follows WHERE follower_id = ?))
                ORDER BY c.caught_at DESC LIMIT 200`, before, req.user.id, req.user.id);
  } else if (scope === 'local') {
    const region = req.query.region || req.user.home_region || '';
    rows = all(`SELECT c.* FROM catches c JOIN users u ON u.id = c.user_id WHERE c.hidden = 0 AND c.caught_at < ? AND c.visibility = 'public' AND u.home_region = ?
                ORDER BY c.caught_at DESC LIMIT 200`, before, region);
  } else {
    rows = all(`SELECT c.* FROM catches c WHERE c.hidden = 0 AND c.caught_at < ? AND c.visibility = 'public' ORDER BY c.caught_at DESC LIMIT 200`, before);
  }
  const out = rows.filter((c) => (demo || !c.is_demo) && canSeeCatch(c, req.user, relation(req.user, c.user_id))).slice(0, limit).map((c) => withOwner(c, req.user));
  res.json({ catches: out });
});

// ------------------------------------------------------------------ sessions (fishing trips)
api.get('/sessions', requireAuth, (req, res) => {
  const rows = all(`SELECT s.*, (SELECT COUNT(*) FROM catches c WHERE c.session_id = s.id) catch_count FROM sessions s WHERE s.user_id = ? ORDER BY s.started_at DESC`, req.user.id);
  res.json({ sessions: rows.map((s) => ({ ...s, gear_ids: J(s.gear_ids, []), weather: J(s.weather, {}), media: J(s.media, []), is_demo: !!s.is_demo })) });
});
api.get('/sessions/:id', requireAuth, (req, res) => {
  const s = one('SELECT * FROM sessions WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!s) return bad(res, 'not_found', 404);
  const catches = all('SELECT * FROM catches WHERE session_id = ? ORDER BY caught_at', s.id).map((c) => maskCatch(c, req.user, 'self'));
  res.json({ session: { ...s, gear_ids: J(s.gear_ids, []), weather: J(s.weather, {}), media: J(s.media, []) }, catches });
});
function sessionFields(b, old = {}) {
  return [
    b.started_at ? new Date(b.started_at).toISOString() : old.started_at || new Date().toISOString(),
    b.ended_at === undefined ? old.ended_at ?? null : b.ended_at ? new Date(b.ended_at).toISOString() : null,
    str(b.water_name ?? old.water_name, 120), num(b.lat ?? old.lat), num(b.lng ?? old.lng), str(b.companions ?? old.companions ?? '', 300),
    JSON.stringify(b.gear_ids ?? J(old.gear_ids, [])), JSON.stringify(b.weather ?? J(old.weather, {})), str(b.notes ?? old.notes ?? '', 4000),
    JSON.stringify(b.media ?? J(old.media, [])),
  ];
}
api.post('/sessions', requireAuth, (req, res) => {
  const r = run('INSERT INTO sessions (started_at, ended_at, water_name, lat, lng, companions, gear_ids, weather, notes, media, user_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    ...sessionFields(req.body || {}), req.user.id);
  res.json({ session: one('SELECT * FROM sessions WHERE id = ?', r.lastInsertRowid) });
});
api.put('/sessions/:id', requireAuth, (req, res) => {
  const old = one('SELECT * FROM sessions WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!old) return bad(res, 'not_found', 404);
  run('UPDATE sessions SET started_at=?, ended_at=?, water_name=?, lat=?, lng=?, companions=?, gear_ids=?, weather=?, notes=?, media=? WHERE id = ?',
    ...sessionFields(req.body || {}, old), old.id);
  const achievements = syncAchievements(req.user.id);
  res.json({ session: one('SELECT * FROM sessions WHERE id = ?', old.id), achievements });
});
api.delete('/sessions/:id', requireAuth, (req, res) => {
  res.json({ ok: run('DELETE FROM sessions WHERE id = ? AND user_id = ?', req.params.id, req.user.id).changes > 0 });
});

// ------------------------------------------------------------------ gear
api.get('/gear', requireAuth, (req, res) => {
  res.json({ gear: all('SELECT * FROM gear WHERE user_id = ? ORDER BY type, brand', req.user.id).map((g) => ({ ...g, is_demo: !!g.is_demo })) });
});
const gearVals = (b) => [oneOf(b.type, ['rod', 'reel', 'line', 'lure', 'boat', 'finder', 'other'], 'other'), str(b.brand, 80), str(b.model, 120), str(b.details, 300), str(b.color, 60), str(b.size, 60), str(b.notes, 1000), b.retired ? 1 : 0];
api.post('/gear', requireAuth, (req, res) => {
  const r = run('INSERT INTO gear (type, brand, model, details, color, size, notes, retired, user_id) VALUES (?,?,?,?,?,?,?,?,?)', ...gearVals(req.body || {}), req.user.id);
  syncAchievements(req.user.id);
  res.json({ gear: one('SELECT * FROM gear WHERE id = ?', r.lastInsertRowid) });
});
api.put('/gear/:id', requireAuth, (req, res) => {
  const r = run('UPDATE gear SET type=?, brand=?, model=?, details=?, color=?, size=?, notes=?, retired=? WHERE id = ? AND user_id = ?', ...gearVals(req.body || {}), req.params.id, req.user.id);
  if (!r.changes) return bad(res, 'not_found', 404);
  res.json({ gear: one('SELECT * FROM gear WHERE id = ?', req.params.id) });
});
api.delete('/gear/:id', requireAuth, (req, res) => {
  res.json({ ok: run('DELETE FROM gear WHERE id = ? AND user_id = ?', req.params.id, req.user.id).changes > 0 });
});
api.get('/users/:id/gear', (req, res) => {
  const u = one('SELECT * FROM users WHERE id = ?', req.params.id);
  if (!u) return bad(res, 'not_found', 404);
  if (!allowed(privacyOf(u).gear, relation(req.user, u.id), req.user)) return bad(res, 'private', 403);
  res.json({ gear: all('SELECT id, type, brand, model, details, color, size FROM gear WHERE user_id = ? AND retired = 0', u.id) });
});

// ------------------------------------------------------------------ spots & POIs
api.get('/spots', (req, res) => {
  const uid = req.user?.id || -1;
  const rows = all(`SELECT s.*, u.username FROM spots s LEFT JOIN users u ON u.id = s.user_id
                    WHERE s.user_id IS NULL OR s.user_id = ? OR s.privacy = 'public'`, uid);
  res.json({ spots: rows.map((s) => ({ ...s, mine: s.user_id === uid, is_demo: !!s.is_demo })) });
});
api.post('/spots', requireAuth, (req, res) => {
  const b = req.body || {};
  if (num(b.lat) == null || num(b.lng) == null || !b.name) return bad(res, 'invalid_spot');
  const r = run('INSERT INTO spots (user_id, kind, name, lat, lng, notes, url, privacy) VALUES (?,?,?,?,?,?,?,?)', req.user.id,
    oneOf(b.kind, ['spot', 'ramp', 'shop', 'water', 'permit'], 'spot'), str(b.name, 120), num(b.lat), num(b.lng), str(b.notes || '', 1000),
    /^https?:\/\//.test(b.url || '') ? str(b.url, 400) : null, oneOf(b.privacy, ['private', 'public'], 'private'));
  res.json({ spot: one('SELECT * FROM spots WHERE id = ?', r.lastInsertRowid) });
});
api.put('/spots/:id', requireAuth, (req, res) => {
  const s = one('SELECT * FROM spots WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!s) return bad(res, 'not_found', 404);
  const b = { ...s, ...req.body };
  run('UPDATE spots SET name=?, notes=?, privacy=?, kind=?, url=? WHERE id = ?', str(b.name, 120), str(b.notes, 1000), oneOf(b.privacy, ['private', 'public'], 'private'),
    oneOf(b.kind, ['spot', 'ramp', 'shop', 'water', 'permit'], 'spot'), /^https?:\/\//.test(b.url || '') ? str(b.url, 400) : null, s.id);
  res.json({ spot: one('SELECT * FROM spots WHERE id = ?', s.id) });
});
api.delete('/spots/:id', requireAuth, (req, res) => {
  res.json({ ok: run('DELETE FROM spots WHERE id = ? AND user_id = ?', req.params.id, req.user.id).changes > 0 });
});

// ------------------------------------------------------------------ goals
api.get('/goals', requireAuth, (req, res) => res.json({ goals: all('SELECT * FROM goals WHERE user_id = ? ORDER BY created_at', req.user.id) }));
api.post('/goals', requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.title || num(b.target) == null) return bad(res, 'invalid_goal');
  const r = run('INSERT INTO goals (user_id, title, kind, species, target, year) VALUES (?,?,?,?,?,?)', req.user.id, str(b.title, 120),
    oneOf(b.kind, ['weight', 'length', 'count', 'species', 'hours'], 'count'), v(b.species), num(b.target), num(b.year) || new Date().getFullYear());
  res.json({ goal: one('SELECT * FROM goals WHERE id = ?', r.lastInsertRowid) });
});
api.delete('/goals/:id', requireAuth, (req, res) => res.json({ ok: run('DELETE FROM goals WHERE id = ? AND user_id = ?', req.params.id, req.user.id).changes > 0 }));

// ------------------------------------------------------------------ achievements
api.get('/achievements', (req, res) => {
  const id = req.query.user && req.query.user !== 'me' ? Number(req.query.user) : req.user?.id;
  if (!id) return bad(res, 'auth_required', 401);
  const u = one('SELECT * FROM users WHERE id = ?', id);
  if (!u) return bad(res, 'not_found', 404);
  if (!allowed(privacyOf(u).achievements, relation(req.user, id), req.user)) return bad(res, 'private', 403);
  res.json(progressFor(id));
});

// ------------------------------------------------------------------ competitions
const haversine = (a, b, c, d) => {
  const R = 6371, toR = (x) => (x * Math.PI) / 180;
  const dLat = toR(c - a), dLng = toR(d - b);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a)) * Math.cos(toR(c)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const compOut = (c, viewer) => ({
  ...c, species: J(c.species, []), is_demo: !!c.is_demo, catch_release: !!c.catch_release, photo_required: !!c.photo_required,
  manual_approval: !!c.manual_approval, invite_code: viewer && (viewer.id === c.owner_id || viewer.role === 'admin') ? c.invite_code : undefined,
  participants: one('SELECT COUNT(*) n FROM comp_participants WHERE comp_id = ?', c.id).n,
  joined: viewer ? !!one('SELECT 1 FROM comp_participants WHERE comp_id = ? AND user_id = ?', c.id, viewer.id) : false,
  is_owner: viewer ? viewer.id === c.owner_id : false,
});

api.get('/competitions', (req, res) => {
  const q = req.query;
  let rows = all(`SELECT * FROM competitions WHERE hidden = 0 AND (visibility = 'public' OR owner_id = ? OR id IN (SELECT comp_id FROM comp_participants WHERE user_id = ?)) ORDER BY start_at`,
    req.user?.id || -1, req.user?.id || -1);
  if (q.mine === '1') rows = rows.filter((c) => c.owner_id === req.user?.id || one('SELECT 1 FROM comp_participants WHERE comp_id = ? AND user_id = ?', c.id, req.user?.id || -1));
  if (q.when !== 'all') {
    const now = new Date().toISOString();
    if (q.when === 'past') rows = rows.filter((c) => c.end_at < now).reverse();
    else rows = rows.filter((c) => c.end_at >= now);
  }
  if (q.demo === '0') rows = rows.filter((c) => !c.is_demo);
  const lat = num(q.lat), lng = num(q.lng), radius = num(q.radius);
  rows = rows.map((c) => ({ ...c, distance_km: lat != null && c.lat != null ? Math.round(haversine(lat, lng, c.lat, c.lng)) : null }));
  if (radius && lat != null) rows = rows.filter((c) => c.mode === 'digital' || (c.distance_km != null && c.distance_km <= radius));
  if (q.species) rows = rows.filter((c) => { const s = J(c.species, []); return s.length === 0 || s.includes(q.species); });
  if (q.from) rows = rows.filter((c) => c.end_at >= q.from);
  if (q.to) rows = rows.filter((c) => c.start_at <= q.to + 'T23:59:59');
  if (q.fee_max !== undefined && q.fee_max !== '') rows = rows.filter((c) => (c.entry_fee || 0) <= Number(q.fee_max));
  if (q.format) rows = rows.filter((c) => c.format === q.format);
  if (q.venue) rows = rows.filter((c) => c.venue === q.venue || c.venue === 'mixed');
  if (q.cr === '1') rows = rows.filter((c) => c.catch_release);
  if (q.mode) rows = rows.filter((c) => c.mode === q.mode);
  if (q.q) { const s = String(q.q).toLowerCase(); rows = rows.filter((c) => `${c.title} ${c.location_name} ${c.region} ${c.organiser_name}`.toLowerCase().includes(s)); }
  res.json({ competitions: rows.map((c) => compOut(c, req.user)) });
});

function loadComp(req, res) {
  const c = one('SELECT * FROM competitions WHERE id = ?', req.params.id);
  if (!c || (c.hidden && req.user?.role !== 'admin')) { bad(res, 'not_found', 404); return null; }
  const member = req.user && one('SELECT 1 FROM comp_participants WHERE comp_id = ? AND user_id = ?', c.id, req.user.id);
  if (c.visibility === 'private' && !member && req.user?.id !== c.owner_id && req.query.code !== c.invite_code && req.body?.code !== c.invite_code && req.user?.role !== 'admin') {
    bad(res, 'private_competition', 403); return null;
  }
  return c;
}

api.get('/competitions/invite/:code', (req, res) => {
  const c = one('SELECT id FROM competitions WHERE invite_code = ?', req.params.code);
  if (!c) return bad(res, 'not_found', 404);
  res.json({ id: c.id });
});

api.get('/competitions/:id', (req, res) => {
  const c = loadComp(req, res); if (!c) return;
  const isOrg = req.user && (req.user.id === c.owner_id || req.user.role === 'admin');
  const participants = all(`SELECT p.user_id, p.team_id, u.username, u.display_name, u.avatar_url, u.is_demo FROM comp_participants p JOIN users u ON u.id = p.user_id WHERE p.comp_id = ?`, c.id);
  const teams = all('SELECT * FROM comp_teams WHERE comp_id = ?', c.id);
  const entries = all(`SELECT e.*, u.username, ca.species, ca.weight_g, ca.length_cm, ca.caught_at, ca.media FROM comp_entries e
                       JOIN users u ON u.id = e.user_id JOIN catches ca ON ca.id = e.catch_id WHERE e.comp_id = ? ORDER BY e.created_at DESC`, c.id)
    .filter((e) => e.status === 'approved' || isOrg || e.user_id === req.user?.id).map((e) => ({ ...e, media: J(e.media, []) }));
  const owner = c.owner_id ? one('SELECT id, username, display_name, avatar_url FROM users WHERE id = ?', c.owner_id) : null;
  res.json({ competition: compOut(c, req.user), owner, participants, teams, entries, leaderboard: leaderboard(c) });
});

function compValues(b, user) {
  const scoring = oneOf(b.scoring, ['total_weight', 'total_length', 'biggest', 'biggest_length', 'best3', 'best5'], 'biggest');
  const start = b.start_at && !isNaN(Date.parse(b.start_at)) ? new Date(b.start_at).toISOString() : null;
  const end = b.end_at && !isNaN(Date.parse(b.end_at)) ? new Date(b.end_at).toISOString() : null;
  if (!b.title || !start || !end || end < start) return null;
  return {
    title: str(b.title, 140), description: str(b.description || '', 4000), rules: str(b.rules || '', 6000), prizes: str(b.prizes || '', 2000),
    start_at: start, end_at: end, location_name: str(b.location_name || '', 140), region: str(b.region || '', 80), lat: num(b.lat), lng: num(b.lng),
    species: JSON.stringify((Array.isArray(b.species) ? b.species : []).filter((s) => SPECIES_BY_ID[s])), min_length_cm: num(b.min_length_cm) || 0,
    entry_fee: num(b.entry_fee) || 0, format: oneOf(b.format, ['individual', 'team'], 'individual'), venue: oneOf(b.venue, ['boat', 'kayak', 'shore', 'mixed', 'ice'], 'mixed'),
    catch_release: b.catch_release ? 1 : 0, mode: oneOf(b.mode, ['physical', 'digital'], 'physical'), scoring,
    visibility: oneOf(b.visibility, ['public', 'private'], 'private'), photo_required: b.photo_required === false ? 0 : 1, manual_approval: b.manual_approval ? 1 : 0,
    max_participants: num(b.max_participants), organiser_name: str(b.organiser_name || user.display_name || user.username, 120),
    organiser_contact: str(b.organiser_contact || '', 200), registration_url: /^https?:\/\//.test(b.registration_url || '') ? str(b.registration_url, 400) : null,
  };
}

api.post('/competitions', requireAuth, (req, res) => {
  const val = compValues(req.body || {}, req.user);
  if (!val) return bad(res, 'invalid_competition');
  const cols = Object.keys(val);
  const r = run(`INSERT INTO competitions (${cols.join(',')}, owner_id, invite_code) VALUES (${cols.map(() => '?').join(',')}, ?, ?)`, ...Object.values(val), req.user.id, code());
  const id = Number(r.lastInsertRowid);
  if (req.body.join !== false) run('INSERT OR IGNORE INTO comp_participants (comp_id, user_id) VALUES (?, ?)', id, req.user.id);
  for (const t of (req.body.teams || []).slice(0, 30)) if (t) run('INSERT INTO comp_teams (comp_id, name) VALUES (?, ?)', id, str(t, 60));
  syncAchievements(req.user.id);
  res.json({ competition: compOut(one('SELECT * FROM competitions WHERE id = ?', id), req.user) });
});

api.put('/competitions/:id', requireAuth, (req, res) => {
  const c = one('SELECT * FROM competitions WHERE id = ?', req.params.id);
  if (!c || (c.owner_id !== req.user.id && req.user.role !== 'admin')) return bad(res, 'forbidden', 403);
  const val = compValues({ ...compOut(c, req.user), ...req.body }, req.user);
  if (!val) return bad(res, 'invalid_competition');
  run(`UPDATE competitions SET ${Object.keys(val).map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...Object.values(val), c.id);
  res.json({ competition: compOut(one('SELECT * FROM competitions WHERE id = ?', c.id), req.user) });
});

api.delete('/competitions/:id', requireAuth, (req, res) => {
  const c = one('SELECT * FROM competitions WHERE id = ?', req.params.id);
  if (!c || (c.owner_id !== req.user.id && req.user.role !== 'admin')) return bad(res, 'forbidden', 403);
  run('DELETE FROM competitions WHERE id = ?', c.id);
  res.json({ ok: true });
});

api.post('/competitions/:id/join', requireAuth, (req, res) => {
  const c = loadComp(req, res); if (!c) return;
  if (c.source === 'external') return bad(res, 'external_registration');
  if (c.end_at < new Date().toISOString()) return bad(res, 'competition_ended');
  const count = one('SELECT COUNT(*) n FROM comp_participants WHERE comp_id = ?', c.id).n;
  if (c.max_participants && count >= c.max_participants) return bad(res, 'competition_full');
  let teamId = num(req.body?.team_id);
  if (c.format === 'team' && !teamId && req.body?.team_name) {
    teamId = Number(run('INSERT INTO comp_teams (comp_id, name) VALUES (?, ?)', c.id, str(req.body.team_name, 60)).lastInsertRowid);
  }
  if (teamId && !one('SELECT 1 FROM comp_teams WHERE id = ? AND comp_id = ?', teamId, c.id)) teamId = null;
  run('INSERT INTO comp_participants (comp_id, user_id, team_id) VALUES (?, ?, ?) ON CONFLICT(comp_id, user_id) DO UPDATE SET team_id = excluded.team_id', c.id, req.user.id, teamId);
  if (c.owner_id && c.owner_id !== req.user.id) notify(c.owner_id, 'comp_join', { comp_id: c.id, title: c.title, user: req.user.username });
  syncAchievements(req.user.id);
  res.json({ ok: true });
});
api.post('/competitions/:id/leave', requireAuth, (req, res) => {
  run('DELETE FROM comp_participants WHERE comp_id = ? AND user_id = ?', req.params.id, req.user.id);
  run('DELETE FROM comp_entries WHERE comp_id = ? AND user_id = ?', req.params.id, req.user.id);
  res.json({ ok: true });
});
api.post('/competitions/:id/teams', requireAuth, (req, res) => {
  const c = one('SELECT * FROM competitions WHERE id = ?', req.params.id);
  if (!c || c.owner_id !== req.user.id) return bad(res, 'forbidden', 403);
  if (!req.body?.name) return bad(res, 'invalid_team');
  const r = run('INSERT INTO comp_teams (comp_id, name) VALUES (?, ?)', c.id, str(req.body.name, 60));
  res.json({ team: one('SELECT * FROM comp_teams WHERE id = ?', r.lastInsertRowid) });
});
api.post('/competitions/:id/assign', requireAuth, (req, res) => {
  const c = one('SELECT * FROM competitions WHERE id = ?', req.params.id);
  if (!c || c.owner_id !== req.user.id) return bad(res, 'forbidden', 403);
  run('UPDATE comp_participants SET team_id = ? WHERE comp_id = ? AND user_id = ?', num(req.body.team_id), c.id, num(req.body.user_id));
  res.json({ ok: true });
});

api.post('/competitions/:id/entries', requireAuth, (req, res) => {
  const c = loadComp(req, res); if (!c) return;
  if (!one('SELECT 1 FROM comp_participants WHERE comp_id = ? AND user_id = ?', c.id, req.user.id)) return bad(res, 'not_participant', 403);
  const ca = one('SELECT * FROM catches WHERE id = ? AND user_id = ?', num(req.body?.catch_id), req.user.id);
  if (!ca) return bad(res, 'not_found', 404);
  const species = J(c.species, []);
  if (species.length && !species.includes(ca.species)) return bad(res, 'species_not_allowed');
  if (c.min_length_cm && (ca.length_cm || 0) < c.min_length_cm) return bad(res, 'below_min_length');
  if (ca.caught_at < c.start_at || ca.caught_at > c.end_at) return bad(res, 'outside_window');
  if (c.photo_required && J(ca.media, []).length === 0) return bad(res, 'photo_required');
  const status = c.manual_approval ? 'pending' : 'approved';
  try { run('INSERT INTO comp_entries (comp_id, user_id, catch_id, status) VALUES (?, ?, ?, ?)', c.id, req.user.id, ca.id, status); }
  catch { return bad(res, 'already_entered', 409); }
  if (status === 'pending' && c.owner_id) notify(c.owner_id, 'entry_pending', { comp_id: c.id, title: c.title, user: req.user.username });
  res.json({ ok: true, status });
});
api.post('/entries/:id/review', requireAuth, (req, res) => {
  const e = one('SELECT e.*, c.owner_id, c.title FROM comp_entries e JOIN competitions c ON c.id = e.comp_id WHERE e.id = ?', req.params.id);
  if (!e || (e.owner_id !== req.user.id && req.user.role !== 'admin')) return bad(res, 'forbidden', 403);
  const status = oneOf(req.body?.status, ['approved', 'rejected', 'pending'], 'pending');
  run('UPDATE comp_entries SET status = ?, note = ? WHERE id = ?', status, str(req.body?.note || '', 300), e.id);
  notify(e.user_id, 'entry_reviewed', { comp_id: e.comp_id, title: e.title, status });
  res.json({ ok: true });
});
api.delete('/entries/:id', requireAuth, (req, res) => {
  res.json({ ok: run('DELETE FROM comp_entries WHERE id = ? AND user_id = ?', req.params.id, req.user.id).changes > 0 });
});
api.post('/competitions/:id/finalize', requireAuth, (req, res) => {
  const c = one('SELECT * FROM competitions WHERE id = ?', req.params.id);
  if (!c || (c.owner_id !== req.user.id && req.user.role !== 'admin')) return bad(res, 'forbidden', 403);
  run('UPDATE competitions SET finalized = 1, end_at = min(end_at, ?) WHERE id = ?', new Date().toISOString(), c.id);
  const lb = leaderboard(one('SELECT * FROM competitions WHERE id = ?', c.id));
  lb.individual.forEach((p) => {
    notify(p.user_id, 'comp_result', { comp_id: c.id, title: c.title, rank: p.rank });
    syncAchievements(p.user_id);
  });
  res.json({ leaderboard: lb });
});

api.get('/me/competitions', requireAuth, (req, res) => {
  const comps = all(`SELECT c.* FROM competitions c JOIN comp_participants p ON p.comp_id = c.id WHERE p.user_id = ? ORDER BY c.start_at DESC`, req.user.id);
  res.json({ competitions: comps.map((c) => { const lb = leaderboard(c); const me = lb.individual.find((x) => x.user_id === req.user.id); return { ...compOut(c, req.user), my_rank: me?.rank, my_score: me?.score, unit: me?.unit, field: lb.individual.length }; }), wins: competitionWins(req.user.id) });
});

// ------------------------------------------------------------------ users & social
api.get('/users', requireAuth, (req, res) => {
  const q = `%${String(req.query.q || '').toLowerCase()}%`;
  const rows = all(`SELECT * FROM users WHERE banned = 0 AND (lower(username) LIKE ? OR lower(display_name) LIKE ? OR lower(home_region) LIKE ?) ORDER BY is_demo, username LIMIT 30`, q, q, q);
  res.json({ users: rows.map((u) => publicUser(u, req.user)) });
});

api.get('/users/:id', (req, res) => {
  const u = /^\d+$/.test(req.params.id) ? one('SELECT * FROM users WHERE id = ?', req.params.id) : one('SELECT * FROM users WHERE lower(username) = lower(?)', req.params.id);
  if (!u || u.banned) return bad(res, 'not_found', 404);
  const p = publicUser(u, req.user);
  p.followers = one('SELECT COUNT(*) n FROM follows WHERE followee_id = ?', u.id).n;
  p.following = one('SELECT COUNT(*) n FROM follows WHERE follower_id = ?', u.id).n;
  p.is_following = req.user ? !!one('SELECT 1 FROM follows WHERE follower_id = ? AND followee_id = ?', req.user.id, u.id) : false;
  if (!p.restricted && p.visible?.achievements) { const pr = progressFor(u.id); p.level = pr.level; p.earned = pr.earned; }
  if (!p.restricted && p.visible?.competitions) {
    p.competitions = all(`SELECT c.id, c.title, c.start_at, c.end_at, c.scoring, c.is_demo FROM competitions c JOIN comp_participants pp ON pp.comp_id = c.id WHERE pp.user_id = ? AND c.visibility = 'public' ORDER BY c.start_at DESC`, u.id)
      .map((c) => { const lb = leaderboard(c); return { ...c, rank: lb.individual.find((x) => x.user_id === u.id)?.rank, field: lb.individual.length }; });
  }
  if (!p.restricted && p.visible?.goals) p.goals = all('SELECT * FROM goals WHERE user_id = ?', u.id);
  res.json({ user: p });
});

api.post('/users/:id/follow', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id || !one('SELECT 1 FROM users WHERE id = ?', id)) return bad(res, 'invalid');
  const had = one('SELECT 1 FROM follows WHERE follower_id = ? AND followee_id = ?', req.user.id, id);
  if (had) run('DELETE FROM follows WHERE follower_id = ? AND followee_id = ?', req.user.id, id);
  else { run('INSERT INTO follows (follower_id, followee_id) VALUES (?, ?)', req.user.id, id); notify(id, 'follow', { user: req.user.username, user_id: req.user.id }); }
  res.json({ following: !had });
});
api.get('/users/:id/:list', requireAuth, (req, res) => {
  if (!['followers', 'following'].includes(req.params.list)) return bad(res, 'not_found', 404);
  const sql = req.params.list === 'followers'
    ? 'SELECT u.* FROM follows f JOIN users u ON u.id = f.follower_id WHERE f.followee_id = ?'
    : 'SELECT u.* FROM follows f JOIN users u ON u.id = f.followee_id WHERE f.follower_id = ?';
  res.json({ users: all(sql, req.params.id).map((u) => publicUser(u, req.user)) });
});

// Leaderboards: friends (people I follow + me) or everyone (public catches only)
api.get('/leaderboard', requireAuth, (req, res) => {
  const { scope = 'friends', species = 'gadda', metric = 'heaviest', period = 'year' } = req.query;
  const demo = req.query.demo !== '0';
  let users = scope === 'friends'
    ? all('SELECT * FROM users WHERE id = ? OR id IN (SELECT followee_id FROM follows WHERE follower_id = ?)', req.user.id, req.user.id)
    : all('SELECT * FROM users WHERE banned = 0');
  if (!demo) users = users.filter((u) => !u.is_demo || u.id === req.user.id);
  const since = period === 'year' ? `${new Date().getFullYear()}-01-01` : period === 'month' ? new Date(Date.now() - 30 * 864e5).toISOString() : '0000';
  const rows = [];
  for (const u of users) {
    const rel = relation(req.user, u.id);
    if (!allowed(privacyOf(u).pbs, rel, req.user)) continue;
    const cs = all('SELECT * FROM catches WHERE user_id = ? AND caught_at >= ? AND hidden = 0', u.id, since).filter((c) => canSeeCatch(c, req.user, rel));
    const sp = species === 'all' ? cs : cs.filter((c) => c.species === species);
    if (!sp.length) continue;
    let value, best = null;
    if (metric === 'count') value = sp.length;
    else if (metric === 'species') value = new Set(cs.map((c) => c.species)).size;
    else if (metric === 'longest') { best = sp.reduce((m, c) => ((c.length_cm || 0) > (m?.length_cm || 0) ? c : m), null); value = best?.length_cm || 0; }
    else { best = sp.reduce((m, c) => ((c.weight_g || 0) > (m?.weight_g || 0) ? c : m), null); value = best?.weight_g || 0; }
    if (!value) continue;
    rows.push({ user: { id: u.id, username: u.username, display_name: u.display_name, avatar_url: u.avatar_url, is_demo: !!u.is_demo }, value, catch_id: best?.id, is_me: u.id === req.user.id });
  }
  rows.sort((a, b) => b.value - a.value);
  res.json({ rows: rows.slice(0, 50).map((r, i) => ({ ...r, rank: i + 1 })) });
});

// Personal best comparison between me and another angler
api.get('/compare/:id', requireAuth, (req, res) => {
  const other = one('SELECT * FROM users WHERE id = ?', req.params.id);
  if (!other) return bad(res, 'not_found', 404);
  const rel = relation(req.user, other.id);
  if (!allowed(privacyOf(other).pbs, rel, req.user)) return bad(res, 'private', 403);
  const pbs = (uid, r) => {
    const cs = all('SELECT * FROM catches WHERE user_id = ?', uid).filter((c) => canSeeCatch(c, req.user, r));
    const out = {};
    for (const c of cs) {
      const o = (out[c.species] ||= { weight_g: 0, length_cm: 0, count: 0 });
      o.weight_g = Math.max(o.weight_g, c.weight_g || 0); o.length_cm = Math.max(o.length_cm, c.length_cm || 0); o.count++;
    }
    return out;
  };
  res.json({ me: pbs(req.user.id, 'self'), other: pbs(other.id, rel), other_user: publicUser(other, req.user) });
});

// ------------------------------------------------------------------ groups
const groupOut = (g, viewer) => ({
  ...g, invite_code: viewer && g.owner_id === viewer.id ? g.invite_code : undefined, is_demo: !!g.is_demo, private: !!g.private,
  members: one('SELECT COUNT(*) n FROM group_members WHERE group_id = ?', g.id).n,
  joined: viewer ? !!one('SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?', g.id, viewer.id) : false,
});
api.get('/groups', requireAuth, (req, res) => {
  const rows = all(`SELECT * FROM groups WHERE private = 0 OR id IN (SELECT group_id FROM group_members WHERE user_id = ?) ORDER BY kind, name`, req.user.id);
  res.json({ groups: rows.map((g) => groupOut(g, req.user)) });
});
api.post('/groups', requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.name) return bad(res, 'invalid_group');
  const r = run('INSERT INTO groups (name, description, region, kind, private, owner_id, invite_code) VALUES (?,?,?,?,?,?,?)', str(b.name, 80), str(b.description || '', 1000),
    str(b.region || '', 80), oneOf(b.kind, ['group', 'local'], 'group'), b.private === false ? 0 : 1, req.user.id, code());
  run('INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)', r.lastInsertRowid, req.user.id, 'owner');
  res.json({ group: groupOut(one('SELECT * FROM groups WHERE id = ?', r.lastInsertRowid), req.user) });
});
api.get('/groups/invite/:code', requireAuth, (req, res) => {
  const g = one('SELECT * FROM groups WHERE invite_code = ?', req.params.code);
  if (!g) return bad(res, 'not_found', 404);
  run('INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)', g.id, req.user.id);
  res.json({ id: g.id });
});
api.get('/groups/:id', requireAuth, (req, res) => {
  const g = one('SELECT * FROM groups WHERE id = ?', req.params.id);
  if (!g) return bad(res, 'not_found', 404);
  const member = one('SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?', g.id, req.user.id);
  if (g.private && !member && req.user.role !== 'admin') return bad(res, 'private_group', 403);
  const members = all('SELECT u.*, m.role FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ?', g.id);
  const posts = all(`SELECT p.*, u.username, u.display_name, u.avatar_url FROM group_posts p JOIN users u ON u.id = p.user_id WHERE p.group_id = ? AND p.hidden = 0 ORDER BY p.created_at DESC LIMIT 100`, g.id);
  // group leaderboard: heaviest fish per member this year (catches visible to the viewer)
  const year = `${new Date().getFullYear()}-01-01`;
  const board = members.map((m) => {
    const rel = relation(req.user, m.id);
    const cs = all('SELECT * FROM catches WHERE user_id = ? AND caught_at >= ?', m.id, year).filter((c) => canSeeCatch(c, req.user, rel));
    const best = cs.reduce((a, c) => ((c.weight_g || 0) > (a?.weight_g || 0) ? c : a), null);
    return { user_id: m.id, username: m.username, count: cs.length, best_weight: best?.weight_g || 0, best_species: best?.species };
  }).sort((a, b) => b.best_weight - a.best_weight);
  res.json({ group: groupOut(g, req.user), members: members.map((m) => ({ ...publicUser(m, req.user), role: m.role })), posts, board });
});
api.post('/groups/:id/join', requireAuth, (req, res) => {
  const g = one('SELECT * FROM groups WHERE id = ?', req.params.id);
  if (!g) return bad(res, 'not_found', 404);
  if (g.private && req.body?.code !== g.invite_code) return bad(res, 'invite_required', 403);
  run('INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)', g.id, req.user.id);
  res.json({ ok: true });
});
api.post('/groups/:id/leave', requireAuth, (req, res) => {
  run('DELETE FROM group_members WHERE group_id = ? AND user_id = ?', req.params.id, req.user.id);
  res.json({ ok: true });
});
api.post('/groups/:id/posts', requireAuth, (req, res) => {
  if (!one('SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?', req.params.id, req.user.id)) return bad(res, 'not_member', 403);
  const body = str((req.body?.body || '').trim(), 2000);
  if (!body) return bad(res, 'empty');
  const r = run('INSERT INTO group_posts (group_id, user_id, body) VALUES (?, ?, ?)', req.params.id, req.user.id, body);
  res.json({ post: { ...one('SELECT * FROM group_posts WHERE id = ?', r.lastInsertRowid), username: req.user.username, display_name: req.user.display_name } });
});

// ------------------------------------------------------------------ monthly challenges
api.get('/challenges', requireAuth, (req, res) => {
  const month = new Date().toISOString().slice(0, 7);
  const list = all('SELECT * FROM challenges WHERE month >= ? ORDER BY month LIMIT 3', month);
  const out = list.map((ch) => {
    const from = `${ch.month}-01`; const [y, m] = ch.month.split('-').map(Number);
    const to = new Date(Date.UTC(y, m, 1)).toISOString();
    const rows = all(`SELECT c.*, u.username, u.display_name, u.is_demo u_demo FROM catches c JOIN users u ON u.id = c.user_id
                      WHERE c.caught_at >= ? AND c.caught_at < ? AND c.visibility = 'public' AND c.hidden = 0 ${ch.species ? 'AND c.species = ?' : ''}`, from, to, ...(ch.species ? [ch.species] : []));
    const byUser = {};
    for (const c of rows) {
      const o = (byUser[c.user_id] ||= { user_id: c.user_id, username: c.username, is_demo: !!c.u_demo, value: 0, species: new Set(), count: 0 });
      o.count++; o.species.add(c.species);
      if (ch.metric === 'longest') o.value = Math.max(o.value, c.length_cm || 0);
      else if (ch.metric === 'heaviest') o.value = Math.max(o.value, c.weight_g || 0);
    }
    const standings = Object.values(byUser).map((o) => ({ ...o, value: ch.metric === 'count' ? o.count : ch.metric === 'species' ? o.species.size : o.value, species: undefined }))
      .sort((a, b) => b.value - a.value).slice(0, 20);
    return { ...ch, is_demo: !!ch.is_demo, standings, my: standings.find((s) => s.user_id === req.user.id) || null };
  });
  res.json({ challenges: out });
});

// ------------------------------------------------------------------ notifications & push
api.get('/notifications', requireAuth, (req, res) => {
  const rows = all('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100', req.user.id);
  res.json({ notifications: rows.map((n) => ({ ...n, payload: J(n.payload, {}) })), unread: rows.filter((n) => !n.read).length });
});
api.post('/notifications/read', requireAuth, (req, res) => {
  run('UPDATE notifications SET read = 1 WHERE user_id = ?', req.user.id);
  res.json({ ok: true });
});
api.get('/push/key', (_req, res) => res.json({ publicKey: vapid.publicKey }));
api.post('/push/subscribe', requireAuth, (req, res) => {
  const s = req.body || {};
  if (!s.endpoint || !s.keys) return bad(res, 'invalid_subscription');
  run('INSERT INTO push_subs (endpoint, user_id, keys) VALUES (?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, keys = excluded.keys', s.endpoint, req.user.id, JSON.stringify(s.keys));
  res.json({ ok: true });
});
api.post('/push/unsubscribe', requireAuth, (req, res) => {
  run('DELETE FROM push_subs WHERE endpoint = ? AND user_id = ?', req.body?.endpoint || '', req.user.id);
  res.json({ ok: true });
});
api.post('/push/test', requireAuth, (req, res) => { notify(req.user.id, 'test', {}); res.json({ ok: true }); });

// ------------------------------------------------------------------ reports & moderation
api.post('/reports', requireAuth, (req, res) => {
  const b = req.body || {};
  const type = oneOf(b.target_type, ['catch', 'comment', 'user', 'competition', 'group_post'], null);
  if (!type || !num(b.target_id) || !b.reason) return bad(res, 'invalid_report');
  run('INSERT INTO reports (reporter_id, target_type, target_id, reason) VALUES (?,?,?,?)', req.user.id, type, num(b.target_id), str(b.reason, 1000));
  for (const a of all("SELECT id FROM users WHERE role = 'admin'")) notify(a.id, 'report', { target_type: type, target_id: num(b.target_id) });
  res.json({ ok: true });
});
api.get('/admin/reports', requireAuth, requireAdmin, (req, res) => {
  const rows = all(`SELECT r.*, u.username reporter FROM reports r LEFT JOIN users u ON u.id = r.reporter_id ORDER BY r.status = 'open' DESC, r.created_at DESC LIMIT 200`);
  const preview = (r) => {
    switch (r.target_type) {
      case 'catch': return one('SELECT id, species, notes, user_id, hidden FROM catches WHERE id = ?', r.target_id);
      case 'comment': return one('SELECT id, body, user_id, hidden FROM comments WHERE id = ?', r.target_id);
      case 'user': return one('SELECT id, username, bio, banned FROM users WHERE id = ?', r.target_id);
      case 'competition': return one('SELECT id, title, owner_id, hidden FROM competitions WHERE id = ?', r.target_id);
      case 'group_post': return one('SELECT id, body, user_id, hidden FROM group_posts WHERE id = ?', r.target_id);
    }
  };
  res.json({ reports: rows.map((r) => ({ ...r, target: preview(r) || null })) });
});
api.post('/admin/reports/:id/resolve', requireAuth, requireAdmin, (req, res) => {
  const r = one('SELECT * FROM reports WHERE id = ?', req.params.id);
  if (!r) return bad(res, 'not_found', 404);
  const action = oneOf(req.body?.action, ['dismiss', 'hide', 'ban'], 'dismiss');
  tx(() => {
    if (action === 'hide') {
      const table = { catch: 'catches', comment: 'comments', competition: 'competitions', group_post: 'group_posts' }[r.target_type];
      if (table) run(`UPDATE ${table} SET hidden = 1 WHERE id = ?`, r.target_id);
    }
    if (action === 'ban') {
      const uid = r.target_type === 'user' ? r.target_id
        : one(`SELECT ${r.target_type === 'competition' ? 'owner_id' : 'user_id'} uid FROM ${{ catch: 'catches', comment: 'comments', competition: 'competitions', group_post: 'group_posts' }[r.target_type]} WHERE id = ?`, r.target_id)?.uid;
      if (uid && uid !== req.user.id) run('UPDATE users SET banned = 1, token_version = token_version + 1 WHERE id = ?', uid);
    }
    run("UPDATE reports SET status = 'resolved', resolution = ? WHERE id = ?", action, r.id);
  });
  res.json({ ok: true });
});
api.get('/admin/sources', requireAuth, requireAdmin, (_req, res) => res.json({ sources: all('SELECT * FROM comp_sources') }));
api.post('/admin/sources', requireAuth, requireAdmin, async (req, res) => {
  const { name, url, kind } = req.body || {};
  if (!name || !/^https:\/\//.test(url || '')) return bad(res, 'invalid_source');
  const r = run('INSERT INTO comp_sources (name, url, kind) VALUES (?, ?, ?)', str(name, 80), str(url, 500), oneOf(kind, ['ics', 'json'], 'ics'));
  const src = one('SELECT * FROM comp_sources WHERE id = ?', r.lastInsertRowid);
  res.json({ source: src, result: await syncSource(src) });
});
api.post('/admin/sources/:id/sync', requireAuth, requireAdmin, async (req, res) => {
  const src = one('SELECT * FROM comp_sources WHERE id = ?', req.params.id);
  if (!src) return bad(res, 'not_found', 404);
  res.json({ result: await syncSource(src) });
});
api.delete('/admin/sources/:id', requireAuth, requireAdmin, (req, res) => res.json({ ok: run('DELETE FROM comp_sources WHERE id = ?', req.params.id).changes > 0 }));

api.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'file_too_large' : 'server_error' });
});
