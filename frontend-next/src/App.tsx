import { lazy, Suspense, useEffect, useState } from 'react';
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  AudioLines,
  Bell,
  BookOpen,
  BrainCircuit,
  ChevronDown,
  CircleHelp,
  Cpu,
  FileChartColumn,
  FlaskConical,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type { Role } from './domain';
import { scenarios } from './domain';
import { useProvider, useData } from './store';
import { Badge, ErrorBoundary } from './components/ui';
const Overview = lazy(() => import('./pages/Overview'));
const Monitor = lazy(() => import('./pages/Monitor'));
const Physiology = lazy(() => import('./pages/Physiology'));
const Emergencies = lazy(() => import('./pages/Emergencies'));
const Profiles = lazy(() => import('./pages/Profiles'));
const Reports = lazy(() => import('./pages/Reports'));
const Devices = lazy(() => import('./pages/Devices'));
const Modules = lazy(() => import('./pages/Modules'));
const Gateway = lazy(() => import('./pages/Gateway'));
const Configuration = lazy(() => import('./pages/Configuration'));
const Access = lazy(() => import('./pages/Access'));
const Intelligence = lazy(() => import('./pages/Intelligence'));
const Fusion = lazy(() => import('./pages/Fusion'));
const Forensics = lazy(() => import('./pages/Forensics'));
const Conversation = lazy(() => import('./pages/Conversation'));
const careLinks = [
  ['overview', 'Overview', LayoutDashboard],
  ['monitor', 'Live monitoring', Activity],
  ['physiology', 'Physiological health', Heart],
  ['emergencies', 'Emergency centre', Bell],
  ['profiles', 'Occupants & care', Users],
  ['reports', 'Safety reports', FileChartColumn],
] as const;
const adminLinks = [
  ['overview', 'System overview', LayoutDashboard],
  ['devices', 'Device registry', Network],
  ['gateway', 'Raspberry Pi gateway', Cpu],
  ['configuration', 'Calibration & config', SlidersHorizontal],
  ['access', 'Users & access', Users],
] as const;
const intelligenceLinks = [
  ['intelligence', 'AI intelligence', BrainCircuit],
  ['fusion', 'Risk explanation', ShieldCheck],
  ['forensics', 'Incident forensics', BookOpen],
  ['conversation', 'Conversation studio', AudioLines],
] as const;
function Login({ onRole }: { onRole: (role: Role) => void }) {
  return (
    <div className="login">
      <div className="login-story">
        <div className="brand">
          <ShieldCheck />
          <span>
            SafeBath<span className="brand-ai">AI</span>
          </span>
        </div>
        <span className="eyebrow">SAFETY, THOUGHTFULLY CONNECTED</span>
        <h1>
          A little more awareness.
          <br />A lot more peace of mind.
        </h1>
        <p>
          One connected view of presence, movement and care. Built around dignity, designed for a
          timely response.
        </p>
        <div className="login-orbit">
          <ShieldCheck size={68} />
          <span>Privacy at the centre</span>
        </div>
        <small>Engineering prototype · Not a medical diagnostic device</small>
      </div>
      <div className="login-form">
        <Badge tone="caution">Phase 1 · Simulation environment</Badge>
        <h2>Welcome to SafeBath</h2>
        <p>Choose your workspace to explore a fictional care environment.</p>
        <button className="role-choice" onClick={() => onRole('care')}>
          <Heart />
          <span>
            <strong>Healthcare & caregiver</strong>
            <small>Occupant wellbeing, monitoring and response</small>
          </span>
          <ArrowRight />
        </button>
        <button className="role-choice" onClick={() => onRole('admin')}>
          <Settings2 />
          <span>
            <strong>System administrator</strong>
            <small>Devices, intelligence and system operations</small>
          </span>
          <ArrowRight />
        </button>
        <p className="footnote">
          Role selection is a demonstration, not authentication. All measurements, conversations and
          notifications are simulated. No hardware or external service is connected.
        </p>
      </div>
    </div>
  );
}
function Shell({ role, onLogout }: { role: Role; onLogout: () => void }) {
  const s = useData();
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('safebath-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [menu, setMenu] = useState(false);
  const location = useLocation();
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    try {
      localStorage.setItem('safebath-theme', dark ? 'dark' : 'light');
    } catch {
      /* Theme still works when storage is unavailable. */
    }
  }, [dark]);
  useEffect(() => {
    document.documentElement.classList.toggle('large-text', s.profile.accessibility);
  }, [s.profile.accessibility]);
  useEffect(() => {
    document.getElementById('main')?.focus();
    const title = location.pathname.split('/').pop() ?? 'overview';
    document.title = `${title.charAt(0).toUpperCase() + title.slice(1)} · SafeBath AI`;
  }, [location]);
  const active = s.incidents.filter((i) => !['resolved', 'closed'].includes(i.state));
  const links = role === 'care' ? careLinks : adminLinks;
  const nav = (items: ReadonlyArray<readonly [string, string, typeof Activity]>) =>
    items.map(([path, label, Icon]) => (
      <NavLink key={path} to={`/${role}/${path}`} onClick={() => setMenu(false)}>
        <Icon size={18} />
        <span>{label}</span>
        {path === 'emergencies' && active.length > 0 && (
          <b className="nav-count">{active.length}</b>
        )}
      </NavLink>
    ));
  return (
    <div className="app-shell">
      <a
        href="#main"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Skip to content
      </a>
      <aside id="primary-navigation" className={`sidebar ${menu ? 'open' : ''}`}>
        <div className="brand">
          <ShieldCheck size={29} />
          <span>
            SafeBath<span className="brand-ai">AI</span>
          </span>
          <button
            aria-label="Close navigation"
            className="mobile icon-button"
            onClick={() => setMenu(false)}
          >
            <X />
          </button>
        </div>
        <div className="workspace-label">
          <span className="workspace-icon">
            {role === 'care' ? <Heart size={18} /> : <Cpu size={18} />}
          </span>
          <div>
            <strong>{role === 'care' ? 'Care workspace' : 'Operations workspace'}</strong>
            <small>Demonstration environment</small>
          </div>
        </div>
        <nav aria-label="Main navigation">
          <span className="nav-label">
            {role === 'care' ? 'CARE & MONITORING' : 'SYSTEM OPERATIONS'}
          </span>
          {nav(links)}
          {role === 'admin' && (
            <>
              <span className="nav-label">SENSOR MODULES</span>
              {[1, 2, 3, 4, 5].map((id) => (
                <NavLink key={id} to={`/admin/modules/${id}`} onClick={() => setMenu(false)}>
                  <Radio size={16} />
                  <span>
                    {
                      [
                        'Balance & floor',
                        'Presence & response',
                        'Environment & vitals',
                        'Voice & acoustics',
                        'Posture & water',
                      ][id - 1]
                    }
                  </span>
                </NavLink>
              ))}
              <span className="nav-label">INTELLIGENCE</span>
              {nav(intelligenceLinks)}
            </>
          )}
          {role === 'care' && (
            <>
              <span className="nav-label">INSIGHTS</span>
              {nav([
                ['fusion', 'Risk explanation', ShieldCheck],
                ['forensics', 'Incident history', BookOpen],
                ['conversation', 'Assistant sessions', AudioLines],
              ])}
            </>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-note">
            <ShieldCheck size={18} />
            <span>
              Privacy by design<small>No cameras. No recordings.</small>
            </span>
          </div>
          <button className="account" onClick={onLogout}>
            <span className="avatar">{role === 'care' ? 'AM' : 'SA'}</span>
            <span>
              <strong>{role === 'care' ? 'Alex Morgan' : 'System administrator'}</strong>
              <small>Switch demo role</small>
            </span>
            <LogOut size={16} />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="inline">
            <button
              className="mobile icon-button"
              aria-label="Open navigation"
              aria-expanded={menu}
              aria-controls="primary-navigation"
              onClick={() => setMenu(true)}
            >
              <Menu />
            </button>
            <span className="breadcrumb">
              Workspace <span>/</span>{' '}
              <strong>{role === 'care' ? 'Healthcare' : 'Administration'}</strong>
            </span>
          </div>
          <div className="inline">
            <label className="location-select">
              <span className="status-dot" />
              <select
                aria-label="Monitoring location"
                value={s.location}
                onChange={(e) => s.dispatch({ type: 'location', value: e.target.value })}
              >
                <option>Suite 01</option>
                <option>Suite 02</option>
              </select>
              <ChevronDown size={14} />
            </label>
            <button
              className="icon-button"
              aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <NavLink
              className="icon-button notification-button"
              aria-label="View incidents"
              to={`/${role}/${role === 'care' ? 'emergencies' : 'forensics'}`}
            >
              <Bell size={19} />
              {active.length > 0 && <i />}
            </NavLink>
            <span className="avatar small-avatar">{role === 'care' ? 'AM' : 'SA'}</span>
          </div>
        </header>
        <div className="simulation-bar">
          <div className="inline">
            <FlaskConical size={16} />
            <strong>SIMULATION</strong>
            <span className="simulation-description">No live devices connected</span>
          </div>
          <div className="simulation-controls">
            <select
              aria-label="Simulation scenario"
              value={s.scenario}
              onChange={(e) =>
                s.dispatch({ type: 'scenario', scenario: e.target.value as typeof s.scenario })
              }
            >
              {scenarios.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <button
              aria-label={s.running ? 'Pause simulation' : 'Start simulation'}
              onClick={() => s.dispatch({ type: 'running', value: !s.running })}
            >
              {s.running ? <Pause size={14} /> : <Play size={14} />}
              <span>{s.running ? 'Pause' : s.tick ? 'Resume' : 'Start'}</span>
            </button>
            <button
              aria-label="Reset simulation playback"
              onClick={() => s.dispatch({ type: 'reset' })}
            >
              <RotateCcw size={14} />
            </button>
            <select
              aria-label="Simulation speed"
              value={s.speed}
              onChange={(e) => s.dispatch({ type: 'speed', value: Number(e.target.value) })}
            >
              {[1, 2, 4].map((v) => (
                <option key={v} value={v}>
                  {v}×
                </option>
              ))}
            </select>
            <span className="mono">
              {String(Math.floor(s.tick / 60)).padStart(2, '0')}:
              {String(s.tick % 60).padStart(2, '0')}
            </span>
          </div>
        </div>
        {active.length > 0 && (
          <div className="emergency-banner" role="alert">
            <Bell size={18} />
            <strong>
              {active.length} open simulated incident{active.length > 1 ? 's' : ''}
            </strong>
            <span>Human resolution required.</span>
            <NavLink to={`/${role}/${role === 'care' ? 'emergencies' : 'forensics'}`}>
              Review incidents →
            </NavLink>
          </div>
        )}
        {s.error && (
          <div className="error-banner" role="alert">
            {s.error}
          </div>
        )}
        <main id="main" tabIndex={-1}>
          <Suspense
            fallback={
              <div className="loading" role="status">
                Loading workspace…
              </div>
            }
          >
            <Routes>
              <Route path={`/${role}/overview`} element={<Overview role={role} />} />
              <Route path={`/${role}/fusion`} element={<Fusion />} />
              <Route path={`/${role}/forensics`} element={<Forensics />} />
              <Route path={`/${role}/conversation`} element={<Conversation />} />
              {role === 'care' ? (
                <>
                  <Route path="/care/monitor" element={<Monitor />} />
                  <Route path="/care/physiology" element={<Physiology />} />
                  <Route path="/care/emergencies" element={<Emergencies />} />
                  <Route path="/care/profiles" element={<Profiles />} />
                  <Route path="/care/reports" element={<Reports />} />
                </>
              ) : (
                <>
                  <Route path="/admin/devices" element={<Devices />} />
                  <Route path="/admin/modules/:id" element={<Modules />} />
                  <Route path="/admin/gateway" element={<Gateway />} />
                  <Route path="/admin/configuration" element={<Configuration />} />
                  <Route path="/admin/access" element={<Access />} />
                  <Route path="/admin/intelligence" element={<Intelligence />} />
                </>
              )}
              <Route path="*" element={<Navigate to={`/${role}/overview`} replace />} />
            </Routes>
          </Suspense>
          <footer className="page-footer">
            <span>
              <ShieldCheck size={13} /> Engineering prototype · Not for medical diagnosis
            </span>
            <span>
              <CircleHelp size={13} /> Phase 1 / Frontend preview
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
export default function App() {
  const provider = useProvider();
  const [role, setRole] = useState<Role | null>(null);
  useEffect(() => provider.start(), [provider]);
  return (
    <ErrorBoundary>
      <HashRouter>
        {role ? (
          <Shell
            role={role}
            onLogout={() => {
              provider.dispatch({ type: 'audit', action: `Ended ${role} demo session` });
              setRole(null);
            }}
          />
        ) : (
          <Login
            onRole={(r) => {
              provider.dispatch({ type: 'audit', action: `Started ${r} demo session` });
              setRole(r);
            }}
          />
        )}
      </HashRouter>
    </ErrorBoundary>
  );
}
