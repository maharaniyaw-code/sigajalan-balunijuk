import { Router } from 'express';
import { db } from '../config/database.js';
import { requireAdmin, requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import type { StatusPenanganan, TingkatKerusakan } from '../types/index.js';
import {
  classifyDamageAndScore,
  findNearestRuas,
  isSafeMediaUrl,
  isValidLatitude,
  isValidLongitude,
} from '../utils/spatial.js';

export const laporanRouter = Router();

const VALID_TINGKAT: TingkatKerusakan[] = ['ringan', 'sedang', 'berat'];
const VALID_STATUS: StatusPenanganan[] = [
  'menunggu_verifikasi',
  'terverifikasi',
  'dalam_perbaikan',
  'selesai',
  'ditolak',
];

laporanRouter.get('/', async (req, res) => {
  try {
    const tingkat = typeof req.query.tingkat === 'string' ? req.query.tingkat : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const ruas_id = req.query.ruas_id ? Number(req.query.ruas_id) : undefined;
    const user_id = req.query.user_id ? Number(req.query.user_id) : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;

    const data = await db.listLaporan({
      tingkat,
      status,
      ruas_id: Number.isFinite(ruas_id) ? ruas_id : undefined,
      user_id: Number.isFinite(user_id) ? user_id : undefined,
      search,
    });
    res.json({ data });
  } catch (err) {
    console.error('List laporan error:', err);
    res.status(500).json({ error: 'Gagal memuat daftar laporan kerusakan.' });
  }
});

laporanRouter.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID laporan tidak valid.' });
      return;
    }
    const item = await db.findLaporanById(id);
    if (!item) {
      res.status(404).json({ error: 'Laporan kerusakan tidak ditemukan.' });
      return;
    }
    res.json({ data: item });
  } catch (err) {
    console.error('Detail laporan error:', err);
    res.status(500).json({ error: 'Gagal memuat detail laporan.' });
  }
});

laporanRouter.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }

    const judul_laporan =
      typeof req.body?.judul_laporan === 'string' ? req.body.judul_laporan.trim() : '';
    const deskripsi =
      typeof req.body?.deskripsi === 'string' ? req.body.deskripsi.trim() : null;
    const kategori_id = Number(req.body?.kategori_id);
    const latitude = Number(req.body?.latitude);
    const longitude = Number(req.body?.longitude);
    const estimasi_luas_m2 = Number(req.body?.estimasi_luas_m2 ?? 0);
    const rawFotoUrl = typeof req.body?.foto_url === 'string' ? req.body.foto_url.trim() : '';
    const requestedRuasId =
      req.body?.ruas_id !== undefined && req.body?.ruas_id !== null && req.body?.ruas_id !== ''
        ? Number(req.body.ruas_id)
        : null;

    if (!judul_laporan || judul_laporan.length < 5) {
      res.status(400).json({ error: 'Judul laporan minimal 5 karakter.' });
      return;
    }
    if (!Number.isInteger(kategori_id) || kategori_id <= 0) {
      res.status(400).json({ error: 'Kategori kerusakan wajib dipilih.' });
      return;
    }
    if (!isValidLatitude(latitude) || !isValidLongitude(longitude)) {
      res.status(400).json({ error: 'Koordinat lokasi (latitude, longitude) SRID 4326 tidak valid.' });
      return;
    }
    if (!Number.isFinite(estimasi_luas_m2) || estimasi_luas_m2 < 0 || estimasi_luas_m2 > 5000) {
      res.status(400).json({ error: 'Estimasi luas kerusakan harus antara 0 hingga 5000 m².' });
      return;
    }

    const foto_url = rawFotoUrl || 'https://contoh-storage.local/sigajalan/dokumentasi-warga.jpg';
    if (!isSafeMediaUrl(foto_url)) {
      res.status(400).json({ error: 'Format URL foto tidak valid atau tidak diizinkan.' });
      return;
    }

    const kategori = await db.findKategoriById(kategori_id);
    if (!kategori) {
      res.status(404).json({ error: 'Kategori kerusakan tidak ditemukan.' });
      return;
    }

    const ruasList = await db.listRuasJalan();
    let selectedRuas = requestedRuasId
      ? ruasList.find((r) => r.ruas_id === requestedRuasId) || null
      : null;

    if (!selectedRuas) {
      const nearest = findNearestRuas(latitude, longitude, ruasList);
      if (nearest.ruas && nearest.distanceMeters <= 1500) {
        selectedRuas = nearest.ruas;
      }
    }

    const { tingkat_kerusakan, skor_prioritas } = classifyDamageAndScore({
      bobotKeparahan: kategori.bobot_keparahan,
      estimasiLuasM2: estimasi_luas_m2,
      jenisPerkerasan: selectedRuas?.jenis_perkerasan ?? null,
    });

    const created = await db.createLaporan({
      user_id: req.user.user_id,
      ruas_id: selectedRuas ? selectedRuas.ruas_id : null,
      kategori_id,
      judul_laporan,
      deskripsi,
      foto_url,
      latitude,
      longitude,
      estimasi_luas_m2,
      tingkat_kerusakan,
      skor_prioritas,
    });

    res.status(201).json({ data: created });
  } catch (err) {
    console.error('Create laporan error:', err);
    res.status(500).json({ error: 'Gagal menyimpan laporan kerusakan jalan.' });
  }
});

laporanRouter.patch(
  '/:id/verifikasi',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Autentikasi diperlukan.' });
        return;
      }

      const laporanId = Number(req.params.id);
      if (!Number.isInteger(laporanId) || laporanId <= 0) {
        res.status(400).json({ error: 'ID laporan tidak valid.' });
        return;
      }

      const existing = await db.findLaporanById(laporanId);
      if (!existing) {
        res.status(404).json({ error: 'Laporan kerusakan tidak ditemukan.' });
        return;
      }

      const tingkat_kerusakan = (req.body?.tingkat_kerusakan ||
        existing.tingkat_kerusakan) as TingkatKerusakan;
      const status_penanganan = (req.body?.status_penanganan ||
        existing.status_penanganan) as StatusPenanganan;
      const skor_prioritas = Number(
        req.body?.skor_prioritas !== undefined ? req.body.skor_prioritas : existing.skor_prioritas
      );
      const ruas_id =
        req.body?.ruas_id !== undefined
          ? req.body.ruas_id === null || req.body.ruas_id === ''
            ? null
            : Number(req.body.ruas_id)
          : existing.ruas_id;
      const catatan_tindakan =
        typeof req.body?.catatan_tindakan === 'string' && req.body.catatan_tindakan.trim()
          ? req.body.catatan_tindakan.trim()
          : null;
      const rawProgresUrl =
        typeof req.body?.foto_progres_url === 'string' ? req.body.foto_progres_url.trim() : '';

      if (!VALID_TINGKAT.includes(tingkat_kerusakan)) {
        res.status(400).json({ error: 'Tingkat kerusakan harus ringan, sedang, atau berat.' });
        return;
      }
      if (!VALID_STATUS.includes(status_penanganan)) {
        res.status(400).json({ error: 'Status penanganan tidak valid.' });
        return;
      }
      if (!Number.isInteger(skor_prioritas) || skor_prioritas < 0 || skor_prioritas > 100) {
        res.status(400).json({ error: 'Skor prioritas harus berupa bilangan bulat 0–100.' });
        return;
      }
      if (rawProgresUrl && !isSafeMediaUrl(rawProgresUrl)) {
        res.status(400).json({ error: 'Format URL foto progres tidak valid.' });
        return;
      }

      const updated = await db.updateLaporanByAdmin({
        laporan_id: laporanId,
        petugas_id: req.user.user_id,
        ruas_id: ruas_id && Number.isInteger(ruas_id) ? ruas_id : null,
        tingkat_kerusakan,
        skor_prioritas,
        status_penanganan,
        catatan_tindakan,
        foto_progres_url: rawProgresUrl || null,
      });

      res.json({ data: updated });
    } catch (err) {
      if (err instanceof Error && err.message === 'NOT_FOUND') {
        res.status(404).json({ error: 'Laporan tidak ditemukan.' });
        return;
      }
      console.error('Verify laporan error:', err);
      res.status(500).json({ error: 'Gagal memperbarui status dan klasifikasi laporan.' });
    }
  }
);
