import { useState } from 'react';
import { api } from '../lib/api.js';
import { useApp } from '../lib/store.jsx';
import { tr, errText } from '../lib/i18n.js';
import Scene from '../components/Scene.jsx';
import FishArt from '../components/FishArt.jsx';
import { Brand } from '../components/Layout.jsx';
import { Field, Seg } from '../components/ui.jsx';

export default function Auth() {
  const { login, settings, setSettings } = useApp();
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ email: '', password: '', username: '', display_name: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e, demo) => {
    e?.preventDefault();
    setBusy(true); setErr('');
    try {
      const body = demo ? { email: 'mats@demo.matsfiske.se', password: 'fiskepb2026' } : f;
      const r = await api(mode === 'register' && !demo ? '/auth/register' : '/auth/login', { method: 'POST', body });
      await login(r.token, r.user);
    } catch (e2) { setErr(errText(e2)); }
    setBusy(false);
  };
  return (
    <div className="auth">
      <div className="art">
        <Scene seed={4} />
        <FishArt species="gadda" bubbles style={{ position: 'absolute', left: '10%', width: '80%', top: '28%', height: '40%' }} />
        <div className="copy">
          <div className="slogan">Every catch tells a story.</div>
          <h1 style={{ fontSize: 'clamp(38px, 6vw, 68px)', marginTop: 6 }}>Every PB<br />makes <span style={{ color: 'var(--lime)' }}>history.</span></h1>
        </div>
      </div>
      <form className="form" onSubmit={submit}>
        <div className="row between" style={{ marginBottom: 34 }}>
          <Brand />
          <Seg value={settings.lang} onChange={(lang) => setSettings({ lang })} options={[['sv', 'SV'], ['en', 'EN']]} />
        </div>
        <h2 style={{ fontSize: 34 }}>{mode === 'login' ? tr('Välkommen tillbaka', 'Welcome back') : tr('Skapa konto', 'Create account')}</h2>
        <p className="muted" style={{ margin: '6px 0 22px' }}>{tr('Logga dina fångster, slå dina rekord och tävla med vänner.', 'Log your catches, break your records and compete with friends.')}</p>
        <div className="col" style={{ gap: 14 }}>
          {mode === 'register' && <>
            <Field label={tr('Användarnamn', 'Username')}><input className="input" value={f.username} onChange={set('username')} autoComplete="username" required minLength={3} /></Field>
            <Field label={tr('Namn', 'Name')}><input className="input" value={f.display_name} onChange={set('display_name')} autoComplete="name" /></Field>
          </>}
          <Field label={mode === 'login' ? tr('E-post eller användarnamn', 'Email or username') : tr('E-post', 'Email')}><input className="input" type={mode === 'login' ? 'text' : 'email'} value={f.email} onChange={set('email')} autoComplete="email" required /></Field>
          <Field label={tr('Lösenord', 'Password')}><input className="input" type="password" value={f.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 8 : 1} /></Field>
          {err && <div className="banner offline" role="alert">{err}</div>}
          <button className="btn primary block" disabled={busy}>{busy ? '…' : mode === 'login' ? tr('Logga in', 'Log in') : tr('Skapa konto', 'Create account')}</button>
          <button type="button" className="link" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(''); }}>
            {mode === 'login' ? tr('Ny här? Skapa ett konto', 'New here? Create an account') : tr('Har du redan ett konto? Logga in', 'Already have an account? Log in')}
          </button>
        </div>
        <div className="demo-note" style={{ marginTop: 30 }}>
          <div className="row between wrap"><b>🧪 {tr('Testa med demokonto', 'Try the demo account')}</b><span className="badge demo">DEMO</span></div>
          <p className="small muted" style={{ margin: '6px 0 10px' }}>{tr('Mats Lindqvist – tre års realistisk svensk demodata. Demodata är tydligt märkt och skiljs från riktiga fångster.', 'Mats Lindqvist – three years of realistic Swedish demo data. Demo data is clearly labelled and kept apart from real catches.')}</p>
          <button type="button" className="btn sm" disabled={busy} onClick={(e) => submit(e, true)}>{tr('Logga in som demo', 'Log in as demo')} →</button>
        </div>
      </form>
    </div>
  );
}
