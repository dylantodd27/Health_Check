import { useEffect, useState } from 'react';
import { getDashboard } from '../api.js';

const ARROWS = { up: '↑', down: '↓', flat: '→' };

function Tile({ m }) {
  const hasValue = m.latest_value !== null && m.latest_value !== undefined;
  return (
    <div className="tile">
      <div className="label">{m.display_name}</div>
      <div className="value-row">
        <span className="value">{hasValue ? formatValue(m.latest_value) : '—'}</span>
        {hasValue && m.units && <span className="units">{m.units}</span>}
        {hasValue && (
          <span className={`direction ${m.direction}`} title={`vs prior reading (${m.prior_value ?? 'n/a'})`}>
            {ARROWS[m.direction]}
          </span>
        )}
      </div>
      <div className="meta-row">
        {hasValue ? m.latest_date : 'No data yet'}
      </div>
      <div className="meta-row" style={{ flexWrap: 'wrap', gap: 6 }}>
        {m.out_of_range && <span className="badge out-of-range">Out of range</span>}
        {m.noisy && <span className="badge noisy">Noisy reading</span>}
        {m.retest_due && <span className="badge due">Retest due</span>}
      </div>
    </div>
  );
}

function formatValue(v) {
  if (v === null || v === undefined) return '—';
  return Number.isInteger(v) ? v.toString() : v.toFixed(2);
}

export default function Dashboard() {
  const [markers, setMarkers] = useState(null);

  useEffect(() => {
    getDashboard().then(setMarkers);
  }, []);

  if (!markers) return <div className="empty-state">Loading…</div>;

  const labs = markers.filter((m) => m.category === 'lab');
  const recovery = markers.filter((m) => m.category === 'recovery');

  return (
    <div>
      <h2>Dashboard</h2>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Labs</h3>
        {labs.some((m) => m.latest_value !== null) ? (
          <div className="grid">
            {labs.map((m) => <Tile key={m.marker_key} m={m} />)}
          </div>
        ) : (
          <div className="empty-state">No lab results yet — add one under Lab Entry.</div>
        )}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Recovery</h3>
        {recovery.some((m) => m.latest_value !== null) ? (
          <div className="grid">
            {recovery.map((m) => <Tile key={m.marker_key} m={m} />)}
          </div>
        ) : (
          <div className="empty-state">No recovery data yet — import your Apple Health export under Import.</div>
        )}
      </div>

      <p className="guardrail-note">
        Values shown here are descriptive only — out-of-range flags are a pointer to discuss with a
        physician, not an interpretation of what a result means.
      </p>
    </div>
  );
}
