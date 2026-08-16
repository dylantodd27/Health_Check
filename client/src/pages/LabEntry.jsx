import { useEffect, useState } from 'react';
import { getLabs, createLab, deleteLab, updateLab, getMarkerSettings } from '../api.js';

const today = () => new Date().toISOString().slice(0, 10);

export default function LabEntry() {
  const [labs, setLabs] = useState([]);
  const [markers, setMarkers] = useState([]);
  const [form, setForm] = useState({ date: today(), marker: '', value: '', units: '', lab_source: 'Rhythm', notes: '' });
  const [editingId, setEditingId] = useState(null);

  const refresh = () => {
    getLabs().then((rows) => setLabs(rows.reverse()));
  };

  useEffect(() => {
    refresh();
    getMarkerSettings().then((rows) => {
      const labMarkers = rows.filter((r) => r.category === 'lab');
      setMarkers(labMarkers);
      if (labMarkers.length && !form.marker) {
        setForm((f) => ({ ...f, marker: labMarkers[0].marker_key, units: labMarkers[0].default_units || '' }));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onMarkerChange = (marker_key) => {
    const m = markers.find((x) => x.marker_key === marker_key);
    setForm((f) => ({ ...f, marker: marker_key, units: m?.default_units || f.units }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const payload = { ...form, value: parseFloat(form.value) };
    if (Number.isNaN(payload.value)) return;
    if (editingId) {
      await updateLab(editingId, payload);
      setEditingId(null);
    } else {
      await createLab(payload);
    }
    setForm((f) => ({ ...f, value: '', notes: '' }));
    refresh();
  };

  const edit = (row) => {
    setEditingId(row.id);
    setForm({ date: row.date, marker: row.marker, value: String(row.value), units: row.units || '', lab_source: row.lab_source || '', notes: row.notes || '' });
  };

  const remove = async (id) => {
    await deleteLab(id);
    refresh();
  };

  return (
    <div>
      <h2>Lab Entry</h2>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>{editingId ? 'Edit reading' : 'New reading'}</h3>
        <form className="entry-form" onSubmit={submit}>
          <label>
            Date
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
          </label>
          <label>
            Marker
            <select value={form.marker} onChange={(e) => onMarkerChange(e.target.value)}>
              {markers.map((m) => (
                <option key={m.marker_key} value={m.marker_key}>{m.display_name}</option>
              ))}
            </select>
          </label>
          <label>
            Value
            <input type="number" step="any" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} required />
          </label>
          <label>
            Units
            <input type="text" value={form.units} onChange={(e) => setForm({ ...form, units: e.target.value })} />
          </label>
          <label>
            Lab source
            <input type="text" value={form.lab_source} onChange={(e) => setForm({ ...form, lab_source: e.target.value })} />
          </label>
          <label>
            Notes
            <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </label>
          <div>
            <button type="submit">{editingId ? 'Save' : 'Add reading'}</button>
            {editingId && (
              <button type="button" className="secondary" style={{ marginLeft: 8 }} onClick={() => { setEditingId(null); setForm((f) => ({ ...f, value: '', notes: '' })); }}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>History</h3>
        {labs.length === 0 ? (
          <div className="empty-state">No readings yet.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Date</th><th>Marker</th><th>Value</th><th>Units</th><th>Source</th><th>Notes</th><th>Flags</th><th></th>
              </tr>
            </thead>
            <tbody>
              {labs.map((row) => (
                <tr key={row.id}>
                  <td>{row.date}</td>
                  <td>{row.marker}</td>
                  <td>{row.value}</td>
                  <td>{row.units}</td>
                  <td>{row.lab_source}</td>
                  <td>{row.notes}</td>
                  <td>{row.noisy && <span className="badge noisy">Noisy</span>}</td>
                  <td>
                    <button className="secondary" onClick={() => edit(row)}>Edit</button>{' '}
                    <button className="danger" onClick={() => remove(row.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
