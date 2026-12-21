// Generates shareable PNG cards (PB cards, trip summaries, Wrapped slides) on a canvas,
// then uses the Web Share API with files, falling back to a download.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import FishArt from '../components/FishArt.jsx';
import Scene from '../components/Scene.jsx';
import { speciesName } from '../../shared/species.js';
import { formatWeight, formatLength } from '../../shared/pb.js';
import { tr, getLang } from './i18n.js';
import { fmtDate } from './format.js';

const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
async function svgToImg(el, w, h) {
  let markup = renderToStaticMarkup(el);
  if (!markup.includes('xmlns=')) markup = markup.replace('<svg', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"`);
  return loadImg(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`);
}
function cover(ctx, img, x, y, w, h) {
  const r = Math.max(w / img.width, h / img.height);
  const iw = img.width * r, ih = img.height * r;
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}
async function fonts() { try { await document.fonts.load('800 100px "Barlow Condensed"'); await document.fonts.load('600 20px Inter'); } catch { /* ignore */ } }

export async function canvasToFileShare(canvas, filename, title) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  const file = new File([blob], filename, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title, text: `${title} — Every catch tells a story. Every PB makes history. #MatsFiskePB` }); return 'shared'; }
    catch (e) { if (e.name === 'AbortError') return 'aborted'; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'downloaded';
}

function brand(ctx, W, H) {
  ctx.fillStyle = '#c6ff3d';
  ctx.font = '800 44px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MATS FISKE', 64, 96);
  ctx.fillStyle = '#ffffff'; ctx.fillText('PB', 64 + ctx.measureText('MATS FISKE ').width, 96);
  ctx.font = '600 24px Inter, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.textAlign = 'center';
  ctx.fillText('Every catch tells a story. Every PB makes history.', W / 2, H - 52);
}

export async function renderPBCard(c, user, pb) {
  await fonts();
  const W = 1080, H = 1350, L = getLang();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const photo = c.media?.find((m) => m.type !== 'video');
  if (photo) { try { cover(ctx, await loadImg(photo.url), 0, 0, W, H); } catch { cover(ctx, await svgToImg(createElement(Scene, { seed: c.id || 3 }), 800, 500), 0, 0, W, H); } }
  else {
    cover(ctx, await svgToImg(createElement(Scene, { seed: c.id || 3 }), 800, 500), 0, 0, W, H);
    ctx.drawImage(await svgToImg(createElement(FishArt, { species: c.species, animate: false }), 300, 160), 90, 360, 900, 480);
  }
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(5,10,7,.55)'); g.addColorStop(0.35, 'rgba(5,10,7,.05)'); g.addColorStop(0.62, 'rgba(5,10,7,.55)'); g.addColorStop(1, 'rgba(5,10,7,.96)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  brand(ctx, W, H);
  // ribbon
  const label = pb?.isPB || pb == null ? tr('PERSONBÄSTA', 'PERSONAL BEST') : tr('FÅNGST', 'CATCH');
  ctx.font = '800 30px "Barlow Condensed", sans-serif';
  const rw = ctx.measureText(label).width + 48;
  ctx.fillStyle = '#c6ff3d'; roundRect(ctx, W - rw - 64, 58, rw, 54, 27); ctx.fill();
  ctx.fillStyle = '#0d1404'; ctx.textAlign = 'center'; ctx.fillText(label, W - 64 - rw / 2, 96);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#c6ff3d'; ctx.font = '700 40px "Barlow Condensed", sans-serif';
  ctx.fillText(speciesName(c.species, L).toUpperCase(), 64, H - 430);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 210px "Barlow Condensed", sans-serif';
  const big = c.weight_g ? formatWeight(c.weight_g).replace(' kg', '') : formatLength(c.length_cm).replace(' cm', '');
  ctx.fillText(big, 58, H - 250);
  const bw = ctx.measureText(big).width;
  ctx.font = '700 70px "Barlow Condensed", sans-serif'; ctx.fillStyle = '#c6ff3d';
  ctx.fillText(c.weight_g ? (c.weight_g < 1000 ? 'G' : 'KG') : 'CM', 70 + bw, H - 250);
  ctx.font = '600 34px Inter, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.9)';
  const bits = [c.weight_g && c.length_cm ? formatLength(c.length_cm) : null, fmtDate(c.caught_at), c.location_privacy !== 'hidden' && c.water_name ? c.water_name : null].filter(Boolean);
  ctx.fillText(bits.join('  ·  '), 64, H - 185);
  const imp = pb?.weight?.improvement ?? pb?.length?.improvement;
  if (imp) { ctx.fillStyle = '#c6ff3d'; ctx.font = '700 32px Inter, sans-serif'; ctx.fillText(`▲ ${imp.toFixed(1)} % ${tr('bättre än tidigare PB', 'better than previous PB')}`, 64, H - 135); }
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = '600 28px Inter, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(`@${user?.username || c.owner?.username || ''}`, W - 64, H - 430);
  return cv;
}

export async function sharePBCard(c, user, pb) {
  const cv = await renderPBCard(c, user, pb);
  return canvasToFileShare(cv, `pb-${c.species}-${(c.caught_at || '').slice(0, 10)}.png`, `${speciesName(c.species, getLang())} ${c.weight_g ? formatWeight(c.weight_g) : formatLength(c.length_cm)}`);
}

/** Generic stat card used by trip summaries and Wrapped. */
export async function shareStatCard({ kicker, title, big, unit, lines = [], seed = 5, species, filename = 'mats-fiske-pb.png' }) {
  await fonts();
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  cover(ctx, await svgToImg(createElement(Scene, { seed }), 800, 500), 0, 0, W, H);
  if (species) ctx.drawImage(await svgToImg(createElement(FishArt, { species, animate: false }), 300, 160), 140, 300, 800, 427);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(5,10,7,.6)'); g.addColorStop(0.5, 'rgba(5,10,7,.35)'); g.addColorStop(1, 'rgba(5,10,7,.97)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  brand(ctx, W, H);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#c6ff3d'; ctx.font = '700 40px "Barlow Condensed", sans-serif'; ctx.fillText(String(kicker || '').toUpperCase(), 64, H - 560);
  ctx.fillStyle = '#fff'; ctx.font = '800 76px "Barlow Condensed", sans-serif'; wrap(ctx, String(title || '').toUpperCase(), 64, H - 480, W - 128, 78);
  if (big != null) { ctx.fillStyle = '#c6ff3d'; ctx.font = '800 200px "Barlow Condensed", sans-serif'; ctx.fillText(String(big), 58, H - 250); const bw = ctx.measureText(String(big)).width; if (unit) { ctx.font = '700 64px "Barlow Condensed", sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(unit, 72 + bw, H - 250); } }
  ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.font = '600 32px Inter, sans-serif';
  lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, 64, H - 190 + i * 44));
  return canvasToFileShare(cv, filename, title);
}

function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function wrap(ctx, text, x, y, max, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const w of words) { const t = line ? `${line} ${w}` : w; if (ctx.measureText(t).width > max && line) { ctx.fillText(line, x, yy); line = w; yy += lh; } else line = t; }
  ctx.fillText(line, x, yy);
}
