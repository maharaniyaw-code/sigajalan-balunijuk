import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { db } from '../config/database.js';
import { requireAuth, signAuthToken, type AuthenticatedRequest } from '../middleware/auth.js';

export const authRouter = Router();

authRouter.post('/login', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
      return;
    }

    const user = await db.findUserByEmail(email);
    if (!user) {
      res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
      return;
    }

    // Kompatibel dengan hash bcrypt PHP ($2y$) maupun Node ($2a$/$2b$)
    const normalizedHash = user.password_hash.replace(/^\$2y\$/, '$2a$');
    const valid = await bcrypt.compare(password, normalizedHash);
    if (!valid) {
      res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
      return;
    }

    const token = signAuthToken({
      user_id: user.user_id,
      email: user.email,
      nama_lengkap: user.nama_lengkap,
      peran: user.peran,
    });

    res.json({
      token,
      user: {
        user_id: user.user_id,
        nama_lengkap: user.nama_lengkap,
        email: user.email,
        no_hp: user.no_hp,
        peran: user.peran,
        created_at: user.created_at,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan pada server saat proses masuk.' });
  }
});

authRouter.post('/register', async (req, res) => {
  try {
    const nama_lengkap =
      typeof req.body?.nama_lengkap === 'string' ? req.body.nama_lengkap.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const no_hp = typeof req.body?.no_hp === 'string' ? req.body.no_hp.trim() : null;

    if (!nama_lengkap || nama_lengkap.length < 3) {
      res.status(400).json({ error: 'Nama lengkap minimal 3 karakter.' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Format alamat email tidak valid.' });
      return;
    }
    if (!password || password.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }

    const existing = await db.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'Email tersebut sudah terdaftar.' });
      return;
    }

    const password_hash = await bcrypt.hash(password, 10);
    const created = await db.createUser({
      nama_lengkap,
      email,
      password_hash,
      no_hp: no_hp || null,
    });

    const token = signAuthToken({
      user_id: created.user_id,
      email: created.email,
      nama_lengkap: created.nama_lengkap,
      peran: created.peran,
    });

    res.status(201).json({ token, user: created });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Gagal mendaftarkan akun baru.' });
  }
});

authRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }
    const user = await db.findUserById(req.user.user_id);
    if (!user) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }
    res.json({ user });
  } catch (err) {
    console.error('Auth me error:', err);
    res.status(500).json({ error: 'Gagal memuat profil pengguna.' });
  }
});
