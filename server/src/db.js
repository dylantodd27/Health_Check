import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'health.db');
export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS lab_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  marker TEXT NOT NULL,
  value REAL NOT NULL,
  units TEXT,
  lab_source TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS daily_metrics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL UNIQUE,
  hrv_ms REAL,
  resting_hr REAL,
  respiratory_rate REAL,
  sleep_total_min REAL,
  sleep_efficiency REAL,
  strain REAL,
  recovery_score REAL,
  steps INTEGER
);

CREATE TABLE IF NOT EXISTS context_flags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  flag_type TEXT NOT NULL,
  note TEXT
);

CREATE TABLE IF NOT EXISTS marker_settings (
  marker_key TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  category TEXT NOT NULL,
  default_units TEXT,
  retest_cadence_days INTEGER,
  baseline_low REAL,
  baseline_high REAL
);

CREATE INDEX IF NOT EXISTS idx_lab_results_marker_date ON lab_results(marker, date);
CREATE INDEX IF NOT EXISTS idx_daily_metrics_date ON daily_metrics(date);
CREATE INDEX IF NOT EXISTS idx_context_flags_date ON context_flags(date);
`);

const seedMarkers = [
  // labs
  { marker_key: 'hs_CRP', display_name: 'hs-CRP', category: 'lab', default_units: 'mg/L', retest_cadence_days: 90, baseline_low: null, baseline_high: 1.0 },
  { marker_key: 'ApoB', display_name: 'ApoB', category: 'lab', default_units: 'mg/dL', retest_cadence_days: 180, baseline_low: null, baseline_high: null },
  { marker_key: 'HbA1c', display_name: 'HbA1c', category: 'lab', default_units: '%', retest_cadence_days: 180, baseline_low: null, baseline_high: null },
  { marker_key: 'fasting_glucose', display_name: 'Fasting Glucose', category: 'lab', default_units: 'mg/dL', retest_cadence_days: 180, baseline_low: null, baseline_high: null },
  { marker_key: 'fasting_insulin', display_name: 'Fasting Insulin', category: 'lab', default_units: 'uIU/mL', retest_cadence_days: 180, baseline_low: null, baseline_high: null },
  { marker_key: 'ldl', display_name: 'LDL Cholesterol', category: 'lab', default_units: 'mg/dL', retest_cadence_days: 180, baseline_low: null, baseline_high: null },
  { marker_key: 'hdl', display_name: 'HDL Cholesterol', category: 'lab', default_units: 'mg/dL', retest_cadence_days: 180, baseline_low: null, baseline_high: null },
  { marker_key: 'triglycerides', display_name: 'Triglycerides', category: 'lab', default_units: 'mg/dL', retest_cadence_days: 180, baseline_low: null, baseline_high: null },
  // recovery (continuous, no reminder, baseline from user's Aug 2026 stats)
  { marker_key: 'hrv_ms', display_name: 'HRV', category: 'recovery', default_units: 'ms', retest_cadence_days: null, baseline_low: 32, baseline_high: 52 },
  { marker_key: 'resting_hr', display_name: 'Resting HR', category: 'recovery', default_units: 'bpm', retest_cadence_days: null, baseline_low: 52, baseline_high: 75 },
  { marker_key: 'respiratory_rate', display_name: 'Respiratory Rate', category: 'recovery', default_units: '/min', retest_cadence_days: null, baseline_low: 17.5, baseline_high: 18.3 },
  { marker_key: 'steps', display_name: 'Steps', category: 'recovery', default_units: 'steps', retest_cadence_days: null, baseline_low: null, baseline_high: null },
  { marker_key: 'sleep_total_min', display_name: 'Sleep Duration', category: 'recovery', default_units: 'min', retest_cadence_days: null, baseline_low: null, baseline_high: null },
  { marker_key: 'strain', display_name: 'Strain', category: 'recovery', default_units: 'score', retest_cadence_days: null, baseline_low: null, baseline_high: null },
  { marker_key: 'recovery_score', display_name: 'Recovery Score', category: 'recovery', default_units: '%', retest_cadence_days: null, baseline_low: null, baseline_high: null },
];

const insertMarker = db.prepare(`
  INSERT INTO marker_settings (marker_key, display_name, category, default_units, retest_cadence_days, baseline_low, baseline_high)
  VALUES (@marker_key, @display_name, @category, @default_units, @retest_cadence_days, @baseline_low, @baseline_high)
  ON CONFLICT(marker_key) DO NOTHING
`);
const seedTx = db.transaction((rows) => rows.forEach((r) => insertMarker.run(r)));
seedTx(seedMarkers);

export default db;
