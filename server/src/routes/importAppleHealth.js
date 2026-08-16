import { Router } from 'express';
import multer from 'multer';
import sax from 'sax';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { db } from '../db.js';

const upload = multer({ dest: os.tmpdir() });
const router = Router();

// Maps Apple HealthKit quantity type identifiers to daily_metrics columns.
// Whoop's proprietary Strain/Recovery Score are NOT standard HealthKit types
// and won't appear here — only HRV, resting HR, respiratory rate, and steps do.
const QUANTITY_TYPE_MAP = {
  HKQuantityTypeIdentifierHeartRateVariabilitySDNN: 'hrv_ms',
  HKQuantityTypeIdentifierRestingHeartRate: 'resting_hr',
  HKQuantityTypeIdentifierRespiratoryRate: 'respiratory_rate',
  HKQuantityTypeIdentifierStepCount: 'steps',
};

const SLEEP_TYPE = 'HKCategoryTypeIdentifierSleepAnalysis';
const ASLEEP_VALUES = new Set([
  'HKCategoryValueSleepAnalysisAsleep',
  'HKCategoryValueSleepAnalysisAsleepCore',
  'HKCategoryValueSleepAnalysisAsleepDeep',
  'HKCategoryValueSleepAnalysisAsleepREM',
  'HKCategoryValueSleepAnalysisAsleepUnspecified',
]);
const IN_BED_VALUE = 'HKCategoryValueSleepAnalysisInBed';

function dayKey(appleDateStr) {
  // Apple dates look like "2026-08-01 07:30:00 -0700"; the first 10 chars are the calendar day.
  return appleDateStr ? appleDateStr.slice(0, 10) : null;
}

function minutesBetween(startStr, endStr) {
  const start = new Date(startStr);
  const end = new Date(endStr);
  return (end - start) / 60000;
}

router.post('/', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'file is required (field name "file")' });

  const quantitySums = new Map(); // date -> { [col]: { sum, count } }
  const sleepAcc = new Map(); // date -> { asleepMin, inBedMin }

  const parser = sax.createStream(true);

  parser.on('opentag', (node) => {
    if (node.name !== 'Record') return;
    const attrs = node.attributes;
    const type = attrs.type;

    if (QUANTITY_TYPE_MAP[type]) {
      const col = QUANTITY_TYPE_MAP[type];
      const date = dayKey(attrs.startDate || attrs.creationDate);
      const value = parseFloat(attrs.value);
      if (!date || Number.isNaN(value)) return;
      if (!quantitySums.has(date)) quantitySums.set(date, {});
      const dayBucket = quantitySums.get(date);
      if (!dayBucket[col]) dayBucket[col] = { sum: 0, count: 0 };
      dayBucket[col].sum += value;
      dayBucket[col].count += 1;
      return;
    }

    if (type === SLEEP_TYPE) {
      const date = dayKey(attrs.startDate);
      if (!date) return;
      const mins = minutesBetween(attrs.startDate, attrs.endDate);
      if (!sleepAcc.has(date)) sleepAcc.set(date, { asleepMin: 0, inBedMin: 0 });
      const bucket = sleepAcc.get(date);
      if (ASLEEP_VALUES.has(attrs.value)) bucket.asleepMin += mins;
      if (attrs.value === IN_BED_VALUE) bucket.inBedMin += mins;
    }
  });

  parser.on('error', (err) => {
    res.status(400).json({ error: `failed to parse Apple Health export: ${err.message}` });
    fs.unlink(req.file.path, () => {});
  });

  parser.on('end', () => {
    const dates = new Set([...quantitySums.keys(), ...sleepAcc.keys()]);
    const upsert = db.prepare(`
      INSERT INTO daily_metrics (date, hrv_ms, resting_hr, respiratory_rate, sleep_total_min, sleep_efficiency, steps)
      VALUES (@date, @hrv_ms, @resting_hr, @respiratory_rate, @sleep_total_min, @sleep_efficiency, @steps)
      ON CONFLICT(date) DO UPDATE SET
        hrv_ms = COALESCE(excluded.hrv_ms, hrv_ms),
        resting_hr = COALESCE(excluded.resting_hr, resting_hr),
        respiratory_rate = COALESCE(excluded.respiratory_rate, respiratory_rate),
        sleep_total_min = COALESCE(excluded.sleep_total_min, sleep_total_min),
        sleep_efficiency = COALESCE(excluded.sleep_efficiency, sleep_efficiency),
        steps = COALESCE(excluded.steps, steps)
    `);

    const tx = db.transaction((allDates) => {
      for (const date of allDates) {
        const q = quantitySums.get(date) || {};
        const s = sleepAcc.get(date);
        upsert.run({
          date,
          hrv_ms: q.hrv_ms ? q.hrv_ms.sum / q.hrv_ms.count : null,
          resting_hr: q.resting_hr ? q.resting_hr.sum / q.resting_hr.count : null,
          respiratory_rate: q.respiratory_rate ? q.respiratory_rate.sum / q.respiratory_rate.count : null,
          steps: q.steps ? Math.round(q.steps.sum) : null,
          sleep_total_min: s ? Math.round(s.asleepMin) : null,
          sleep_efficiency: s && s.inBedMin > 0 ? Math.round((s.asleepMin / s.inBedMin) * 1000) / 10 : null,
        });
      }
    });
    tx(dates);

    fs.unlink(req.file.path, () => {});
    res.json({ days_imported: dates.size });
  });

  fs.createReadStream(req.file.path).pipe(parser);
});

export default router;
