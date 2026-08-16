import { NavLink, Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard.jsx';
import LabEntry from './pages/LabEntry.jsx';
import Trends from './pages/Trends.jsx';
import Overlay from './pages/Overlay.jsx';
import FlagsPage from './pages/Flags.jsx';
import ImportPage from './pages/Import.jsx';
import Settings from './pages/Settings.jsx';

const links = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/labs', label: 'Lab Entry' },
  { to: '/trends', label: 'Trends' },
  { to: '/overlay', label: 'Overlay' },
  { to: '/flags', label: 'Context Flags' },
  { to: '/import', label: 'Import' },
  { to: '/settings', label: 'Settings' },
];

export default function App() {
  return (
    <div className="app-shell">
      <nav className="sidebar">
        <h1>Health Check</h1>
        <p className="subtitle">Personal instrument panel</p>
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.end}
            className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}
          >
            {l.label}
          </NavLink>
        ))}
      </nav>
      <div className="main">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/labs" element={<LabEntry />} />
          <Route path="/trends" element={<Trends />} />
          <Route path="/overlay" element={<Overlay />} />
          <Route path="/flags" element={<FlagsPage />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}
