import fs from 'fs';
import mysql, { type Pool, type RowDataPacket, type ResultSetHeader } from 'mysql2/promise';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  SEED_KATEGORI,
  SEED_LAPORAN,
  SEED_LOGS,
  SEED_RUAS_JALAN,
  SEED_USERS,
} from './seedData.js';
import type {
  JenisPerkerasan,
  KategoriKerusakanRecord,
  LaporanKerusakanRecord,
  LogPenangananRecord,
  PublicUser,
  RuasJalanRecord,
  StatusPenanganan,
  TingkatKerusakan,
  UserRecord,
} from '../types/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORE_FILE = path.resolve(__dirname, '../../data/sigajalan-store.json');

let pool: Pool | null = null;
let mysqlConnected = false;

interface PersistedStore {
  users: UserRecord[];
  kategori: KategoriKerusakanRecord[];
  ruasJalan: RuasJalanRecord[];
  laporan: LaporanKerusakanRecord[];
  logs: LogPenangananRecord[];
}

function createInitialStore(): PersistedStore {
  return {
    users: structuredClone(SEED_USERS),
    kategori: structuredClone(SEED_KATEGORI),
    ruasJalan: structuredClone(SEED_RUAS_JALAN),
    laporan: structuredClone(SEED_LAPORAN),
    logs: structuredClone(SEED_LOGS),
  };
}

function loadStoreFromDisk(): PersistedStore {
  const fallback = createInitialStore();
  try {
    if (!fs.existsSync(STORE_FILE)) {
      return fallback;
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedStore>;
    if (!parsed || typeof parsed !== 'object') {
      return fallback;
    }

    const users = Array.isArray(parsed.users) && parsed.users.length > 0
      ? parsed.users
      : fallback.users;
    // Ensure core seed accounts remain present
    const existingEmails = new Set(users.map((u) => u.email.toLowerCase()));
    for (const seedUser of fallback.users) {
      if (!existingEmails.has(seedUser.email.toLowerCase())) {
        users.push(seedUser);
      }
    }

    return {
      users,
      kategori:
        Array.isArray(parsed.kategori) && parsed.kategori.length > 0
          ? parsed.kategori
          : fallback.kategori,
      ruasJalan:
        Array.isArray(parsed.ruasJalan) && parsed.ruasJalan.length > 0
          ? parsed.ruasJalan
          : fallback.ruasJalan,
      laporan:
        Array.isArray(parsed.laporan) && parsed.laporan.length > 0
          ? parsed.laporan
          : fallback.laporan,
      logs: Array.isArray(parsed.logs) ? parsed.logs : fallback.logs,
    };
  } catch (err) {
    console.warn(
      '[SIGAjalan Store] Gagal membaca berkas store lokal, memakai data awal:',
      err instanceof Error ? err.message : String(err)
    );
    return fallback;
  }
}

function saveStoreToDisk(store: PersistedStore): void {
  try {
    const dir = path.dirname(STORE_FILE);
    fs.mkdirSync(dir, { recursive: true });
    const tmpFile = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch (err) {
    console.error(
      '[SIGAjalan Store] Gagal menyimpan perubahan ke berkas lokal:',
      err instanceof Error ? err.message : String(err)
    );
  }
}

// Persistent fallback store initialized from disk or sigajalan SQL seed
const memoryStore: PersistedStore = loadStoreFromDisk();

export async function initDatabase(): Promise<{ mode: 'mysql' | 'memory' }> {
  const host = process.env.DB_HOST || '127.0.0.1';
  const port = Number(process.env.DB_PORT || 3306);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const database = process.env.DB_NAME || 'sigajalan';

  try {
    const candidatePool = mysql.createPool({
      host,
      port,
      user,
      password,
      database,
      waitForConnections: true,
      connectionLimit: 10,
      namedPlaceholders: false,
      connectTimeout: 2000,
    });

    const conn = await candidatePool.getConnection();
    await conn.query('SELECT 1');
    conn.release();

    pool = candidatePool;
    mysqlConnected = true;
    console.log(`[SIGAjalan DB] Connected to MySQL (${host}:${port}/${database})`);
    return { mode: 'mysql' };
  } catch (err) {
    mysqlConnected = false;
    pool = null;
    if (!fs.existsSync(STORE_FILE)) {
      saveStoreToDisk(memoryStore);
    }
    console.warn(
      '[SIGAjalan DB] MySQL not reachable; running with persistent local store:',
      err instanceof Error ? err.message : String(err)
    );
    return { mode: 'memory' };
  }
}

export function isMysqlMode(): boolean {
  return mysqlConnected && pool !== null;
}

function toPublicUser(u: UserRecord): PublicUser {
  return {
    user_id: u.user_id,
    nama_lengkap: u.nama_lengkap,
    email: u.email,
    no_hp: u.no_hp,
    peran: u.peran,
    created_at: u.created_at,
  };
}

function nowWibTimestamp(): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .format(new Date())
    .replace('T', ' ');
}

function parseGeoJsonLineString(raw: unknown): [number, number][] {
  if (!raw) return [];
  const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (obj && Array.isArray(obj.coordinates)) {
    // GeoJSON coordinates are [longitude, latitude] -> convert to [latitude, longitude] for Leaflet
    return obj.coordinates.map((pt: [number, number]) => [Number(pt[1]), Number(pt[0])]);
  }
  return [];
}

export const db = {
  async findUserByEmail(email: string): Promise<UserRecord | null> {
    if (isMysqlMode() && pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT user_id, nama_lengkap, email, password_hash, no_hp, peran, DATE_FORMAT(created_at, "%Y-%m-%d %H:%i:%s") AS created_at FROM users WHERE email = ? LIMIT 1',
        [email]
      );
      return rows.length > 0 ? (rows[0] as UserRecord) : null;
    }
    return memoryStore.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
  },

  async findUserById(userId: number): Promise<PublicUser | null> {
    if (isMysqlMode() && pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT user_id, nama_lengkap, email, no_hp, peran, DATE_FORMAT(created_at, "%Y-%m-%d %H:%i:%s") AS created_at FROM users WHERE user_id = ? LIMIT 1',
        [userId]
      );
      return rows.length > 0 ? (rows[0] as PublicUser) : null;
    }
    const found = memoryStore.users.find((u) => u.user_id === userId);
    return found ? toPublicUser(found) : null;
  },

  async createUser(input: {
    nama_lengkap: string;
    email: string;
    password_hash: string;
    no_hp: string | null;
  }): Promise<PublicUser> {
    if (isMysqlMode() && pool) {
      const [result] = await pool.execute<ResultSetHeader>(
        'INSERT INTO users (nama_lengkap, email, password_hash, no_hp, peran) VALUES (?, ?, ?, ?, ?)',
        [input.nama_lengkap, input.email, input.password_hash, input.no_hp, 'warga']
      );
      const created = await this.findUserById(result.insertId);
      if (!created) throw new Error('Gagal membaca data pengguna baru');
      return created;
    }

    const nextId =
      memoryStore.users.reduce((max, u) => Math.max(max, u.user_id), 0) + 1;
    const now = nowWibTimestamp();
    const record: UserRecord = {
      user_id: nextId,
      nama_lengkap: input.nama_lengkap,
      email: input.email,
      password_hash: input.password_hash,
      no_hp: input.no_hp,
      peran: 'warga',
      created_at: now,
    };
    memoryStore.users.push(record);
    saveStoreToDisk(memoryStore);
    return toPublicUser(record);
  },

  async listKategori(): Promise<KategoriKerusakanRecord[]> {
    if (isMysqlMode() && pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT kategori_id, jenis_kerusakan, bobot_keparahan, deskripsi_parameter FROM kategori_kerusakan ORDER BY bobot_keparahan ASC'
      );
      return rows as KategoriKerusakanRecord[];
    }
    return [...memoryStore.kategori].sort((a, b) => a.bobot_keparahan - b.bobot_keparahan);
  },

  async findKategoriById(kategoriId: number): Promise<KategoriKerusakanRecord | null> {
    if (isMysqlMode() && pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT kategori_id, jenis_kerusakan, bobot_keparahan, deskripsi_parameter FROM kategori_kerusakan WHERE kategori_id = ? LIMIT 1',
        [kategoriId]
      );
      return rows.length > 0 ? (rows[0] as KategoriKerusakanRecord) : null;
    }
    return memoryStore.kategori.find((k) => k.kategori_id === kategoriId) || null;
  },

  async listRuasJalan(): Promise<RuasJalanRecord[]> {
    if (isMysqlMode() && pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT r.ruas_id, r.kode_ruas, r.nama_jalan, r.dusun_lingkungan, r.jenis_perkerasan,
                CAST(r.panjang_meter AS DOUBLE) AS panjang_meter,
                CAST(r.lebar_meter AS DOUBLE) AS lebar_meter,
                ST_AsGeoJSON(r.geom) AS geom_geojson,
                COUNT(CASE WHEN l.status_penanganan NOT IN ('selesai', 'ditolak') THEN 1 END) AS laporan_aktif
         FROM ruas_jalan r
         LEFT JOIN laporan_kerusakan l ON l.ruas_id = r.ruas_id
         GROUP BY r.ruas_id
         ORDER BY r.kode_ruas ASC`
      );
      return rows.map((row) => ({
        ruas_id: Number(row.ruas_id),
        kode_ruas: String(row.kode_ruas),
        nama_jalan: String(row.nama_jalan),
        dusun_lingkungan: row.dusun_lingkungan ? String(row.dusun_lingkungan) : null,
        jenis_perkerasan: row.jenis_perkerasan as JenisPerkerasan,
        panjang_meter: row.panjang_meter !== null ? Number(row.panjang_meter) : null,
        lebar_meter: row.lebar_meter !== null ? Number(row.lebar_meter) : null,
        coordinates: parseGeoJsonLineString(row.geom_geojson),
        laporan_aktif: Number(row.laporan_aktif || 0),
      }));
    }

    return memoryStore.ruasJalan.map((r) => ({
      ...r,
      laporan_aktif: memoryStore.laporan.filter(
        (l) =>
          l.ruas_id === r.ruas_id &&
          l.status_penanganan !== 'selesai' &&
          l.status_penanganan !== 'ditolak'
      ).length,
    }));
  },

  async createRuasJalan(input: {
    kode_ruas: string;
    nama_jalan: string;
    dusun_lingkungan: string | null;
    jenis_perkerasan: JenisPerkerasan;
    panjang_meter: number | null;
    lebar_meter: number | null;
    coordinates: [number, number][]; // [lat, lng][]
  }): Promise<RuasJalanRecord> {
    if (isMysqlMode() && pool) {
      // MySQL 8 SRID 4326 WKT uses (latitude longitude) order
      const wktPoints = input.coordinates.map(([lat, lng]) => `${lat} ${lng}`).join(', ');
      const wkt = `LINESTRING(${wktPoints})`;
      const [result] = await pool.execute<ResultSetHeader>(
        `INSERT INTO ruas_jalan (kode_ruas, nama_jalan, dusun_lingkungan, jenis_perkerasan, panjang_meter, lebar_meter, geom)
         VALUES (?, ?, ?, ?, ?, ?, ST_GeomFromText(?, 4326))`,
        [
          input.kode_ruas,
          input.nama_jalan,
          input.dusun_lingkungan,
          input.jenis_perkerasan,
          input.panjang_meter,
          input.lebar_meter,
          wkt,
        ]
      );
      const list = await this.listRuasJalan();
      const created = list.find((r) => r.ruas_id === result.insertId);
      if (!created) throw new Error('Gagal membaca ruas jalan baru');
      return created;
    }

    const nextId =
      memoryStore.ruasJalan.reduce((max, r) => Math.max(max, r.ruas_id), 0) + 1;
    const record: RuasJalanRecord = {
      ruas_id: nextId,
      kode_ruas: input.kode_ruas,
      nama_jalan: input.nama_jalan,
      dusun_lingkungan: input.dusun_lingkungan,
      jenis_perkerasan: input.jenis_perkerasan,
      panjang_meter: input.panjang_meter,
      lebar_meter: input.lebar_meter,
      coordinates: input.coordinates,
      laporan_aktif: 0,
    };
    memoryStore.ruasJalan.push(record);
    saveStoreToDisk(memoryStore);
    return record;
  },

  async listLaporan(filters?: {
    tingkat?: string;
    status?: string;
    ruas_id?: number;
    user_id?: number;
    search?: string;
  }): Promise<LaporanKerusakanRecord[]> {
    if (isMysqlMode() && pool) {
      const clauses: string[] = [];
      const params: (string | number)[] = [];

      if (filters?.tingkat && filters.tingkat !== 'semua') {
        clauses.push('l.tingkat_kerusakan = ?');
        params.push(filters.tingkat);
      }
      if (filters?.status && filters.status !== 'semua') {
        clauses.push('l.status_penanganan = ?');
        params.push(filters.status);
      }
      if (filters?.ruas_id) {
        clauses.push('l.ruas_id = ?');
        params.push(filters.ruas_id);
      }
      if (filters?.user_id) {
        clauses.push('l.user_id = ?');
        params.push(filters.user_id);
      }
      if (filters?.search && filters.search.trim()) {
        clauses.push('(l.judul_laporan LIKE ? OR l.deskripsi LIKE ? OR r.nama_jalan LIKE ?)');
        const q = `%${filters.search.trim()}%`;
        params.push(q, q, q);
      }

      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT l.laporan_id, l.user_id, u.nama_lengkap AS pelapor_nama, u.no_hp AS pelapor_no_hp,
                l.ruas_id, r.kode_ruas, r.nama_jalan, r.dusun_lingkungan, r.jenis_perkerasan,
                l.kategori_id, k.jenis_kerusakan, k.bobot_keparahan,
                l.judul_laporan, l.deskripsi, l.foto_url,
                ST_Latitude(l.lokasi_titik) AS latitude,
                ST_Longitude(l.lokasi_titik) AS longitude,
                CAST(l.estimasi_luas_m2 AS DOUBLE) AS estimasi_luas_m2,
                l.tingkat_kerusakan, l.skor_prioritas, l.status_penanganan,
                DATE_FORMAT(l.tanggal_lapor, "%Y-%m-%d %H:%i:%s") AS tanggal_lapor
         FROM laporan_kerusakan l
         JOIN users u ON u.user_id = l.user_id
         LEFT JOIN ruas_jalan r ON r.ruas_id = l.ruas_id
         JOIN kategori_kerusakan k ON k.kategori_id = l.kategori_id
         ${whereSql}
         ORDER BY l.skor_prioritas DESC, l.tanggal_lapor DESC`,
        params
      );

      const [logRows] = await pool.execute<RowDataPacket[]>(
        `SELECT lg.log_id, lg.laporan_id, lg.petugas_id, u.nama_lengkap AS petugas_nama,
                lg.status_sebelumnya, lg.status_baru, lg.catatan_tindakan, lg.foto_progres_url,
                DATE_FORMAT(lg.waktu_update, "%Y-%m-%d %H:%i:%s") AS waktu_update
         FROM log_penanganan lg
         JOIN users u ON u.user_id = lg.petugas_id
         ORDER BY lg.waktu_update DESC, lg.log_id DESC`
      );

      const logsByLaporan = new Map<number, LogPenangananRecord[]>();
      for (const lg of logRows) {
        const lid = Number(lg.laporan_id);
        if (!logsByLaporan.has(lid)) logsByLaporan.set(lid, []);
        logsByLaporan.get(lid)!.push({
          log_id: Number(lg.log_id),
          laporan_id: lid,
          petugas_id: Number(lg.petugas_id),
          petugas_nama: String(lg.petugas_nama),
          status_sebelumnya: lg.status_sebelumnya ? String(lg.status_sebelumnya) : null,
          status_baru: String(lg.status_baru),
          catatan_tindakan: lg.catatan_tindakan ? String(lg.catatan_tindakan) : null,
          foto_progres_url: lg.foto_progres_url ? String(lg.foto_progres_url) : null,
          waktu_update: String(lg.waktu_update),
        });
      }

      return rows.map((row) => ({
        laporan_id: Number(row.laporan_id),
        user_id: Number(row.user_id),
        pelapor_nama: String(row.pelapor_nama),
        pelapor_no_hp: row.pelapor_no_hp ? String(row.pelapor_no_hp) : null,
        ruas_id: row.ruas_id ? Number(row.ruas_id) : null,
        kode_ruas: row.kode_ruas ? String(row.kode_ruas) : null,
        nama_jalan: row.nama_jalan ? String(row.nama_jalan) : null,
        dusun_lingkungan: row.dusun_lingkungan ? String(row.dusun_lingkungan) : null,
        jenis_perkerasan: row.jenis_perkerasan ? (row.jenis_perkerasan as JenisPerkerasan) : null,
        kategori_id: Number(row.kategori_id),
        jenis_kerusakan: String(row.jenis_kerusakan),
        bobot_keparahan: Number(row.bobot_keparahan),
        judul_laporan: String(row.judul_laporan),
        deskripsi: row.deskripsi ? String(row.deskripsi) : null,
        foto_url: String(row.foto_url),
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
        estimasi_luas_m2: Number(row.estimasi_luas_m2),
        tingkat_kerusakan: row.tingkat_kerusakan as TingkatKerusakan,
        skor_prioritas: Number(row.skor_prioritas),
        status_penanganan: row.status_penanganan as StatusPenanganan,
        tanggal_lapor: String(row.tanggal_lapor),
        logs: logsByLaporan.get(Number(row.laporan_id)) || [],
      }));
    }

    // In-memory spatial query mode
    const enriched = memoryStore.laporan.map((l) => {
      const pelapor = memoryStore.users.find((u) => u.user_id === l.user_id);
      const ruas = memoryStore.ruasJalan.find((r) => r.ruas_id === l.ruas_id);
      const kategori = memoryStore.kategori.find((k) => k.kategori_id === l.kategori_id);
      const logs = memoryStore.logs
        .filter((lg) => lg.laporan_id === l.laporan_id)
        .map((lg) => ({
          ...lg,
          petugas_nama:
            memoryStore.users.find((u) => u.user_id === lg.petugas_id)?.nama_lengkap ||
            'Admin Desa',
        }))
        .sort((a, b) => b.log_id - a.log_id);

      return {
        ...l,
        pelapor_nama: pelapor?.nama_lengkap || 'Warga',
        pelapor_no_hp: pelapor?.no_hp || null,
        kode_ruas: ruas?.kode_ruas || null,
        nama_jalan: ruas?.nama_jalan || null,
        dusun_lingkungan: ruas?.dusun_lingkungan || null,
        jenis_perkerasan: ruas?.jenis_perkerasan || null,
        jenis_kerusakan: kategori?.jenis_kerusakan || 'Lainnya',
        bobot_keparahan: kategori?.bobot_keparahan || 3,
        logs,
      };
    });

    return enriched
      .filter((item) => {
        if (filters?.tingkat && filters.tingkat !== 'semua' && item.tingkat_kerusakan !== filters.tingkat) {
          return false;
        }
        if (filters?.status && filters.status !== 'semua' && item.status_penanganan !== filters.status) {
          return false;
        }
        if (filters?.ruas_id && item.ruas_id !== filters.ruas_id) {
          return false;
        }
        if (filters?.user_id && item.user_id !== filters.user_id) {
          return false;
        }
        if (filters?.search && filters.search.trim()) {
          const q = filters.search.trim().toLowerCase();
          const haystack = `${item.judul_laporan} ${item.deskripsi || ''} ${item.nama_jalan || ''} ${item.kode_ruas || ''}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.skor_prioritas - a.skor_prioritas || b.laporan_id - a.laporan_id);
  },

  async findLaporanById(laporanId: number): Promise<LaporanKerusakanRecord | null> {
    const all = await this.listLaporan();
    return all.find((l) => l.laporan_id === laporanId) || null;
  },

  async createLaporan(input: {
    user_id: number;
    ruas_id: number | null;
    kategori_id: number;
    judul_laporan: string;
    deskripsi: string | null;
    foto_url: string;
    latitude: number;
    longitude: number;
    estimasi_luas_m2: number;
    tingkat_kerusakan: TingkatKerusakan;
    skor_prioritas: number;
  }): Promise<LaporanKerusakanRecord> {
    if (isMysqlMode() && pool) {
      // MySQL 8 SRID 4326 WKT uses (latitude longitude) order
      const wktPoint = `POINT(${input.latitude} ${input.longitude})`;
      const [result] = await pool.execute<ResultSetHeader>(
        `INSERT INTO laporan_kerusakan
         (user_id, ruas_id, kategori_id, judul_laporan, deskripsi, foto_url, lokasi_titik, estimasi_luas_m2, tingkat_kerusakan, skor_prioritas, status_penanganan)
         VALUES (?, ?, ?, ?, ?, ?, ST_GeomFromText(?, 4326), ?, ?, ?, 'menunggu_verifikasi')`,
        [
          input.user_id,
          input.ruas_id,
          input.kategori_id,
          input.judul_laporan,
          input.deskripsi,
          input.foto_url,
          wktPoint,
          input.estimasi_luas_m2,
          input.tingkat_kerusakan,
          input.skor_prioritas,
        ]
      );
      const created = await this.findLaporanById(result.insertId);
      if (!created) throw new Error('Gagal membaca laporan yang baru disimpan');
      return created;
    }

    const nextId =
      memoryStore.laporan.reduce((max, l) => Math.max(max, l.laporan_id), 0) + 1;
    const now = nowWibTimestamp();
    const record: LaporanKerusakanRecord = {
      laporan_id: nextId,
      user_id: input.user_id,
      ruas_id: input.ruas_id,
      kategori_id: input.kategori_id,
      judul_laporan: input.judul_laporan,
      deskripsi: input.deskripsi,
      foto_url: input.foto_url,
      latitude: input.latitude,
      longitude: input.longitude,
      estimasi_luas_m2: input.estimasi_luas_m2,
      tingkat_kerusakan: input.tingkat_kerusakan,
      skor_prioritas: input.skor_prioritas,
      status_penanganan: 'menunggu_verifikasi',
      tanggal_lapor: now,
    };
    memoryStore.laporan.push(record);
    saveStoreToDisk(memoryStore);
    const created = await this.findLaporanById(nextId);
    if (!created) throw new Error('Gagal membaca laporan baru');
    return created;
  },

  async updateLaporanByAdmin(input: {
    laporan_id: number;
    petugas_id: number;
    ruas_id: number | null;
    tingkat_kerusakan: TingkatKerusakan;
    skor_prioritas: number;
    status_penanganan: StatusPenanganan;
    catatan_tindakan: string | null;
    foto_progres_url: string | null;
  }): Promise<LaporanKerusakanRecord> {
    if (isMysqlMode() && pool) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [existingRows] = await conn.execute<RowDataPacket[]>(
          'SELECT status_penanganan FROM laporan_kerusakan WHERE laporan_id = ? FOR UPDATE',
          [input.laporan_id]
        );
        if (existingRows.length === 0) {
          throw new Error('NOT_FOUND');
        }
        const statusSebelumnya = String(existingRows[0].status_penanganan);

        await conn.execute(
          `UPDATE laporan_kerusakan
           SET ruas_id = ?, tingkat_kerusakan = ?, skor_prioritas = ?, status_penanganan = ?
           WHERE laporan_id = ?`,
          [
            input.ruas_id,
            input.tingkat_kerusakan,
            input.skor_prioritas,
            input.status_penanganan,
            input.laporan_id,
          ]
        );

        await conn.execute(
          `INSERT INTO log_penanganan
           (laporan_id, petugas_id, status_sebelumnya, status_baru, catatan_tindakan, foto_progres_url)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            input.laporan_id,
            input.petugas_id,
            statusSebelumnya,
            input.status_penanganan,
            input.catatan_tindakan,
            input.foto_progres_url,
          ]
        );

        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }

      const updated = await this.findLaporanById(input.laporan_id);
      if (!updated) throw new Error('NOT_FOUND');
      return updated;
    }

    const idx = memoryStore.laporan.findIndex((l) => l.laporan_id === input.laporan_id);
    if (idx === -1) throw new Error('NOT_FOUND');

    const prev = memoryStore.laporan[idx];
    const statusSebelumnya = prev.status_penanganan;
    memoryStore.laporan[idx] = {
      ...prev,
      ruas_id: input.ruas_id,
      tingkat_kerusakan: input.tingkat_kerusakan,
      skor_prioritas: input.skor_prioritas,
      status_penanganan: input.status_penanganan,
    };

    const nextLogId =
      memoryStore.logs.reduce((max, lg) => Math.max(max, lg.log_id), 0) + 1;
    const now = nowWibTimestamp();
    memoryStore.logs.push({
      log_id: nextLogId,
      laporan_id: input.laporan_id,
      petugas_id: input.petugas_id,
      status_sebelumnya: statusSebelumnya,
      status_baru: input.status_penanganan,
      catatan_tindakan: input.catatan_tindakan,
      foto_progres_url: input.foto_progres_url,
      waktu_update: now,
    });
    saveStoreToDisk(memoryStore);

    const updated = await this.findLaporanById(input.laporan_id);
    if (!updated) throw new Error('NOT_FOUND');
    return updated;
  },
};
