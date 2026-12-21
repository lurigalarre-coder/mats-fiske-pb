// Central access rules. Every read of user-owned data goes through these helpers so that
// private data (exact coordinates, private catches, hidden profile sections) never leaves the server.
import { one, J } from './db.js';

export const DEFAULT_PRIVACY = {
  profile: 'public',      // public | followers | private
  stats: 'followers',
  pbs: 'public',
  gear: 'followers',
  competitions: 'public',
  goals: 'private',
  achievements: 'public',
  defaultCatchVisibility: 'followers',
  defaultLocationPrivacy: 'hidden',
};

export const privacyOf = (u) => ({ ...DEFAULT_PRIVACY, ...J(u.privacy, {}) });

export function relation(viewer, ownerId) {
  if (!viewer) return 'anon';
  if (viewer.id === ownerId) return 'self';
  const f = one('SELECT 1 FROM follows WHERE follower_id = ? AND followee_id = ?', viewer.id, ownerId);
  return f ? 'follower' : 'other';
}

export function allowed(level, rel, viewer) {
  if (rel === 'self' || viewer?.role === 'admin' && level !== 'private') return true;
  if (level === 'public') return true;
  if (level === 'followers') return rel === 'follower';
  return false;
}

// Approximate position: snap to a ~10 km grid so the real spot cannot be inferred.
const snap = (v, step) => Math.round(v / step) * step;

export function maskCatch(c, viewer, rel) {
  const self = rel === 'self';
  const out = { ...c, media: J(c.media, []) };
  delete out.client_id;
  if (self) return out;
  if (c.location_privacy === 'exact') return out;
  if (c.location_privacy === 'approx' && c.lat != null) {
    out.lat = snap(c.lat, 0.1); out.lng = snap(c.lng, 0.2);
    out.location_approx = true;
    out.water_name = null;
  } else {
    out.lat = null; out.lng = null; out.water_name = null; out.location_hidden = true;
  }
  // never leak session linkage or gear ids to others
  delete out.session_id;
  return out;
}

export function canSeeCatch(c, viewer, rel) {
  if (rel === 'self') return true;
  if (c.hidden) return viewer?.role === 'admin';
  return allowed(c.visibility || 'followers', rel, viewer);
}

export function publicUser(u, viewer) {
  if (!u) return null;
  const rel = relation(viewer, u.id);
  const p = privacyOf(u);
  const base = {
    id: u.id, username: u.username, display_name: u.display_name, avatar_url: u.avatar_url, cover_url: u.cover_url,
    is_demo: !!u.is_demo, relation: rel,
  };
  if (!allowed(p.profile, rel, viewer)) return { ...base, restricted: true };
  return {
    ...base, bio: u.bio, home_region: u.home_region,
    fav_species: J(u.fav_species, []), fav_methods: J(u.fav_methods, []),
    created_at: u.created_at,
    visible: Object.fromEntries(['stats', 'pbs', 'gear', 'competitions', 'goals', 'achievements'].map((k) => [k, allowed(p[k], rel, viewer)])),
  };
}

export const selfUser = (u) => {
  const { password_hash, token_version, ...rest } = u;
  return { ...rest, fav_species: J(u.fav_species, []), fav_methods: J(u.fav_methods, []), privacy: privacyOf(u), is_demo: !!u.is_demo };
};
