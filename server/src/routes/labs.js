import { Router } from 'express';
import { db } from '../db.js';
import { annotateNoise } from '../noise.js';

const router = Router();

router.get('/', (req, res) => {
  const { marker } = req.query;
  const rows = marker
    ? db.prepare('SELECT * FROM lab_results WHERE marker = ? ORDER BY date ASC').all(marker)
    : db.prepare('SELECT * FROM lab_results ORDER BY date ASC').all();
  res.json(annotateNoise(rows));
});

router.get('/markers', (req, res) => {
  const rows = db.prepare(`
    SELECT DISTINCT marker FROM lab_results
    UNION
    SELECT marker_key AS marker FROM marker_settings WHERE category = 'lab'
    ORDER BY marker ASC
  `).all();
  res.json(rows.map((r) => r.marker));
});

router.post('/', (req, res) => {
  const { date, marker, value, units, lab_source, notes } = req.body;
  if (!date || !marker || value === undefined || value === null) {
    return res.status(400).json({ error: 'date, marker, and value are required' });
  }
  const info = db.prepare(`
    INSERT INTO lab_results (date, marker, value, units, lab_source, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(date, marker, value, units || null, lab_source || null, notes || null);
  res.status(201).json(db.prepare('SELECT * FROM lab_results WHERE id = ?').get(info.lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM lab_results WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'not found' });
  const { date, marker, value, units, lab_source, notes } = req.body;
  db.prepare(`
    UPDATE lab_results SET date = ?, marker = ?, value = ?, units = ?, lab_source = ?, notes = ?
    WHERE id = ?
  `).run(
    date ?? existing.date,
    marker ?? existing.marker,
    value ?? existing.value,
    units ?? existing.units,
    lab_source ?? existing.lab_source,
    notes ?? existing.notes,
    req.params.id
  );
  res.json(db.prepare('SELECT * FROM lab_results WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM lab_results WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

export default router;
