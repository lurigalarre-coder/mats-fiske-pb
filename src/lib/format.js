import { locale, tr } from './i18n.js';
import { formatWeight, formatLength } from '../../shared/pb.js';
export { formatWeight, formatLength };

export const fmtDate = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => (d ? new Date(d).toLocaleDateString(locale(), opts) : '');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString(locale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
export const fmtTime = (d) => (d ? new Date(d).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) : '');
export const fmtNum = (n, d = 0) => (n == null || isNaN(n) ? '–' : Number(n).toLocaleString(locale(), { maximumFractionDigits: d, minimumFractionDigits: 0 }));
export const kg = (g) => (g ? (g / 1000).toLocaleString(locale(), { maximumFractionDigits: 2 }) : '–');
export const pctText = (p) => (p == null ? '' : `${p >= 0 ? '+' : ''}${p.toFixed(1)} %`);

export function since(d) {
  if (!d) return '';
  const days = Math.floor((Date.now() - new Date(d)) / 864e5);
  if (days < 1) return tr('idag', 'today');
  if (days === 1) return tr('igår', 'yesterday');
  if (days < 31) return tr(`${days} dagar sedan`, `${days} days ago`);
  const months = Math.floor(days / 30.4);
  if (months < 12) return tr(`${months} mån sedan`, `${months} mo ago`);
  const y = Math.floor(months / 12), m = months % 12;
  return tr(`${y} år${m ? ` ${m} mån` : ''} sedan`, `${y} yr${m ? ` ${m} mo` : ''} ago`);
}
export const durationH = (a, b) => (a && b ? Math.max(0, (new Date(b) - new Date(a)) / 36e5) : 0);
export const fmtDuration = (h) => { const hh = Math.floor(h); const mm = Math.round((h - hh) * 60); return `${hh} h ${mm} min`; };
// Datetime-local input value from Date
export const toLocalInput = (d = new Date()) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
