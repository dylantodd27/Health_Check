import { useEffect, useState } from 'react';
import { getMarkerSettings, updateMarkerSettings, createMarkerSettings } from '../api.js';

function EditableRow({ m, onSaved }) {
  const [form, setForm] = useState({
    display_name: m.display_name,
    baseline_low: m.baseline_low ?? '',
    baseline_high: m.baseline_high ?? '',
    retest_cadence_days: m.retest_cadence_days ?? '',
    default_units: m.default_units ?? '',
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    await updateMarkerSettings(m.marker_key, {
      display_name: form.display_name,
      baseline_low: form.baseline_low === '' ? null : parseFloat(form.baseline_low),
      baseline_high: form.baseline_high === '' ? null : parseFloat(form.baseline_high),
      retest_cadence_days: form.retest_cadence_days === '' ? null : parseInt(form.retest_cadence_days, 10),
      default_units: form.default_units,
    });
    setSaving(false);
    onSaved();
  };

  return (
    <tr>
      <td>{m.marker_key}</td>
      <td><input value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} style={{ width: 140 }} /></td>
      <td>{m.category}</td>
      <td><input value={form.default_units} onChange={(e) => setForm({ ...form, default_units: e.target.value })} style={{ width: 70 }} /></td>
      <td><input type="number" step="any" value={form.baseline_low} onChange={(e) => setForm({ ...form, baseline_low: e.target.value })} style={{ width: 80 }} /></td>
      <td><input type="number" step="any" value={form.baseline_high} onChange={(e) => setForm({ ...form, baseline_high: e.target.value })} style={{ width: 80 }} /></td>
      <td>
        {m.category === 'lab' ? (
          <input type="number" value={form.retest_cadence_days} onChange={(e) => setForm({ ...form, retest_cadence_days: e.target.value })} style={{ width: 70 }} />
        ) : (
          <span style={{ color: 'var(--text-muted)' }}>continuous</span>
        )}
      </td>
      <td><button className="secondary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></td>
    </tr>
  );
}

export default function Settings() {
  const [markers, setMarkers] = useState([]);
  const [newMarker, setNewMarker] = useState({ marker_key: '', display_name: '', default_units: '', retest_cadence_days: 90 });

  const refresh = () => getMarkerSettings().then(setMarkers);
  useEffect(() => { refresh(); }, []);

  const addMarker = async (e) => {
    e.preventDefault();
    if (!newMarker.marker_key || !newMarker.display_name) return;
    await createMarkerSettings({ ...newMarker, category: 'lab' });
    setNewMarker({ marker_key: '', display_name: '', default_units: '', retest_cadence_days: 90 });
    refresh();
  };

  return (
    <div>
      <h2>Settings</h2>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Markers, baseline ranges & retest cadence</h3>
        <p className="guardrail-note" style={{ marginTop: 0 }}>
          Baseline range shades a reference band on trend charts and flags out-of-range readings — it's a
          personal reference, not a clinical range. Retest cadence only applies to labs; recovery data is
          continuous and never needs a reminder.
        </p>
        <table>
          <thead>
            <tr><th>Key</th><th>Name</th><th>Category</th><th>Units</th><th>Baseline low</th><th>Baseline high</th><th>Retest (days)</th><th></th></tr>
          </thead>
          <tbody>
            {markers.map((m) => <EditableRow key={m.marker_key} m={m} onSaved={refresh} />)}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Add a lab marker</h3>
        <form className="entry-form" onSubmit={addMarker}>
          <label>
            Key
            <input value={newMarker.marker_key} onChange={(e) => setNewMarker({ ...newMarker, marker_key: e.target.value })} placeholder="e.g. vitamin_d" />
          </label>
          <label>
            Display name
            <input value={newMarker.display_name} onChange={(e) => setNewMarker({ ...newMarker, display_name: e.target.value })} placeholder="e.g. Vitamin D" />
          </label>
          <label>
            Units
            <input value={newMarker.default_units} onChange={(e) => setNewMarker({ ...newMarker, default_units: e.target.value })} placeholder="e.g. ng/mL" />
          </label>
          <label>
            Retest cadence (days)
            <input type="number" value={newMarker.retest_cadence_days} onChange={(e) => setNewMarker({ ...newMarker, retest_cadence_days: e.target.value })} />
          </label>
          <div>
            <button type="submit">Add marker</button>
          </div>
        </form>
      </div>
    </div>
  );
}
