import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer, ComposedChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceArea, Legend,
} from 'recharts';
import { getLabs, getMetrics, getMarkerSettings } from '../api.js';
import { rollingAverage } from '../rolling.js';

const RECOVERY_COLUMNS = new Set(['hrv_ms', 'resting_hr', 'respiratory_rate', 'sleep_total_min', 'strain', 'recovery_score', 'steps']);

function NoisyDot(props) {
  const { cx, cy, payload } = props;
  if (cx == null || cy == null) return null;
  if (payload.noisy) {
    return <circle cx={cx} cy={cy} r={4} fill="var(--surface-1)" stroke="var(--status-warning)" strokeWidth={2} />;
  }
  return <circle cx={cx} cy={cy} r={3} fill="var(--series-1)" />;
}

export default function Trends() {
  const [markers, setMarkers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [raw, setRaw] = useState([]);
  const [rollingWindow, setRollingWindow] = useState('off');

  useEffect(() => {
    getMarkerSettings().then((rows) => {
      setMarkers(rows);
      if (rows.length) setSelected(rows[0]);
    });
  }, []);

  useEffect(() => {
    if (!selected) return;
    if (selected.category === 'lab') {
      getLabs(selected.marker_key).then((rows) => setRaw(rows.map((r) => ({ date: r.date, value: r.value, noisy: r.noisy }))));
    } else if (RECOVERY_COLUMNS.has(selected.marker_key)) {
      getMetrics().then((rows) =>
        setRaw(rows.filter((r) => r[selected.marker_key] != null).map((r) => ({ date: r.date, value: r[selected.marker_key], noisy: false })))
      );
    } else {
      setRaw([]);
    }
  }, [selected]);

  const chartData = useMemo(() => {
    if (rollingWindow === 'off') return raw;
    const avg = rollingAverage(raw, Number(rollingWindow));
    return raw.map((r, i) => ({ ...r, rolling: avg[i] }));
  }, [raw, rollingWindow]);

  const hasBand = selected && (selected.baseline_low != null || selected.baseline_high != null);

  return (
    <div>
      <h2>Trends</h2>

      <div className="card">
        <div className="toolbar">
          <label style={{ minWidth: 220 }}>
            Marker
            <select value={selected?.marker_key || ''} onChange={(e) => setSelected(markers.find((m) => m.marker_key === e.target.value))}>
              {markers.map((m) => (
                <option key={m.marker_key} value={m.marker_key}>{m.display_name} ({m.category})</option>
              ))}
            </select>
          </label>
          <label style={{ minWidth: 160 }}>
            Rolling average
            <select value={rollingWindow} onChange={(e) => setRollingWindow(e.target.value)}>
              <option value="off">Off</option>
              <option value="7">7-day</option>
              <option value="30">30-day</option>
            </select>
          </label>
        </div>

        {chartData.length === 0 ? (
          <div className="empty-state">No data for this marker yet.</div>
        ) : (
          <ResponsiveContainer width="100%" height={360}>
            <ComposedChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--gridline)" vertical={false} />
              <XAxis dataKey="date" stroke="var(--axis)" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <YAxis stroke="var(--axis)" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} domain={['auto', 'auto']} />
              <Tooltip contentStyle={{ background: 'var(--surface-1)', border: '1px solid var(--border)', fontSize: 12 }} />
              {hasBand && (
                <ReferenceArea
                  y1={selected.baseline_low ?? undefined}
                  y2={selected.baseline_high ?? undefined}
                  fill="var(--series-1)"
                  fillOpacity={0.08}
                  ifOverflow="extendDomain"
                  label={{ value: 'baseline', position: 'insideTopLeft', fill: 'var(--text-muted)', fontSize: 10 }}
                />
              )}
              <Line
                type="monotone"
                dataKey="value"
                name={selected?.display_name}
                stroke="var(--series-1)"
                strokeWidth={2}
                dot={<NoisyDot />}
                connectNulls
              />
              {rollingWindow !== 'off' && (
                <Line
                  type="monotone"
                  dataKey="rolling"
                  name={`${rollingWindow}-day avg`}
                  stroke="var(--series-2)"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
              )}
              <Legend wrapperStyle={{ fontSize: 12, color: 'var(--text-secondary)' }} />
            </ComposedChart>
          </ResponsiveContainer>
        )}
        <p className="guardrail-note">
          Amber-ringed points fall within a few days of a logged context flag (illness, hard workout, travel) — treat them as noise, not signal.
        </p>
      </div>
    </div>
  );
}
