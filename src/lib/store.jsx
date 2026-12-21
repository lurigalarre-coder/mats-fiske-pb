import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, setToken, getToken, syncOutbox } from './api.js';
import { outbox } from './offline.js';
import { setLangGlobal, tr } from './i18n.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const loadSettings = () => ({ theme: 'dark', lang: 'sv', showDemo: true, unit: 'kg', reducedMotion: false, ...JSON.parse(localStorage.getItem('mfpb.settings') || '{}') });

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [progress, setProgress] = useState(null);
  const [booting, setBooting] = useState(!!getToken());
  const [settings, setSettings] = useState(loadSettings);
  const [mine, setMine] = useState({ catches: [], sessions: [], gear: [], goals: [], loaded: false });
  const [pending, setPending] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [celebration, setCelebration] = useState(null);
  const [unread, setUnread] = useState(0);
  const [online, setOnline] = useState(navigator.onLine);
  const toastId = useRef(0);

  // apply theme + language
  useEffect(() => {
    localStorage.setItem('mfpb.settings', JSON.stringify(settings));
    setLangGlobal(settings.lang);
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const theme = settings.theme === 'auto' ? (mq.matches ? 'light' : 'dark') : settings.theme;
      document.documentElement.dataset.theme = theme;
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'light' ? '#f3f5ef' : '#0c120e');
    };
    apply();
    document.documentElement.dataset.motion = settings.reducedMotion ? 'reduced' : 'full';
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings]);

  const toast = useCallback((text, kind = 'info') => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  const refreshPending = useCallback(async () => setPending(await outbox.all().catch(() => [])), []);

  const reloadMine = useCallback(async () => {
    if (!getToken()) return;
    const [c, s, g, go] = await Promise.all([
      api('/catches?user=me', { cacheKey: 'my-catches' }), api('/sessions', { cacheKey: 'my-sessions' }),
      api('/gear', { cacheKey: 'my-gear' }), api('/goals', { cacheKey: 'my-goals' }),
    ]);
    setMine({ catches: c.catches, sessions: s.sessions, gear: g.gear, goals: go.goals, loaded: true, offline: !!c._offline });
  }, []);

  const refreshMe = useCallback(async () => {
    const r = await api('/auth/me', { cacheKey: 'me' });
    setUser(r.user); setProgress(r.progress);
    if (r.user.lang && r.user.lang !== settings.lang && !r._offline) setSettings((s) => ({ ...s, lang: r.user.lang }));
    return r;
  }, [settings.lang]);

  const pollNotifications = useCallback(async () => {
    if (!getToken() || !navigator.onLine) return;
    try { const r = await api('/notifications'); setUnread(r.unread); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    (async () => {
      try { await refreshMe(); await reloadMine(); } catch (e) { if (e.status === 401) { setToken(null); setUser(null); } }
      setBooting(false);
      refreshPending();
      pollNotifications();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!user) return;
    const id = setInterval(pollNotifications, 45000);
    const doSync = async () => {
      const n = await syncOutbox();
      if (n) { toast(tr(`${n} offline-fångst(er) synkade ☁️`, `${n} offline catch(es) synced ☁️`), 'success'); reloadMine(); refreshMe(); }
      refreshPending();
    };
    const on = () => { setOnline(true); doSync(); };
    const off = () => setOnline(false);
    const unauth = () => { setToken(null); setUser(null); };
    window.addEventListener('online', on); window.addEventListener('offline', off);
    window.addEventListener('mfpb:outbox', refreshPending); window.addEventListener('mfpb:unauthorized', unauth);
    doSync();
    return () => { clearInterval(id); window.removeEventListener('online', on); window.removeEventListener('offline', off); window.removeEventListener('mfpb:outbox', refreshPending); window.removeEventListener('mfpb:unauthorized', unauth); };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const login = useCallback(async (token, u) => {
    setToken(token); setUser(u);
    setSettings((s) => ({ ...s, lang: u.lang || s.lang }));
    await Promise.all([reloadMine(), refreshMe()]);
  }, [reloadMine, refreshMe]);

  const logout = useCallback(() => {
    setToken(null); setUser(null); setProgress(null); setMine({ catches: [], sessions: [], gear: [], goals: [], loaded: false });
  }, []);

  const value = useMemo(() => ({
    user, setUser, progress, booting, settings, setSettings: (patch) => setSettings((s) => ({ ...s, ...patch })),
    mine, setMine, reloadMine, refreshMe, pending, refreshPending, toast, toasts, celebration, setCelebration, unread, setUnread, pollNotifications, online, login, logout,
  }), [user, progress, booting, settings, mine, reloadMine, refreshMe, pending, refreshPending, toast, toasts, celebration, unread, pollNotifications, online, login, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// Small data-loading hook
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    try { setState({ loading: false, data: await fn(), error: null }); } catch (e) { setState({ loading: false, data: null, error: e }); }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload, setData: (d) => setState((s) => ({ ...s, data: typeof d === 'function' ? d(s.data) : d })) };
}
