import express from 'express';
import cors from 'cors';
import './db.js';

import labsRouter from './routes/labs.js';
import metricsRouter from './routes/metrics.js';
import flagsRouter from './routes/flags.js';
import markerSettingsRouter from './routes/markerSettings.js';
import dashboardRouter from './routes/dashboard.js';
import importAppleHealthRouter from './routes/importAppleHealth.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.use('/api/labs', labsRouter);
app.use('/api/metrics', metricsRouter);
app.use('/api/flags', flagsRouter);
app.use('/api/marker-settings', markerSettingsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/import/apple-health', importAppleHealthRouter);

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`Health Check server listening on http://localhost:${PORT}`);
});
