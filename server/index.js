import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { UPLOAD_DIR, one, all, run } from './db.js';
import { adminEmails } from './auth.js';
import { authenticate } from './auth.js';
import { api } from './routes.js';
import { syncSource } from './services.js';
import { seedIfEmpty } from './seed.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(self)');
  next();
});
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true }));
app.use('/api', authenticate, api);

const dist = path.resolve('dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, setHeaders: (res, p) => { if (p.endsWith('sw.js')) res.setHeader('Cache-Control', 'no-cache'); } }));
  app.get(/^(?!\/api|\/uploads).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

seedIfEmpty();
// Admin rights: on a public server, give them to the owner's own account (ADMIN_EMAILS), never to the shared demo login.
if (process.env.NODE_ENV === 'production' && process.env.DEMO_ADMIN !== '1') run("UPDATE users SET role = 'user' WHERE is_demo = 1 AND role = 'admin'");
for (const email of adminEmails()) run("UPDATE users SET role = 'admin' WHERE lower(email) = ?", email);
// Refresh external competition feeds every 6 hours.
setInterval(() => all('SELECT * FROM comp_sources').forEach((s) => syncSource(s)), 6 * 3600e3).unref();

const port = Number(process.env.PORT) || 8787;
app.listen(port, () => console.log(`Mats Fiske PB API on http://localhost:${port}`));
