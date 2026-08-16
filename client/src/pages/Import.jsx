import { useState } from 'react';
import { importAppleHealth, createLab } from '../api.js';
import { parseCsv } from '../csv.js';

export default function ImportPage() {
  const [ahStatus, setAhStatus] = useState(null);
  const [ahProgress, setAhProgress] = useState(0);
  const [ahError, setAhError] = useState(null);

  const [csvStatus, setCsvStatus] = useState(null);
  const [csvError, setCsvError] = useState(null);

  const onAppleHealthFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAhError(null);
    setAhStatus('Uploading & parsing…');
    setAhProgress(0);
    try {
      const result = await importAppleHealth(file, (evt) => {
        if (evt.total) setAhProgress(Math.round((evt.loaded / evt.total) * 100));
      });
      setAhStatus(`Imported ${result.days_imported} day(s) of recovery data.`);
    } catch (err) {
      setAhError(err.response?.data?.error || err.message);
      setAhStatus(null);
    }
  };

  const onCsvFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvError(null);
    setCsvStatus('Importing…');
    try {
      const text = await file.text();
      const rows = parseCsv(text);
      let count = 0;
      for (const row of rows) {
        const date = row.date;
        const marker = row.marker;
        const value = parseFloat(row.value);
        if (!date || !marker || Number.isNaN(value)) continue;
        await createLab({
          date,
          marker,
          value,
          units: row.units || null,
          lab_source: row.lab_source || row.source || null,
          notes: row.notes || null,
        });
        count += 1;
      }
      setCsvStatus(`Imported ${count} lab reading(s).`);
    } catch (err) {
      setCsvError(err.message);
      setCsvStatus(null);
    }
  };

  return (
    <div>
      <h2>Import</h2>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Apple Health export (recovery data)</h3>
        <p className="guardrail-note" style={{ marginTop: 0 }}>
          In the Health app: Profile → Export All Health Data → AirDrop or save the zip, then unzip it and
          upload the <code>export.xml</code> file here. This pulls in HRV, resting heart rate, respiratory
          rate, sleep, and steps — everything Whoop writes to Apple Health except its proprietary Strain and
          Recovery Score, which aren't standard HealthKit types.
        </p>
        <input type="file" accept=".xml" onChange={onAppleHealthFile} />
        {ahStatus && <p>{ahStatus} {ahProgress > 0 && ahProgress < 100 ? `(${ahProgress}%)` : ''}</p>}
        {ahError && <p style={{ color: 'var(--status-critical)' }}>{ahError}</p>}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>CSV import (lab results)</h3>
        <p className="guardrail-note" style={{ marginTop: 0 }}>
          Columns: <code>date, marker, value, units, lab_source, notes</code> (header row required; date as YYYY-MM-DD).
        </p>
        <input type="file" accept=".csv" onChange={onCsvFile} />
        {csvStatus && <p>{csvStatus}</p>}
        {csvError && <p style={{ color: 'var(--status-critical)' }}>{csvError}</p>}
      </div>
    </div>
  );
}
