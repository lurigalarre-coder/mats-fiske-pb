// Procedural "cinematic" Nordic landscape used as hero/cover imagery when a catch has no photo.
// Deterministic per seed so every catch gets its own consistent scene.
import { useId } from 'react';

const PALETTES = [
  { sky: ['#0d1b2a', '#2f4f4f', '#e9a15b'], sun: '#ffd08a', hills: ['#1b2e24', '#12211a', '#0a140e'], water: ['#24433b', '#0a1510'] }, // dusk
  { sky: ['#071018', '#183544', '#7fb6a8'], sun: '#e8fff4', hills: ['#14261e', '#0e1c15', '#08110c'], water: ['#1f3d44', '#060d0d'] }, // nordic night
  { sky: ['#1a2b22', '#5a7a56', '#f2d38a'], sun: '#fff2c4', hills: ['#2a4431', '#1b3022', '#0f1d14'], water: ['#3c5e4c', '#0c1811'] }, // golden morning
  { sky: ['#101a24', '#3f5868', '#c7d6dc'], sun: '#ffffff', hills: ['#2a3a40', '#1b282e', '#0e171b'], water: ['#3a5560', '#0b1418'] }, // winter
  { sky: ['#140f1f', '#53304a', '#f08a5d'], sun: '#ffc48a', hills: ['#241a24', '#160f17', '#0b080c'], water: ['#3b2a36', '#0a070a'] }, // red sunset
];

export default function Scene({ seed = 1, variant, className = '', style, children }) {
  const uid = useId().replace(/:/g, '');
  const n = Math.abs(Number(seed) || String(seed).split('').reduce((a, c) => a + c.charCodeAt(0), 0));
  const p = PALETTES[variant ?? n % PALETTES.length];
  const r = (i) => ((Math.sin((n + i) * 91.7) * 10000) % 1 + 1) % 1;
  const ridge = (base, amp, k) => {
    let d = `M 0 ${base}`;
    for (let x = 0; x <= 800; x += 40) d += ` L ${x} ${base - amp * (0.4 + 0.6 * Math.abs(Math.sin(x / (90 + k * 30) + r(k) * 6)))}`;
    return d + ' L 800 500 L 0 500 Z';
  };
  const trees = (base, count, k, color) => Array.from({ length: count }, (_, i) => {
    const x = (i / count) * 800 + r(i + k) * 20; const h = 18 + r(i * 3 + k) * 30;
    return <path key={i} d={`M ${x} ${base} l ${h * 0.22} ${-h} l ${h * 0.22} ${h} Z`} fill={color} />;
  });
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className={className} style={style} aria-hidden="true">
      <defs>
        <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.sky[0]} /><stop offset=".6" stopColor={p.sky[1]} /><stop offset="1" stopColor={p.sky[2]} />
        </linearGradient>
        <linearGradient id={`wa-${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.water[0]} /><stop offset="1" stopColor={p.water[1]} /></linearGradient>
        <radialGradient id={`sun-${uid}`}><stop offset="0" stopColor={p.sun} /><stop offset=".25" stopColor={p.sun} stopOpacity=".7" /><stop offset="1" stopColor={p.sun} stopOpacity="0" /></radialGradient>
        <filter id={`grain-${uid}`}><feTurbulence baseFrequency=".9" numOctaves="2" seed={n % 100} /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .08 0" /></filter>
      </defs>
      <rect width="800" height="500" fill={`url(#sky-${uid})`} />
      <circle cx={200 + r(1) * 400} cy={240 + r(2) * 40} r="160" fill={`url(#sun-${uid})`} opacity=".85" />
      {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={r(i + 10) * 800} cy={r(i + 60) * 150} r={r(i) * 1.2} fill="#fff" opacity={variant === 1 || n % 5 === 1 ? 0.6 : 0.12} />)}
      <path d={ridge(250, 90, 1)} fill={p.hills[0]} opacity=".75" />
      <path d={ridge(285, 60, 2)} fill={p.hills[1]} />
      {trees(300, 46, 3, p.hills[2])}
      <rect y="298" width="800" height="202" fill={`url(#wa-${uid})`} />
      {Array.from({ length: 16 }, (_, i) => <rect key={i} x={r(i + 5) * 760} y={310 + i * 11} width={30 + r(i) * 160} height="1.4" fill={p.sun} opacity={0.08 + 0.18 * (1 - i / 16)} />)}
      <path d={`M ${120 + r(7) * 500} 420 q 30 -14 70 0 l -6 10 l -58 0 Z`} fill="#050806" opacity=".85" />
      <line x1={180 + r(7) * 500} y1="412" x2={250 + r(7) * 500} y2="340" stroke="#050806" strokeWidth="1.5" opacity=".8" />
      <rect width="800" height="500" filter={`url(#grain-${uid})`} />
      {children}
    </svg>
  );
}
