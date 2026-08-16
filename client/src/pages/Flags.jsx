import { useEffect, useState } from 'react';
import { getFlags, createFlag, deleteFlag } from '../api.js';

const today = () => new Date().toISOString().slice(0, 10);
const FLAG_TYPES = ['illness', 'hard_workout', 'travel', 'poor_sleep', 'other'];

export default function FlagsPage() {
  const [flags, setFlags] = useState([]);
  const [form, setForm] = useState({ date: today(), flag_type: FLAG_TYPES[0], note: '' });

  const refresh = () => getFlags().then(setFlags);
  useEffect(() => { refresh(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    await createFlag(form);
    setForm((f) => ({ ...f, note: '' }));
    refresh();
  };

  const remove = async (id) => {
    await deleteFlag(id);
    refresh();
  };

  return (
    <div>
      <h2>Context Flags</h2>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Log a noisy period</h3>
        <form className="entry-form" onSubmit={submit}>
          <label>
            Date
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
          </label>
          <label>
            Type
            <select value={form.flag_type} onChange={(e) => setForm({ ...form, flag_type: e.target.value })}>
              {FLAG_TYPES.map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
            </select>
          </label>
          <label>
            Note
            <input type="text" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="optional" />
          </label>
          <div>
            <button type="submit">Add flag</button>
          </div>
        </form>
        <p className="guardrail-note">
          Lab readings drawn within a few days of a flag are marked "noisy" on trend charts and dashboard tiles.
        </p>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>History</h3>
        {flags.length === 0 ? (
          <div className="empty-state">No flags logged.</div>
        ) : (
          <table>
            <thead><tr><th>Date</th><th>Type</th><th>Note</th><th></th></tr></thead>
            <tbody>
              {flags.map((f) => (
                <tr key={f.id}>
                  <td>{f.date}</td>
                  <td>{f.flag_type.replace('_', ' ')}</td>
                  <td>{f.note}</td>
                  <td><button className="danger" onClick={() => remove(f.id)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
