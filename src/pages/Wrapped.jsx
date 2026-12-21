import { useEffect, useMemo, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp, useLoad } from '../lib/store.jsx';
import { api } from '../lib/api.js';
import { tr, getLang } from '../lib/i18n.js';
import { speciesName } from '../../shared/species.js';
import { progression } from '../../shared/pb.js';
import { formatWeight, formatLength, fmtDate, durationH, fmtNum } from '../lib/format.js';
import { lureKey } from '../lib/stats.js';
import { shareStatCard } from '../lib/share.js';
import { useMyCatches } from './PB.jsx';
import FishArt from '../components/FishArt.jsx';
import CatchMedia from '../components/Media.jsx';
import { PageHead, Empty } from '../components/ui.jsx';

export default function Wrapped() {
  const all = useMyCatches();
  const { mine, settings, user, toast } = useApp();
  const L = getLang();
  const nav = useNavigate();
  const years = [...new Set(all.map((c) => new Date(c.caught_at).getFullYear()))].sort().reverse();
  const [year, setYear] = useState(years[0] || new Date().getFullYear());
  const [playing, setPlaying] = useState(false);
  const comps = useLoad(() => api('/me/competitions'), []);
  const data = useMemo(() => {
    const cs = all.filter((c) => new Date(c.caught_at).getFullYear() === year);
    if (!cs.length) return null;
    const sessions = mine.sessions.filter((s) => s.ended_at && new Date(s.started_at).getFullYear() === year && (settings.showDemo || !s.is_demo));
    const hours = sessions.reduce((a, s) => a + durationH(s.started_at, s.ended_at), 0);
    const biggest = cs.reduce((m, c) => ((c.weight_g || 0) > (m?.weight_g || 0) ? c : m), null);
    const by = {}; for (const c of all) (by[c.species] ||= []).push(c);
    const newPBs = [];
    for (const [sp, l] of Object.entries(by)) { const p = progression(l); const inYear = p.weight.filter((x) => new Date(x.catch.caught_at).getFullYear() === year && x.prev); if (inYear.length) newPBs.push({ species: sp, best: inYear.at(-1) }); }
    const count = (fn) => { const m = {}; for (const c of cs) { const k = fn(c); if (k) m[k] = (m[k] || 0) + 1; } return Object.entries(m).sort((a, b) => b[1] - a[1])[0]; };
    const favSp = count((c) => c.species);
    const month = count((c) => String(new Date(c.caught_at).getMonth()));
    const lure = count(lureKey);
    const yearComps = (comps.data?.competitions || []).filter((c) => new Date(c.start_at).getFullYear() === year);
    const memories = [...cs].filter((c) => c.notes || c.media?.length).sort((a, b) => (b.weight_g || 0) - (a.weight_g || 0)).slice(0, 3);
    return { cs, hours, biggest, newPBs, favSp, month, lure, yearComps, memories, species: new Set(cs.map((c) => c.species)).size, released: cs.filter((c) => c.released).length };
  }, [all, year, mine.sessions, comps.data, settings.showDemo]);
  if (!years.length) return <div><PageHead title={tr('Årets fiske', 'Fishing Wrapped')} /><Empty icon="🎁" title={tr('Registrera fångster för att få din årssammanfattning', 'Register catches to get your annual recap')} /></div>;
  const monthName = (m) => new Date(2026, Number(m), 1).toLocaleDateString(L === 'en' ? 'en-GB' : 'sv-SE', { month: 'long' });
  return (
    <div>
      <PageHead title={tr('Årets fiske', 'Fishing Wrapped')} sub={tr('Din personliga, animerade årssammanfattning – redo att delas.', 'Your personal, animated annual recap – ready to share.')} />
      <div className="chips" style={{ marginBottom: 16 }}>{years.map((y) => <button key={y} className={`chip ${y === year ? 'on' : ''}`} onClick={() => setYear(y)}>{y}</button>)}</div>
      {data && (
        <div className="hero" style={{ minHeight: 380, cursor: 'pointer' }} onClick={() => setPlaying(true)}>
          <div className="scene"><CatchMedia c={data.biggest} animate /></div>
          <div className="content" style={{ minHeight: 380 }}>
            <span className="badge pb" style={{ alignSelf: 'flex-start' }}>🎁 WRAPPED {year}</span>
            <div><div className="big">{data.cs.length}<small>{tr('fångster', 'catches')}</small></div><p style={{ marginTop: 8 }}>{tr(`${data.species} arter · ${fmtNum(data.hours)} timmar · ${data.newPBs.length} nya PB`, `${data.species} species · ${fmtNum(data.hours)} hours · ${data.newPBs.length} new PBs`)}</p>
              <button className="btn primary" style={{ marginTop: 14 }}>▶ {tr('Spela upp ditt år', 'Play your year')}</button></div>
          </div>
        </div>
      )}
      {playing && data && <Story year={year} d={data} user={user} monthName={monthName} onClose={() => setPlaying(false)} toast={toast} nav={nav} />}
    </div>
  );
}

function Story({ year, d, user, monthName, onClose, toast }) {
  const L = getLang();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const slides = [
    { bg: ['#1b3a28', '#c6ff3d'], render: () => <><div className="slogan">Mats Fiske PB · Wrapped</div><h2 style={{ marginTop: 12 }}>{tr(`Ditt fiskeår ${year}`, `Your fishing year ${year}`)}</h2><div className="k" style={{ fontSize: 'clamp(90px, 26vw, 200px)' }}>{year}</div><p>{tr('Every catch tells a story. Här är din.', 'Every catch tells a story. Here is yours.')}</p></>, share: { kicker: 'Wrapped', title: tr(`Mitt fiskeår ${year}`, `My fishing year ${year}`), big: d.cs.length, unit: tr(' FISKAR', ' FISH') } },
    { bg: ['#12291c', '#3fb6a8'], render: () => <><h2>{tr('Du landade', 'You landed')}</h2><div className="k">{d.cs.length}</div><p>{tr(`fiskar i ${d.species} olika arter. ${d.released} av dem fick simma tillbaka.`, `fish across ${d.species} species. ${d.released} of them swam free again.`)}</p></>, share: { kicker: tr('Totalt', 'Total'), title: tr(`${d.species} arter`, `${d.species} species`), big: d.cs.length, unit: tr(' FISKAR', ' FISH') } },
    { bg: ['#0d1b2a', '#9fd8ff'], render: () => <><h2>{tr('Tid på vattnet', 'Time on the water')}</h2><div className="k">{fmtNum(d.hours)}</div><p>{tr('timmar loggade fisketurer. Varje minut räknas.', 'hours of logged trips. Every minute counts.')}</p></>, share: { kicker: tr('Fisketimmar', 'Fishing hours'), title: tr('Tid på vattnet', 'Time on the water'), big: fmtNum(d.hours), unit: ' H' } },
    { bg: ['#2a1a00', '#f5cf5b'], render: () => <><h2>{tr('Årets största fisk', 'Biggest fish of the year')}</h2><FishArt species={d.biggest.species} bubbles style={{ width: 'min(420px, 80vw)', height: 170 }} /><div className="k" style={{ fontSize: 'clamp(60px, 16vw, 120px)' }}>{formatWeight(d.biggest.weight_g)}</div><p>{speciesName(d.biggest.species, L)} · {formatLength(d.biggest.length_cm)} · {fmtDate(d.biggest.caught_at)}</p></>, share: { kicker: tr('Årets största', 'Biggest of the year'), title: speciesName(d.biggest.species, L), big: formatWeight(d.biggest.weight_g).replace(/ (kg|g)/, ''), unit: d.biggest.weight_g >= 1000 ? ' KG' : ' G', species: d.biggest.species } },
    { bg: ['#1b3a28', '#f5cf5b'], render: () => <><h2>{tr('Nya personbästan', 'New personal bests')}</h2><div className="k">{d.newPBs.length}</div><div className="col" style={{ gap: 6, marginTop: 10 }}>{d.newPBs.slice(0, 5).map((p) => <span key={p.species} className="badge pb" style={{ fontSize: 14 }}>🏆 {speciesName(p.species, L)} {formatWeight(p.best.catch.weight_g)}</span>)}</div><p>{d.newPBs.length ? 'Every PB makes history.' : tr('Nästa år är ditt rekordår!', 'Next year is your record year!')}</p></>, share: { kicker: tr('Personbästan', 'Personal bests'), title: tr('Nya rekord i år', 'New records this year'), big: d.newPBs.length, unit: ' PB' } },
    { bg: ['#12291c', '#7bd389'], render: () => <><h2>{tr('Din favoritart', 'Your favourite species')}</h2><FishArt species={d.favSp[0]} style={{ width: 'min(420px, 80vw)', height: 170 }} /><div className="k" style={{ fontSize: 'clamp(54px, 14vw, 110px)' }}>{speciesName(d.favSp[0], L)}</div><p>{tr(`${d.favSp[1]} fångster`, `${d.favSp[1]} catches`)}</p></>, share: { kicker: tr('Favoritart', 'Favourite species'), title: speciesName(d.favSp[0], L), big: d.favSp[1], unit: tr(' ST', ' FISH'), species: d.favSp[0] } },
    { bg: ['#140f1f', '#e86a92'], render: () => <><h2>{tr('Bästa månaden', 'Most successful month')}</h2><div className="k" style={{ fontSize: 'clamp(60px, 16vw, 130px)', textTransform: 'capitalize' }}>{monthName(d.month[0])}</div><p>{tr(`${d.month[1]} fångster`, `${d.month[1]} catches`)}</p></>, share: { kicker: tr('Bästa månaden', 'Best month'), title: monthName(d.month[0]), big: d.month[1], unit: tr(' FISKAR', ' FISH') } },
    ...(d.lure ? [{ bg: ['#2a1400', '#ff9f68'], render: () => <><h2>{tr('Ditt favoritbete', 'Your favourite lure')}</h2><div className="k" style={{ fontSize: 'clamp(40px, 10vw, 84px)' }}>{d.lure[0]}</div><p>{tr(`${d.lure[1]} fiskar på kroken`, `${d.lure[1]} fish hooked`)}</p></>, share: { kicker: tr('Favoritbete', 'Favourite lure'), title: d.lure[0], big: d.lure[1], unit: tr(' FISKAR', ' FISH') } }] : []),
    ...(d.yearComps.length ? [{ bg: ['#1a1a2e', '#b08cff'], render: () => <><h2>{tr('Tävlingsåret', 'Your competition year')}</h2><div className="k">{d.yearComps.length}</div><div className="col" style={{ gap: 6, marginTop: 10 }}>{d.yearComps.slice(0, 4).map((c) => <span key={c.id} className="badge" style={{ fontSize: 14 }}>{c.my_rank === 1 ? '👑' : '🚩'} {c.title} · #{c.my_rank || '–'}</span>)}</div><p>{tr('tävlingar', 'competitions')}</p></>, share: { kicker: tr('Tävlingar', 'Competitions'), title: tr('Mitt tävlingsår', 'My competition year'), big: d.yearComps.length, unit: '' } }] : []),
    ...(d.memories.length ? [{ bg: ['#0a140e', '#c6ff3d'], render: () => <><h2>{tr('Favoritminnen', 'Favourite memories')}</h2><div className="grid g3" style={{ marginTop: 18, width: 'min(680px, 90vw)' }}>{d.memories.map((c) => <div key={c.id} style={{ borderRadius: 16, overflow: 'hidden', aspectRatio: '3/4', position: 'relative' }}><CatchMedia c={c} /><div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: 8, background: 'linear-gradient(transparent, rgba(0,0,0,.85))', fontSize: 12, textAlign: 'left' }}><b>{speciesName(c.species, L)}</b><br />{formatWeight(c.weight_g)}</div></div>)}</div><p style={{ fontStyle: 'italic' }}>“{(d.memories.find((m) => m.notes)?.notes || '').slice(0, 120)}”</p></>, share: { kicker: tr('Favoritminne', 'Favourite memory'), title: speciesName(d.memories[0].species, L), big: formatWeight(d.memories[0].weight_g).replace(/ (kg|g)/, ''), unit: ' KG', species: d.memories[0].species } }] : []),
    { bg: ['#1b3a28', '#c6ff3d'], render: () => <><div className="slogan">Every catch tells a story.</div><h2 style={{ fontSize: 'clamp(34px, 8vw, 64px)', marginTop: 10 }}>Every PB<br />makes <span style={{ color: 'var(--lime)' }}>history.</span></h2><p>{tr(`Tack för ${year}, @${user?.username}. Vi ses på vattnet!`, `Thanks for ${year}, @${user?.username}. See you on the water!`)}</p></>, share: { kicker: 'Wrapped', title: tr(`Mitt fiskeår ${year}`, `My fishing year ${year}`), big: d.cs.length, unit: tr(' FISKAR', ' FISH') } },
  ];
  const next = useCallback(() => setI((x) => (x < slides.length - 1 ? x + 1 : x)), [slides.length]);
  const prev = () => setI((x) => Math.max(0, x - 1));
  useEffect(() => { if (paused) return; const t = setTimeout(() => (i < slides.length - 1 ? next() : null), 6000); return () => clearTimeout(t); }, [i, paused, next, slides.length]);
  useEffect(() => { const k = (e) => { if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); document.body.style.overflow = 'hidden'; return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; }; }, [next, onClose]);
  const s = slides[i];
  return (
    <div className="wrapped">
      <div className="bars">{slides.map((_, n) => <i key={n} className={n < i ? 'done' : n === i && !paused ? 'now' : n === i ? 'done' : ''} style={{ '--dur': '6s' }}><b key={`${i}-${paused}`} /></i>)}</div>
      <div className="slide" key={i}>
        <div className="blob" style={{ width: 380, height: 380, background: s.bg[1], top: '8%', left: '-10%' }} />
        <div className="blob" style={{ width: 420, height: 420, background: s.bg[0], bottom: '-10%', right: '-15%', animationDelay: '-3s' }} />
        <div className="tap l" onClick={prev} /><div className="tap r" onClick={next} />
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>{s.render()}</div>
      </div>
      <div className="controls">
        <button className="btn" style={{ background: 'rgba(255,255,255,.1)', color: '#fff' }} onClick={() => setPaused(!paused)}>{paused ? '▶' : '⏸'}</button>
        <button className="btn primary" onClick={() => { setPaused(true); shareStatCard({ ...s.share, seed: year + i, filename: `wrapped-${year}-${i + 1}.png` }).catch(() => toast(tr('Kunde inte dela', 'Could not share'), 'error')); }}>⤴ {tr('Dela', 'Share')}</button>
        <button className="btn" style={{ background: 'rgba(255,255,255,.1)', color: '#fff' }} onClick={onClose}>✕</button>
      </div>
    </div>
  );
}
