import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer, ComposedChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine,
} from 'recharts';
import { getLabs, getMetrics, getMarkerSettings } from '../api.js';
import { rollingAverage } from '../rolling.js';

const RECOVERY_COLUMNS = new Set(['hrv_ms', 'resting_hr', 'respiratory_rate', 'sleep_total_min', 'strain', 'recovery_score', 'steps']);

// Index a series to its own first value = 100, so two differently-scaled
// measures (e.g. mg/L vs ms) can share one y-axis without the distortion
// of a dual-axis chart.
function indexSeries(points) {
  const first = points.find((p) => p.value != null)?.value;
  if (!first) return points.map((p) => ({ ...p, index: null }));
  return points.map((p) => ({ ...p, index: p.value == null ? null : (p.value / first) * 100 }));
}

function mergeByDate(a, aKeyPrefix, b, bKeyPrefix) {
  const map = new Map();
  a.forEach((p) => {
    map.set(p.date, { date: p.date, [`${aKeyPrefix}Index`]: p.index, [`${aKeyPrefix}Raw`]: p.value, [`${aKeyPrefix}Noisy`]: p.noisy });
  });
  b.forEach((p) => {
    const existing = map.get(p.date) || { date: p.date };
    map.set(p.date, { ...existing, [`${bKeyPrefix}Index`]: p.index, [`${bKeyPrefix}Raw`]: p.value });
  });
  return [...map.values()].sort((x, y) => (x.date < y.date ? -1 : 1));
}

export default function Overlay() {
  const [markers, setMarkers] = useState([]);
  const [labKey, setLabKey] = useState(null);
  const [recoveryKey, setRecoveryKey] = useState(null);
  const [smoothRecovery, setSmoothRecovery] = useState(true);
  const [labRaw, setLabRaw] = useState([]);
  const [recoveryRaw, setRecoveryRaw] = useState([]);

  useEffect(() => {
    getMarkerSettings().then((rows) => {
      setMarkers(rows);
      const labs = rows.filter((r) => r.category === 'lab');
      const recovery = rows.filter((r) => RECOVERY_COLUMNS.has(r.marker_key));
      if (labs.length) setLabKey(labs[0].marker_key);
      const hrv = recovery.find((r) => r.marker_key === 'hrv_ms') || recovery[0];
      if (hrv) setRecoveryKey(hrv.marker_key);
    });
  }, []);

  useEffect(() => {
    if (!labKey) return;
    getLabs(labKey).then((rows) => setLabRaw(rows.map((r) => ({ date: r.date, value: r.value, noisy: r.noisy }))));
  }, [labKey]);

  useEffect(() => {
    if (!recoveryKey) return;
    getMetrics().then((rows) =>
      setRecoveryRaw(rows.filter((r) => r[recoveryKey] != null).map((r) => ({ date: r.date, value: r[recoveryKey] })))
    );
  }, [recoveryKey]);

  const chartData = useMemo(() => {
    const labIndexed = indexSeries(labRaw);
    let recoverySeries = recoveryRaw;
    if (smoothRecovery && recoveryRaw.length > 0) {
      const avg = rollingAverage(recoveryRaw, 7);
      recoverySeries = recoveryRaw.map((r, i) => ({ ...r, value: avg[i] }));
    }
    const recoveryIndexed = indexSeries(recoverySeries);
    return mergeByDate(labIndexed, 'lab', recoveryIndexed, 'recovery');
  }, [labRaw, recoveryRaw, smoothRecovery]);

  const labMeta = markers.find((m) => m.marker_key === labKey);
  const recoveryMeta = markers.find((m) => m.marker_key === recoveryKey);

  const tooltipFormatter = (value, name, props) => {
    if (name === labMeta?.display_name) return [`${props.payload.labRaw ?? '—'} ${labMeta?.default_units || ''} (index ${value?.toFixed(1)})`, name];
    if (name === recoveryMeta?.display_name) return [`${props.payload.recoveryRaw?.toFixed?.(1) ?? '—'} ${recoveryMeta?.default_units || ''} (index ${value?.toFixed(1)})`, name];
    return [value, name];
  };

  return (
    <div>
      <h2>Overlay</h2>
      <div className="card">
        <div className="toolbar">
          <label style={{ minWidth: 200 }}>
            Lab trend
            <select value={labKey || ''} onChange={(e) => setLabKey(e.target.value)}>
              {markers.filter((m) => m.category === 'lab').map((m) => (
                <option key={m.marker_key} value={m.marker_key}>{m.display_name}</option>
              ))}
            </select>
          </label>
          <label style={{ minWidth: 200 }}>
            Behavior trend
            <select value={recoveryKey || ''} onChange={(e) => setRecoveryKey(e.target.value)}>
              {markers.filter((m) => RECOVERY_COLUMNS.has(m.marker_key)).map((m) => (
                <option key={m.marker_key} value={m.marker_key}>{m.display_name}</option>
              ))}
            </select>
          </label>
          <label style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 'auto' }}>
            <input type="checkbox" checked={smoothRecovery} onChange={(e) => setSmoothRecovery(e.target.checked)} />
            Smooth behavior line (7-day avg)
          </label>
        </div>

        {chartData.length === 0 ? (
          <div className="empty-state">Not enough data yet — add lab readings and import recovery data.</div>
        ) : (
          <ResponsiveContainer width="100%" height={380}>
            <ComposedChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--gridline)" vertical={false} />
              <XAxis dataKey="date" stroke="var(--axis)" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <YAxis
                stroke="var(--axis)"
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                label={{ value: 'Indexed (first reading = 100)', angle: -90, position: 'insideLeft', fill: 'var(--text-muted)', fontSize: 11 }}
              />
              <ReferenceLine y={100} stroke="var(--axis)" strokeDasharray="3 3" />
              <Tooltip contentStyle={{ background: 'var(--surface-1)', border: '1px solid var(--border)', fontSize: 12 }} formatter={tooltipFormatter} />
              <Legend wrapperStyle={{ fontSize: 12, color: 'var(--text-secondary)' }} />
              <Line type="monotone" dataKey="labIndex" name={labMeta?.display_name} stroke="var(--series-1)" strokeWidth={2} dot={{ r: 3 }} connectNulls />
              <Line type="monotone" dataKey="recoveryIndex" name={recoveryMeta?.display_name} stroke="var(--series-2)" strokeWidth={2} dot={false} connectNulls />
            </ComposedChart>
          </ResponsiveContainer>
        )}
        <p className="guardrail-note">
          Both series are indexed to their own first reading (=100) so they can share one axis — this is a visual
          overlay, not a statistical correlation. Read direction and timing together; draw no causal conclusions.
        </p>
      </div>
    </div>
  );
}
