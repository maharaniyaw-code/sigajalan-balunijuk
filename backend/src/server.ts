import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { configureApiApp } from './app.js';
import { initDatabase } from './config/database.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../uploads');

async function startStandaloneBackend() {
  const app = express();
  const port = Number(process.env.PORT || 5000);

  await initDatabase();
  configureApiApp(app, uploadsDir);

  app.listen(port, '0.0.0.0', () => {
    console.log(`[SIGAjalan Backend] REST API berjalan di http://localhost:${port}`);
  });
}

startStandaloneBackend().catch((err) => {
  console.error('Gagal menjalankan backend SIGAjalan:', err);
  process.exit(1);
});
