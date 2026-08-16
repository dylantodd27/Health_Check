import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM context_flags ORDER BY date DESC').all());
});

router.post('/', (req, res) => {
  const { date, flag_type, note } = req.body;
  if (!date || !flag_type) return res.status(400).json({ error: 'date and flag_type are required' });
  const info = db.prepare('INSERT INTO context_flags (date, flag_type, note) VALUES (?, ?, ?)').run(date, flag_type, note || null);
  res.status(201).json(db.prepare('SELECT * FROM context_flags WHERE id = ?').get(info.lastInsertRowid));
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM context_flags WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

export default router;
