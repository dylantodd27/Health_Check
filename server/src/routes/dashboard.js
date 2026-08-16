import { Router } from 'express';
import { db } from '../db.js';
import { annotateNoise } from '../noise.js';

const router = Router();

const RECOVERY_COLUMNS = new Set([
  'hrv_ms', 'resting_hr', 'respiratory_rate', 'sleep_total_min', 'strain', 'recovery_score', 'steps',
]);

function direction(latest, prior) {
  if (latest == null || prior == null) return 'flat';
  if (latest > prior) return 'up';
  if (latest < prior) return 'down';
  return 'flat';
}

function outOfRange(value, low, high) {
  if (value == null) return false;
  if (low != null && value < low) return true;
  if (high != null && value > high) return true;
  return false;
}

router.get('/', (req, res) => {
  const markers = db.prepare('SELECT * FROM marker_settings ORDER BY category ASC, display_name ASC').all();
  const today = new Date();

  const result = markers.map((m) => {
    let latest = null;
    let prior = null;
    let noisy = false;

    if (m.category === 'lab') {
      const rows = db.prepare('SELECT date, value, units FROM lab_results WHERE marker = ? ORDER BY date DESC LIMIT 2').all(m.marker_key);
      if (rows[0]) latest = rows[0];
      if (rows[1]) prior = rows[1];
      if (latest) {
        noisy = annotateNoise([{ date: latest.date, marker: m.marker_key }])[0].noisy;
      }
    } else if (RECOVERY_COLUMNS.has(m.marker_key)) {
      const rows = db.prepare(
        `SELECT date, ${m.marker_key} AS value FROM daily_metrics WHERE ${m.marker_key} IS NOT NULL ORDER BY date DESC LIMIT 2`
      ).all();
      if (rows[0]) latest = rows[0];
      if (rows[1]) prior = rows[1];
    }

    let retest_due = null;
    let next_due_date = null;
    if (m.category === 'lab' && m.retest_cadence_days && latest) {
      const due = new Date(latest.date);
      due.setDate(due.getDate() + m.retest_cadence_days);
      next_due_date = due.toISOString().slice(0, 10);
      retest_due = due <= today;
    }

    return {
      marker_key: m.marker_key,
      display_name: m.display_name,
      category: m.category,
      units: m.default_units,
      latest_value: latest ? latest.value : null,
      latest_date: latest ? latest.date : null,
      prior_value: prior ? prior.value : null,
      direction: latest ? direction(latest.value, prior ? prior.value : null) : 'flat',
      baseline_low: m.baseline_low,
      baseline_high: m.baseline_high,
      out_of_range: latest ? outOfRange(latest.value, m.baseline_low, m.baseline_high) : false,
      noisy,
      retest_cadence_days: m.retest_cadence_days,
      next_due_date,
      retest_due,
    };
  });

  res.json(result);
});

export default router;
