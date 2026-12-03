import { Router } from 'express';
import { db } from '../config/database.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import type { JenisPerkerasan } from '../types/index.js';
import { findNearestRuas, isValidLatitude, isValidLongitude } from '../utils/spatial.js';

export const spatialRouter = Router();

const VALID_PERKERASAN: JenisPerkerasan[] = ['aspal', 'beton', 'paving', 'tanah_kerikil'];

spatialRouter.get('/kategori', async (_req, res) => {
  try {
    const items = await db.listKategori();
    res.json({ data: items });
  } catch (err) {
    console.error('List kategori error:', err);
    res.status(500).json({ error: 'Gagal mengambil daftar kategori kerusakan.' });
  }
});

spatialRouter.get('/ruas-jalan', async (_req, res) => {
  try {
    const items = await db.listRuasJalan();
    res.json({ data: items });
  } catch (err) {
    console.error('List ruas_jalan error:', err);
    res.status(500).json({ error: 'Gagal mengambil data ruas jalan.' });
  }
});

spatialRouter.get('/ruas-jalan/terdekat', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!isValidLatitude(lat) || !isValidLongitude(lng)) {
      res.status(400).json({ error: 'Koordinat lat dan lng tidak valid.' });
      return;
    }
    const ruasList = await db.listRuasJalan();
    const nearest = findNearestRuas(lat, lng, ruasList);
    res.json({ data: nearest });
  } catch (err) {
    console.error('Nearest ruas error:', err);
    res.status(500).json({ error: 'Gagal mencari ruas jalan terdekat.' });
  }
});

spatialRouter.post('/ruas-jalan', requireAuth, requireAdmin, async (req, res) => {
  try {
    const kode_ruas = typeof req.body?.kode_ruas === 'string' ? req.body.kode_ruas.trim().toUpperCase() : '';
    const nama_jalan = typeof req.body?.nama_jalan === 'string' ? req.body.nama_jalan.trim() : '';
    const dusun_lingkungan =
      typeof req.body?.dusun_lingkungan === 'string' ? req.body.dusun_lingkungan.trim() : 'Desa Balunijuk';
    const jenis_perkerasan = req.body?.jenis_perkerasan as JenisPerkerasan;
    const panjang_meter = req.body?.panjang_meter !== undefined ? Number(req.body.panjang_meter) : null;
    const lebar_meter = req.body?.lebar_meter !== undefined ? Number(req.body.lebar_meter) : null;
    const coordinates = Array.isArray(req.body?.coordinates) ? req.body.coordinates : [];

    if (!kode_ruas || !nama_jalan) {
      res.status(400).json({ error: 'Kode ruas dan nama jalan wajib diisi.' });
      return;
    }
    if (!VALID_PERKERASAN.includes(jenis_perkerasan)) {
      res.status(400).json({ error: 'Jenis perkerasan tidak valid.' });
      return;
    }
    if (
      coordinates.length < 2 ||
      !coordinates.every(
        (pt: unknown) =>
          Array.isArray(pt) &&
          pt.length === 2 &&
          isValidLatitude(Number(pt[0])) &&
          isValidLongitude(Number(pt[1]))
      )
    ) {
      res.status(400).json({
        error: 'Geometri ruas jalan membutuhkan minimal 2 titik koordinat [latitude, longitude].',
      });
      return;
    }

    const sanitizedCoords: [number, number][] = coordinates.map((pt: [number, number]) => [
      Number(pt[0]),
      Number(pt[1]),
    ]);

    const created = await db.createRuasJalan({
      kode_ruas,
      nama_jalan,
      dusun_lingkungan: dusun_lingkungan || 'Desa Balunijuk',
      jenis_perkerasan,
      panjang_meter: Number.isFinite(panjang_meter) ? panjang_meter : null,
      lebar_meter: Number.isFinite(lebar_meter) ? lebar_meter : null,
      coordinates: sanitizedCoords,
    });

    res.status(201).json({ data: created });
  } catch (err) {
    console.error('Create ruas_jalan error:', err);
    res.status(500).json({ error: 'Gagal menambahkan ruas jalan baru.' });
  }
});

spatialRouter.get('/statistik', async (_req, res) => {
  try {
    const [laporanList, ruasList] = await Promise.all([db.listLaporan(), db.listRuasJalan()]);

    const byTingkat = {
      ringan: laporanList.filter((l) => l.tingkat_kerusakan === 'ringan').length,
      sedang: laporanList.filter((l) => l.tingkat_kerusakan === 'sedang').length,
      berat: laporanList.filter((l) => l.tingkat_kerusakan === 'berat').length,
    };

    const byStatus = {
      menunggu_verifikasi: laporanList.filter((l) => l.status_penanganan === 'menunggu_verifikasi').length,
      terverifikasi: laporanList.filter((l) => l.status_penanganan === 'terverifikasi').length,
      dalam_perbaikan: laporanList.filter((l) => l.status_penanganan === 'dalam_perbaikan').length,
      selesai: laporanList.filter((l) => l.status_penanganan === 'selesai').length,
      ditolak: laporanList.filter((l) => l.status_penanganan === 'ditolak').length,
    };

    const avgPrioritas =
      laporanList.length > 0
        ? Math.round(
            laporanList.reduce((sum, l) => sum + Number(l.skor_prioritas || 0), 0) /
              laporanList.length
          )
        : 0;

    res.json({
      data: {
        total_laporan: laporanList.length,
        total_ruas: ruasList.length,
        total_panjang_meter: ruasList.reduce((sum, r) => sum + Number(r.panjang_meter || 0), 0),
        rata_skor_prioritas: avgPrioritas,
        by_tingkat: byTingkat,
        by_status: byStatus,
      },
    });
  } catch (err) {
    console.error('Statistik error:', err);
    res.status(500).json({ error: 'Gagal memuat statistik infrastruktur jalan.' });
  }
});
