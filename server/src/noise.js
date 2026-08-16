import { db } from './db.js';

const DEFAULT_WINDOW_DAYS = 3;

function daysBetween(a, b) {
  return Math.abs((new Date(a) - new Date(b)) / 86400000);
}

// Marks each lab result as noisy if a context_flag falls within `windowDays`
// before (or on) the reading's date — so noisy readings render distinctly
// and aren't over-interpreted as real trend movement.
export function annotateNoise(labRows, windowDays = DEFAULT_WINDOW_DAYS) {
  if (labRows.length === 0) return labRows;
  const flags = db.prepare('SELECT date, flag_type, note FROM context_flags').all();
  return labRows.map((row) => {
    const nearbyFlags = flags.filter((f) => {
      const delta = (new Date(row.date) - new Date(f.date)) / 86400000;
      return delta >= 0 && delta <= windowDays;
    });
    return {
      ...row,
      noisy: nearbyFlags.length > 0,
      nearby_flags: nearbyFlags,
    };
  });
}
