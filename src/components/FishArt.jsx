// Animated, parametric fish illustration — one component draws every species
// using the palette and pattern from the shared species catalogue.
import { useId } from 'react';
import { SPECIES_BY_ID } from '../../shared/species.js';

export default function FishArt({ species = 'gadda', animate = true, className = '', style, bubbles = false }) {
  const s = SPECIES_BY_ID[species] || SPECIES_BY_ID.ovrigt;
  const uid = useId().replace(/:/g, '');
  const W = 300;
  const ratio = Math.min(s.shape, 8);
  const H = Math.max(36, Math.min(130, 300 / ratio * 1.15));
  const cy = 80, x0 = 30, x1 = 250; // nose at x1, tail base at x0
  const h = H / 2;
  const flat = s.id === 'piggvar' || s.id === 'halleflundra';
  const eel = s.id === 'al';
  const body = eel
    ? `M ${x1} ${cy} C ${x1 - 20} ${cy - h * 0.8}, ${x0 + 60} ${cy - h * 0.6}, ${x0} ${cy - 3} L ${x0} ${cy + 3} C ${x0 + 60} ${cy + h * 0.6}, ${x1 - 20} ${cy + h * 0.8}, ${x1} ${cy} Z`
    : `M ${x1} ${cy} C ${x1 - 18} ${cy - h * 1.05}, ${x1 - 110} ${cy - h * (flat ? 1.5 : 1.12)}, ${x0 + 40} ${cy - h * 0.55} Q ${x0 + 12} ${cy - h * 0.2}, ${x0} ${cy} Q ${x0 + 12} ${cy + h * 0.2}, ${x0 + 40} ${cy + h * 0.55} C ${x1 - 110} ${cy + h * (flat ? 1.5 : 1.08)}, ${x1 - 18} ${cy + h * 0.95}, ${x1} ${cy} Z`;
  const tail = eel ? '' : `M ${x0 + 4} ${cy} L ${x0 - 22} ${cy - h * 0.95 - 6} Q ${x0 - 12} ${cy}, ${x0 - 22} ${cy + h * 0.95 + 6} Z`;
  const pat = [];
  const rnd = (i) => ((Math.sin(i * 12.9898 + s.id.length * 78.233) * 43758.5453) % 1 + 1) % 1;
  const clip = `url(#clip-${uid})`;
  switch (s.pattern) {
    case 'bars': for (let i = 0; i < 6; i++) { const x = x0 + 60 + i * 26; pat.push(<path key={i} d={`M ${x} ${cy - h * 1.2} q 6 ${h} -2 ${h * 1.7}`} stroke="#1d2a12" strokeOpacity=".55" strokeWidth={10 - i * 0.6} fill="none" strokeLinecap="round" />); } break;
    case 'spots': for (let i = 0; i < 34; i++) pat.push(<ellipse key={i} cx={x0 + 40 + rnd(i) * 170} cy={cy - h + rnd(i + 99) * h * 1.6} rx={5 + rnd(i + 3) * 3} ry={2.5 + rnd(i + 5) * 1.6} fill="#f2eab4" opacity=".55" />); break;
    case 'redspots': for (let i = 0; i < 26; i++) pat.push(<circle key={i} cx={x0 + 50 + rnd(i) * 170} cy={cy - h * 0.8 + rnd(i + 50) * h * 1.3} r={2 + rnd(i + 7) * 2.5} fill={i % 3 ? '#2a1f10' : '#d23b2b'} stroke={i % 3 ? 'none' : '#f6e7c6'} strokeWidth="1" opacity=".75" />); break;
    case 'xspots': for (let i = 0; i < 16; i++) { const x = x0 + 60 + rnd(i) * 150, y = cy - h * 0.8 + rnd(i + 20) * h * 0.9; pat.push(<path key={i} d={`M ${x - 3} ${y - 3} l 6 6 M ${x + 3} ${y - 3} l -6 6`} stroke="#25313b" strokeWidth="1.6" opacity=".7" />); } break;
    case 'rainbow': pat.push(<rect key="r" x={x0} y={cy - 6} width={x1 - x0} height={12} fill="#e2557a" opacity=".55" />); for (let i = 0; i < 40; i++) pat.push(<circle key={i} cx={x0 + 30 + rnd(i) * 200} cy={cy - h + rnd(i + 30) * h * 1.6} r={1.6} fill="#1d2410" opacity=".7" />); break;
    case 'marble': for (let i = 0; i < 14; i++) pat.push(<ellipse key={i} cx={x0 + 30 + rnd(i) * 190} cy={cy - h * 0.7 + rnd(i + 12) * h * 1.2} rx={10 + rnd(i) * 9} ry={5 + rnd(i + 2) * 5} fill="#1f1d10" opacity=".28" />); break;
    case 'paledots': for (let i = 0; i < 26; i++) pat.push(<circle key={i} cx={x0 + 40 + rnd(i) * 180} cy={cy - h * 0.9 + rnd(i + 40) * h * 1.1} r={2.2} fill="#f6d9c5" opacity=".7" />); break;
    case 'smallspots': for (let i = 0; i < 30; i++) pat.push(<circle key={i} cx={x0 + 50 + rnd(i) * 170} cy={cy - h * 0.8 + rnd(i + 40) * h * 0.9} r={1.5 + rnd(i) * 1.4} fill="#2a2a22" opacity=".55" />); break;
    case 'scales': for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) pat.push(<path key={`${r}-${i}`} d={`M ${x0 + 50 + i * 20 + (r % 2) * 10} ${cy - h * 0.7 + r * h * 0.42} a 9 9 0 0 1 0 14`} stroke="#000" strokeOpacity=".16" fill="none" strokeWidth="1.4" />); break;
    case 'waves': for (let i = 0; i < 9; i++) pat.push(<path key={i} d={`M ${x0 + 50 + i * 20} ${cy - h} q 8 ${h * 0.4} 0 ${h * 0.8}`} stroke="#0e2a2a" strokeWidth="3.5" fill="none" opacity=".65" />); break;
    case 'stripe': pat.push(<path key="s" d={`M ${x0 + 20} ${cy + 2} Q ${x0 + 120} ${cy - 10}, ${x1 - 20} ${cy - 2}`} stroke="#1f2a12" strokeWidth="7" opacity=".55" fill="none" strokeLinecap="round" />); break;
    default: break;
  }
  const dorsalX = s.id === 'gadda' || s.id === 'musky' ? x0 + 52 : x0 + 105;
  const dorsalLen = s.id === 'gadda' || s.id === 'musky' ? 36 : s.pattern === 'bars' && s.id !== 'musky' ? 80 : 50;
  return (
    <svg viewBox={`0 0 ${W} 160`} className={className} style={style} aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id={`g-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={s.back} />
          <stop offset=".55" stopColor={mix(s.back, s.belly, 0.55)} />
          <stop offset="1" stopColor={s.belly} />
        </linearGradient>
        <radialGradient id={`sh-${uid}`} cx=".7" cy=".3" r=".7"><stop offset="0" stopColor="#fff" stopOpacity=".35" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <clipPath id={`clip-${uid}`}><path d={body} /></clipPath>
      </defs>
      <g className={animate ? 'swim' : ''}>
        {!eel && <path className={animate ? 'tail' : ''} d={tail} fill={s.fin} opacity=".95" />}
        {!eel && <path d={`M ${dorsalX} ${cy - h * 0.92} q ${dorsalLen * 0.4} ${-h * 0.55 - 8} ${dorsalLen} ${-4} q ${-dorsalLen * 0.2} ${h * 0.3} ${-dorsalLen} ${h * 0.35} Z`} fill={s.id === 'harr' ? '#7d4a63' : s.fin} opacity=".9" />}
        {!eel && <path d={`M ${x0 + 70} ${cy + h * 0.75} q 14 ${h * 0.5} 30 ${h * 0.25} l -6 ${-h * 0.4} Z`} fill={s.fin} opacity=".9" />}
        <path d={body} fill={`url(#g-${uid})`} />
        <g clipPath={clip}>{pat}<rect x="0" y="0" width={W} height="160" fill={`url(#sh-${uid})`} /></g>
        {!eel && <path d={`M ${x1 - 52} ${cy - h * 0.7} q -10 ${h * 0.7} 0 ${h * 1.4}`} stroke="#000" strokeOpacity=".22" strokeWidth="2" fill="none" />}
        {!eel && <path d={`M ${x1 - 62} ${cy + 6} q 18 4 22 18 q -16 -2 -22 -18 Z`} fill={s.fin} opacity=".85" />}
        <circle cx={x1 - 20} cy={cy - Math.max(4, h * 0.25)} r={Math.max(3.2, h * 0.13)} fill="#f7f1d0" />
        <circle cx={x1 - 19} cy={cy - Math.max(4, h * 0.25)} r={Math.max(1.8, h * 0.08)} fill="#111" />
        <path d={`M ${x1} ${cy + 1} q -10 ${Math.max(3, h * 0.18)} -${s.id === 'gadda' || s.id === 'musky' || s.id === 'gos' ? 30 : 14} ${Math.max(2, h * 0.08)}`} stroke="#000" strokeOpacity=".35" strokeWidth="1.6" fill="none" />
        {(s.id === 'malle' || s.id === 'lake') && <path d={`M ${x1 - 4} ${cy + 3} q 6 18 -6 30 M ${x1 - 8} ${cy + 3} q 2 10 -10 14`} stroke={s.back} strokeWidth="2" fill="none" />}
      </g>
      {bubbles && [0, 1, 2].map((i) => <circle key={i} className="bubble" cx={x1 + 10 + i * 6} cy={cy - 10} r={2 + i} fill="none" stroke="#c6ff3d" strokeOpacity=".7" style={{ animationDelay: `${i * 0.8}s` }} />)}
    </svg>
  );
}

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}
