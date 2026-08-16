import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  const { start, end } = req.query;
  let rows;
  if (start && end) {
    rows = db.prepare('SELECT * FROM daily_metrics WHERE date BETWEEN ? AND ? ORDER BY date ASC').all(start, end);
  } else {
    rows = db.prepare('SELECT * FROM daily_metrics ORDER BY date ASC').all();
  }
  res.json(rows);
});

const upsertStmt = db.prepare(`
  INSERT INTO daily_metrics (date, hrv_ms, resting_hr, respiratory_rate, sleep_total_min, sleep_efficiency, strain, recovery_score, steps)
  VALUES (@date, @hrv_ms, @resting_hr, @respiratory_rate, @sleep_total_min, @sleep_efficiency, @strain, @recovery_score, @steps)
  ON CONFLICT(date) DO UPDATE SET
    hrv_ms = COALESCE(excluded.hrv_ms, hrv_ms),
    resting_hr = COALESCE(excluded.resting_hr, resting_hr),
    respiratory_rate = COALESCE(excluded.respiratory_rate, respiratory_rate),
    sleep_total_min = COALESCE(excluded.sleep_total_min, sleep_total_min),
    sleep_efficiency = COALESCE(excluded.sleep_efficiency, sleep_efficiency),
    strain = COALESCE(excluded.strain, strain),
    recovery_score = COALESCE(excluded.recovery_score, recovery_score),
    steps = COALESCE(excluded.steps, steps)
`);

function normalize(body) {
  return {
    date: body.date,
    hrv_ms: body.hrv_ms ?? null,
    resting_hr: body.resting_hr ?? null,
    respiratory_rate: body.respiratory_rate ?? null,
    sleep_total_min: body.sleep_total_min ?? null,
    sleep_efficiency: body.sleep_efficiency ?? null,
    strain: body.strain ?? null,
    recovery_score: body.recovery_score ?? null,
    steps: body.steps ?? null,
  };
}

router.post('/', (req, res) => {
  const body = req.body;
  if (!body.date) return res.status(400).json({ error: 'date is required' });
  upsertStmt.run(normalize(body));
  res.status(201).json(db.prepare('SELECT * FROM daily_metrics WHERE date = ?').get(body.date));
});

router.post('/bulk', (req, res) => {
  const rows = req.body.rows;
  if (!Array.isArray(rows)) return res.status(400).json({ error: 'rows must be an array' });
  const tx = db.transaction((items) => items.forEach((r) => upsertStmt.run(normalize(r))));
  tx(rows);
  res.status(201).json({ inserted: rows.length });
});

export default router;
