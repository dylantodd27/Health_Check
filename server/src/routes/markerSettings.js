import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM marker_settings ORDER BY category ASC, display_name ASC').all());
});

router.put('/:marker_key', (req, res) => {
  const existing = db.prepare('SELECT * FROM marker_settings WHERE marker_key = ?').get(req.params.marker_key);
  if (!existing) return res.status(404).json({ error: 'not found' });
  const { display_name, retest_cadence_days, baseline_low, baseline_high, default_units } = req.body;
  db.prepare(`
    UPDATE marker_settings SET
      display_name = ?, retest_cadence_days = ?, baseline_low = ?, baseline_high = ?, default_units = ?
    WHERE marker_key = ?
  `).run(
    display_name ?? existing.display_name,
    retest_cadence_days === undefined ? existing.retest_cadence_days : retest_cadence_days,
    baseline_low === undefined ? existing.baseline_low : baseline_low,
    baseline_high === undefined ? existing.baseline_high : baseline_high,
    default_units ?? existing.default_units,
    req.params.marker_key
  );
  res.json(db.prepare('SELECT * FROM marker_settings WHERE marker_key = ?').get(req.params.marker_key));
});

// Create a custom marker (e.g. a new lab you start tracking)
router.post('/', (req, res) => {
  const { marker_key, display_name, category, default_units, retest_cadence_days, baseline_low, baseline_high } = req.body;
  if (!marker_key || !display_name || !category) {
    return res.status(400).json({ error: 'marker_key, display_name, and category are required' });
  }
  db.prepare(`
    INSERT INTO marker_settings (marker_key, display_name, category, default_units, retest_cadence_days, baseline_low, baseline_high)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(marker_key) DO NOTHING
  `).run(marker_key, display_name, category, default_units || null, retest_cadence_days ?? null, baseline_low ?? null, baseline_high ?? null);
  res.status(201).json(db.prepare('SELECT * FROM marker_settings WHERE marker_key = ?').get(marker_key));
});

export default router;
