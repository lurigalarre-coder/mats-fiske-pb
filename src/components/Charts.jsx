import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, Legend } from 'recharts';

export const PALETTE = ['#c6ff3d', '#7bd389', '#3fb6a8', '#9fd8ff', '#f5cf5b', '#ff9f68', '#e86a92', '#b08cff', '#6f8075', '#d9e6a3'];
const LIGHT_PALETTE = ['#4f8a0b', '#2f9a5a', '#1f8a80', '#2f7fbf', '#c9930f', '#e0702e', '#c2456f', '#7c5cd6', '#56665b', '#8a9a2e'];
// Bright lime on white is hard to read, so light mode gets darker equivalents.
const pal = () => (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light' ? LIGHT_PALETTE : PALETTE);
const swap = (c) => { const i = PALETTE.indexOf(c); return i >= 0 ? pal()[i] : c; };
const Tip = ({ active, payload, label, fmt, labelFmt }) => (active && payload?.length ? (
  <div className="tt"><div style={{ fontWeight: 700, marginBottom: 2 }}>{labelFmt ? labelFmt(label) : label}</div>{payload.map((p) => <div key={p.dataKey} style={{ color: p.color }}>{p.name}: <b>{fmt ? fmt(p.value) : p.value}</b></div>)}</div>
) : null);
const axis = { tickLine: false, axisLine: false, fontSize: 11 };

export function Bars({ data, x, bars, height = 240, fmt, labelFmt, stacked, layout }) {
  const vertical = layout === 'vertical';
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} layout={layout} margin={{ top: 6, right: 6, left: vertical ? 10 : -18, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 4" />
          {vertical ? <><XAxis type="number" {...axis} /><YAxis type="category" dataKey={x} {...axis} width={110} /></> : <><XAxis dataKey={x} {...axis} tickFormatter={labelFmt} /><YAxis {...axis} allowDecimals={false} /></>}
          <Tooltip cursor={{ fill: 'rgba(198,255,61,.06)' }} content={<Tip fmt={fmt} labelFmt={labelFmt} />} />
          {bars.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
          {bars.map((b, i) => <Bar key={b.key} dataKey={b.key} name={b.name} stackId={stacked ? 's' : undefined} fill={swap(b.color || PALETTE[i])} radius={stacked ? 0 : vertical ? [0, 6, 6, 0] : [6, 6, 0, 0]} animationDuration={900} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AreaLine({ data, x, y, name, height = 240, fmt, labelFmt, step = false, color: colorIn = '#c6ff3d', xType }) {
  const color = swap(colorIn);
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
          <defs><linearGradient id={`a-${y}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".45" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
          <CartesianGrid vertical={false} strokeDasharray="3 4" />
          <XAxis dataKey={x} {...axis} type={xType} domain={xType === 'number' ? ['dataMin', 'dataMax'] : undefined} tickFormatter={labelFmt} scale={xType === 'number' ? 'time' : undefined} />
          <YAxis {...axis} tickFormatter={fmt} />
          <Tooltip content={<Tip fmt={fmt} labelFmt={labelFmt} />} />
          <Area type={step ? 'stepAfter' : 'monotone'} dataKey={y} name={name} stroke={color} strokeWidth={2.5} fill={`url(#a-${y})`} dot={{ r: 3.5, fill: color, strokeWidth: 0 }} activeDot={{ r: 6 }} animationDuration={1200} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Lines({ data, x, lines, height = 240, fmt, labelFmt }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 4" />
          <XAxis dataKey={x} {...axis} tickFormatter={labelFmt} /><YAxis {...axis} allowDecimals={false} />
          <Tooltip content={<Tip fmt={fmt} labelFmt={labelFmt} />} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {lines.map((l, i) => <Line key={l.key} dataKey={l.key} name={l.name} stroke={swap(l.color || PALETTE[i])} strokeWidth={2.5} dot={false} type="monotone" animationDuration={1000} />)}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Donut({ data, nameKey = 'name', valueKey = 'count', height = 240 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie data={data} dataKey={valueKey} nameKey={nameKey} innerRadius="58%" outerRadius="88%" paddingAngle={2} stroke="none" animationDuration={1000}>
            {data.map((_, i) => <Cell key={i} fill={pal()[i % PALETTE.length]} />)}
          </Pie>
          <Tooltip content={<Tip />} />
          <Legend layout="vertical" align="right" verticalAlign="middle" wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
