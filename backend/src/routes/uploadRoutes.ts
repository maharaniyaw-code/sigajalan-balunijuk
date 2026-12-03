import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.js';

export function createUploadRouter(uploadsDir: string): Router {
  const resolvedBase = path.resolve(uploadsDir);
  if (!fs.existsSync(resolvedBase)) {
    fs.mkdirSync(resolvedBase, { recursive: true });
  }

  const ALLOWED_MIME: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
  };

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, resolvedBase);
    },
    filename: (_req, file, cb) => {
      const ext = ALLOWED_MIME[file.mimetype] || '.jpg';
      const uniqueName = `sigajalan_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
      cb(null, uniqueName);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_MIME[file.mimetype]) {
        cb(null, true);
      } else {
        cb(new Error('Hanya berkas gambar JPG, PNG, atau WebP yang diperbolehkan.'));
      }
    },
  });

  const router = Router();

  router.post('/', requireAuth, (req, res) => {
    upload.single('foto')(req, res, (err) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'Gagal mengunggah berkas foto.';
        res.status(400).json({ error: message });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Berkas foto tidak ditemukan.' });
        return;
      }

      const resolvedFile = path.resolve(resolvedBase, req.file.filename);
      if (!resolvedFile.startsWith(resolvedBase + path.sep)) {
        res.status(400).json({ error: 'Lokasi penyimpanan berkas tidak valid.' });
        return;
      }

      res.status(201).json({ url: `/uploads/${req.file.filename}` });
    });
  });

  return router;
}
