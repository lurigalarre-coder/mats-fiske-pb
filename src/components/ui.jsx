import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { tr, errText } from '../lib/i18n.js';
import { api } from '../lib/api.js';
import { useApp } from '../lib/store.jsx';

export function Modal({ open = true, onClose, title, children, wide, footer }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`sheet ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
        <div className="sheet-head"><h2 style={{ fontSize: 22 }}>{title}</h2><button className="btn icon ghost" onClick={onClose} aria-label={tr('Stäng', 'Close')}>✕</button></div>
        {children}
        {footer && <div className="row" style={{ justifyContent: 'flex-end', marginTop: 18 }}>{footer}</div>}
      </div>
    </div>
  );
}

export const Avatar = ({ user, size = '' }) => (
  <div className={`avatar ${size}`}>{user?.avatar_url ? <img src={user.avatar_url} alt="" /> : (user?.display_name || user?.username || '?').slice(0, 1).toUpperCase()}</div>
);

export const DemoBadge = ({ show = true }) => (show ? <span className="badge demo" title={tr('Demonstrationsdata – inte en verklig fångst/tävling', 'Demonstration data – not a real catch/competition')}>DEMO</span> : null);

export const Empty = ({ icon = '🎣', title, children, action }) => (
  <div className="empty"><div className="ico">{icon}</div><h3 style={{ marginBottom: 6 }}>{title}</h3>{children && <p className="small">{children}</p>}{action && <div style={{ marginTop: 14 }}>{action}</div>}</div>
);

export const Progress = ({ value, max = 1 }) => <div className="progress"><i style={{ width: `${Math.max(0, Math.min(100, (value / (max || 1)) * 100))}%` }} /></div>;

export function Seg({ value, onChange, options }) {
  return <div className="seg" role="tablist">{options.map(([v, label]) => <button key={v} type="button" role="tab" aria-selected={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{label}</button>)}</div>;
}

export const Field = ({ label, children, className = '' }) => <label className={`field ${className}`}><span>{label}</span>{children}</label>;

export const Switch = ({ label, hint, checked, onChange }) => (
  <label className="switch"><div><div style={{ fontWeight: 600 }}>{label}</div>{hint && <div className="small muted">{hint}</div>}</div><input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} /></label>
);

export const KPI = ({ icon, value, unit, label, className = '' }) => (
  <div className={`kpi ${className}`}><div className="icon">{icon}</div><div className="stat"><div className="v">{value}{unit && <small>{unit}</small>}</div><div className="l">{label}</div></div></div>
);

export const Loading = ({ h = 120 }) => <div className="skeleton" style={{ height: h }} />;

export function PageHead({ title, sub, back, children }) {
  const nav = useNavigate();
  return (
    <div className="page-head">
      <div>
        {back && <button className="back" onClick={() => (window.history.length > 1 ? nav(-1) : nav(back))}>← {tr('Tillbaka', 'Back')}</button>}
        <h1>{title}</h1>
        {sub && <p className="sub">{sub}</p>}
      </div>
      {children && <div className="row wrap">{children}</div>}
    </div>
  );
}

export function ReportButton({ type, id, small = true }) {
  const { toast } = useApp();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const send = async () => {
    try { await api('/reports', { method: 'POST', body: { target_type: type, target_id: id, reason } }); toast(tr('Tack! Anmälan skickad till moderatorer.', 'Thanks! Report sent to moderators.'), 'success'); setOpen(false); }
    catch (e) { toast(errText(e), 'error'); }
  };
  return (
    <>
      <button className={`btn ghost ${small ? 'sm' : ''}`} onClick={() => setOpen(true)} title={tr('Anmäl innehåll', 'Report content')}>⚑ {small ? '' : tr('Anmäl', 'Report')}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={tr('Anmäl innehåll', 'Report content')} footer={<><button className="btn" onClick={() => setOpen(false)}>{tr('Avbryt', 'Cancel')}</button><button className="btn primary" disabled={!reason} onClick={send}>{tr('Skicka', 'Send')}</button></>}>
        <div className="chips" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
          {[tr('Falsk fångst', 'Fake catch'), tr('Olämpligt innehåll', 'Inappropriate content'), tr('Trakasserier', 'Harassment'), tr('Spam', 'Spam'), tr('Avslöjar privat plats', 'Reveals private location')].map((r) => <button key={r} className={`chip ${reason === r ? 'on' : ''}`} onClick={() => setReason(r)}>{r}</button>)}
        </div>
        <textarea className="input" placeholder={tr('Beskriv gärna mer…', 'Describe more…')} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </>
  );
}

export function Confirm({ open, onClose, onConfirm, title, text, danger = true, label }) {
  return (
    <Modal open={open} onClose={onClose} title={title} footer={<><button className="btn" onClick={onClose}>{tr('Avbryt', 'Cancel')}</button><button className={`btn ${danger ? 'danger' : 'primary'}`} onClick={() => { onConfirm(); onClose(); }}>{label || tr('Bekräfta', 'Confirm')}</button></>}>
      <p className="muted">{text}</p>
    </Modal>
  );
}

export const LevelRing = ({ level }) => (
  <div className="level-ring" style={{ '--p': Math.round((level?.ratio || 0) * 100) }}>
    <div><div><div className="tiny dim">{tr('NIVÅ', 'LEVEL')}</div><div className="num" style={{ fontSize: 30 }}>{level?.level || 1}</div></div></div>
  </div>
);
