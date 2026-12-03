import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { Activity, BookOpen, Database, Gauge, LayoutDashboard, LogOut, Menu, Radio, Settings2, Tag, Wifi } from 'lucide-react';
import { Button, Card, Input } from './components/ui';
import { configured, supabase } from './lib/supabase';
const Overview = lazy(() => import('./pages').then(m => ({ default: m.Overview })));
const Monitoring = lazy(() => import('./pages').then(m => ({ default: m.Monitoring })));
const Dataset = lazy(() => import('./pages').then(m => ({ default: m.Dataset })));
const Observations = lazy(() => import('./pages').then(m => ({ default: m.Observations })));
const Devices = lazy(() => import('./pages').then(m => ({ default: m.Devices })));
const Guide = lazy(() => import('./pages').then(m => ({ default: m.Guide })));
const SettingsPage = lazy(() => import('./pages').then(m => ({ default: m.SettingsPage })));

const nav = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/live', label: 'Live Monitoring', icon: Activity },
  { to: '/dataset', label: 'Dataset Collection', icon: Database },
  { to: '/observations', label: 'Observation & Labeling', icon: Tag },
  { to: '/devices', label: 'Device Management', icon: Radio },
  { to: '/guide', label: 'ESP32 Connection', icon: BookOpen },
  { to: '/settings', label: 'Settings', icon: Settings2 },
];

function Login({ onLogin }: { onLogin: (session: Session) => void }) {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!supabase) return;
    setBusy(true); setError('');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.session) setError(error?.message ?? 'Login gagal.');
    else onLogin(data.session);
    setBusy(false);
  }
  return <div className="min-h-screen grid place-items-center p-5 bg-[radial-gradient(circle_at_15%_15%,#dbeafe,transparent_35%),#f7f9fc]">
    <Card className="w-full max-w-md p-8 shadow-xl shadow-slate-200/50">
      <div className="mb-7 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white"><Gauge size={25}/></div>
      <h1 className="text-2xl font-bold tracking-tight">SmartRoom Monitor</h1>
      <p className="mt-1 text-sm text-slate-500">IoT Environmental Data Collection System</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <label className="block text-sm font-medium">Email admin<Input className="mt-2" type="email" value={email} onChange={e => setEmail(e.target.value)} required/></label>
        <label className="block text-sm font-medium">Password<Input className="mt-2" type="password" value={password} onChange={e => setPassword(e.target.value)} required/></label>
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        <Button disabled={busy} className="w-full">{busy ? 'Memverifikasi…' : 'Login'}</Button>
      </form>
      <p className="mt-6 text-xs text-slate-400">Akses terbatas untuk admin penelitian.</p>
    </Card>
  </div>;
}

function Shell({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  const title = nav.find(n => n.to === location.pathname)?.label ?? 'Overview';
  return <div className="min-h-screen lg:flex">
    {open && <button aria-label="Tutup menu" className="fixed inset-0 z-20 bg-slate-900/40 lg:hidden" onClick={() => setOpen(false)}/>}
    <aside className={`fixed inset-y-0 left-0 z-30 w-64 bg-white border-r border-slate-200 px-4 py-6 flex flex-col transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="flex items-center gap-3 px-3 mb-9"><div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center text-white"><Gauge size={22}/></div><div><div className="font-bold text-slate-900 leading-tight">SmartRoom</div><div className="text-xs font-semibold text-blue-600 tracking-wide">MONITOR</div></div></div>
      <p className="px-3 mb-3 text-[11px] font-bold uppercase tracking-widest text-slate-400">Workspace</p>
      <nav className="space-y-1 flex-1">{nav.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}><Icon size={18}/>{label}</NavLink>)}</nav>
      <div className="border-t border-slate-100 pt-4"><div className="px-3 text-xs text-slate-400 truncate" title={session.user.email}>{session.user.email}</div><button onClick={onLogout} className="nav-link w-full mt-1"><LogOut size={18}/> Logout</button></div>
    </aside>
    <main className="min-w-0 flex-1">
      <header className="h-18 bg-white/90 border-b border-slate-200 px-5 md:px-8 flex items-center justify-between sticky top-0 z-10 backdrop-blur"><div className="flex items-center gap-3"><button className="lg:hidden" aria-label="Buka menu" onClick={() => setOpen(true)}><Menu size={22}/></button><div><h1 className="text-lg font-bold">{title}</h1><p className="hidden sm:block text-xs text-slate-400">IoT Environmental Data Collection System</p></div></div><div className="flex items-center gap-2 text-xs font-medium text-emerald-700"><Wifi size={15}/><span className="hidden sm:inline">Admin connected</span></div></header>
      <div className="p-5 md:p-8 max-w-[1600px] mx-auto"><Suspense fallback={<p className="text-sm text-slate-500">Memuat halaman…</p>}><Routes>
        <Route path="/" element={<Overview/>}/><Route path="/live" element={<Monitoring/>}/><Route path="/dataset" element={<Dataset/>}/><Route path="/observations" element={<Observations/>}/><Route path="/devices" element={<Devices/>}/><Route path="/guide" element={<Guide/>}/><Route path="/settings" element={<SettingsPage onLogout={onLogout}/>}/><Route path="*" element={<Navigate to="/"/>}/>
      </Routes></Suspense></div>
    </main>
  </div>;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [checkedFor, setCheckedFor] = useState('');
  const [allowed, setAllowed] = useState(false);
  const [authError, setAuthError] = useState('');
  useEffect(() => {
    if (!supabase) { setChecking(false); return; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session)).finally(() => setChecking(false));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session || !supabase) { setAllowed(false); setCheckedFor(''); return; }
    let cancelled = false;
    setCheckedFor('');
    supabase.from('admin_users').select('user_id').eq('user_id', session.user.id).maybeSingle().then(({ data, error }) => {
      if (cancelled) return;
      setAllowed(Boolean(data)); setAuthError(error ? 'Gagal memeriksa akses admin.' : data ? '' : 'Akun ini belum masuk allowlist admin.'); setCheckedFor(session.user.id);
    });
    return () => { cancelled = true; };
  }, [session]);
  if (!configured) return <div className="min-h-screen grid place-items-center p-6"><Card className="max-w-lg p-8"><Gauge className="text-blue-600 mb-5" size={32}/><h1 className="text-2xl font-bold">SmartRoom Monitor</h1><p className="mt-2 text-slate-600">Koneksi Supabase belum dikonfigurasi. Salin <code>.env.example</code> ke <code>.env.local</code>, isi URL proyek dan publishable key, lalu jalankan ulang aplikasi.</p></Card></div>;
  if (checking || (session && checkedFor !== session.user.id)) return <div className="min-h-screen grid place-items-center text-slate-500">Memuat SmartRoom Monitor…</div>;
  if (!session) return <Login onLogin={setSession}/>;
  if (!allowed) return <div className="min-h-screen grid place-items-center p-6"><Card className="max-w-md p-8"><h1 className="text-xl font-bold">Akses admin diperlukan</h1><p className="my-4 text-sm text-slate-600">{authError}</p><Button onClick={() => supabase?.auth.signOut()}>Logout</Button></Card></div>;
  return <BrowserRouter><Shell session={session} onLogout={() => supabase?.auth.signOut()}/></BrowserRouter>;
}
