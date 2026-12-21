// Full-screen animated record-breaking experience shown when a new personal best is registered.
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import FishArt from './FishArt.jsx';
import { useApp } from '../lib/store.jsx';
import { tr, getLang, locale } from '../lib/i18n.js';
import { speciesName } from '../../shared/species.js';
import { formatWeight, formatLength } from '../../shared/pb.js';
import { sharePBCard } from '../lib/share.js';
import { ACHIEVEMENTS } from '../../shared/achievements.js';

export default function Celebration() {
  const { celebration, setCelebration, user, toast } = useApp();
  const canvas = useRef(null);
  const nav = useNavigate();
  useEffect(() => {
    if (!celebration || !canvas.current) return;
    if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
    const cv = canvas.current, ctx = cv.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const resize = () => { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
    resize();
    const colors = ['#c6ff3d', '#f5cf5b', '#ffffff', '#9fd8ff', '#a6e01f'];
    const parts = Array.from({ length: 220 }, () => ({ x: cv.width / 2, y: cv.height * 0.45, vx: (Math.random() - 0.5) * 22 * dpr, vy: (Math.random() * -18 - 6) * dpr, g: 0.38 * dpr, s: (Math.random() * 6 + 3) * dpr, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: colors[Math.floor(Math.random() * colors.length)], life: 1 }));
    const rings = [];
    let raf, t = 0;
    const loop = () => {
      t++;
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (t % 40 === 1 && t < 200) rings.push({ r: 10, a: 0.6 });
      for (const r of rings) { r.r += 6 * dpr; r.a *= 0.97; ctx.strokeStyle = `rgba(198,255,61,${r.a})`; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(cv.width / 2, cv.height * 0.42, r.r, 0, Math.PI * 2); ctx.stroke(); }
      for (const p of parts) {
        p.vy += p.g; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life -= 0.004;
        ctx.save(); ctx.globalAlpha = Math.max(0, p.life); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore();
      }
      if (t < 420) raf = requestAnimationFrame(loop);
    };
    loop();
    window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [celebration]);
  if (!celebration) return null;
  const { pb, catch: c, achievements = [], kind } = celebration;
  const L = getLang();
  const close = () => setCelebration(null);
  if (kind === 'achievements') {
    return (
      <div className="celebrate" onClick={close}>
        <canvas ref={canvas} />
        <div className="inner">
          <div className="ribbon">{tr('Nytt märke', 'New badge')}</div>
          {achievements.map((code) => { const a = ACHIEVEMENTS.find((x) => x.code === code); return a && <div key={code} style={{ marginTop: 22 }}><div className="huge" style={{ fontSize: 90 }}>{a.icon}</div><h2>{a[L][0]}</h2><p className="muted">{a[L][1]} · +{a.xp} XP</p></div>; })}
          <button className="btn primary" style={{ marginTop: 26 }}>{tr('Grymt!', 'Awesome!')}</button>
        </div>
      </div>
    );
  }
  const isW = !!pb.weight;
  const main = isW ? formatWeight(c.weight_g) : formatLength(c.length_cm);
  const delta = isW ? pb.weight : pb.length;
  return (
    <div className="celebrate">
      <canvas ref={canvas} />
      <div className="inner">
        <div className="ribbon">{pb.firstOfSpecies ? tr('Första fångsten av arten', 'First of the species') : tr('Nytt personbästa', 'New personal best')}</div>
        <div className="fishwrap"><FishArt species={c.species} bubbles style={{ height: '100%', width: '100%' }} /></div>
        <div className="upper" style={{ color: '#c6ff3d', marginBottom: 6 }}>{speciesName(c.species, L)}</div>
        <div className="huge">{main}</div>
        {pb.weight && pb.length && <div className="num" style={{ fontSize: 28, marginTop: 6 }}>{formatLength(c.length_cm)}</div>}
        {delta?.prev != null && (
          <div style={{ marginTop: 16 }}>
            <span className="delta">
              <span className="dim">{tr('Tidigare', 'Previous')}: {isW ? formatWeight(delta.prev) : formatLength(delta.prev)}</span>
              <span style={{ color: '#c6ff3d' }}>▲ {delta.improvement?.toLocaleString(locale(), { maximumFractionDigits: 1 })} %</span>
            </span>
          </div>
        )}
        <p className="slogan" style={{ marginTop: 22 }}>Every PB makes history.</p>
        <div className="row" style={{ justifyContent: 'center', marginTop: 22, flexWrap: 'wrap' }}>
          <button className="btn primary" onClick={async () => { try { await sharePBCard(c, user, pb); } catch { toast(tr('Kunde inte dela', 'Could not share'), 'error'); } }}>⤴ {tr('Dela PB-kort', 'Share PB card')}</button>
          {typeof c.id === 'number' && <button className="btn" onClick={() => { close(); nav(`/catch/${c.id}`); }}>{tr('Visa fångst', 'View catch')}</button>}
          <button className="btn ghost" style={{ color: '#fff' }} onClick={() => { close(); if (achievements.length) setTimeout(() => setCelebration({ kind: 'achievements', achievements }), 200); }}>{tr('Stäng', 'Close')}</button>
        </div>
      </div>
    </div>
  );
}
