export type UserRole = 'admin' | 'warga';
export type JenisPerkerasan = 'aspal' | 'beton' | 'paving' | 'tanah_kerikil';
export type TingkatKerusakan = 'ringan' | 'sedang' | 'berat';
export type StatusPenanganan =
  | 'menunggu_verifikasi'
  | 'terverifikasi'
  | 'dalam_perbaikan'
  | 'selesai'
  | 'ditolak';

export interface PublicUser {
  user_id: number;
  nama_lengkap: string;
  email: string;
  no_hp: string | null;
  peran: UserRole;
  created_at: string;
}

export interface RuasJalan {
  ruas_id: number;
  kode_ruas: string;
  nama_jalan: string;
  dusun_lingkungan: string | null;
  jenis_perkerasan: JenisPerkerasan;
  panjang_meter: number | null;
  lebar_meter: number | null;
  coordinates: [number, number][];
  laporan_aktif?: number;
}

export interface KategoriKerusakan {
  kategori_id: number;
  jenis_kerusakan: string;
  bobot_keparahan: number;
  deskripsi_parameter: string | null;
}

export interface LogPenanganan {
  log_id: number;
  laporan_id: number;
  petugas_id: number;
  petugas_nama?: string;
  status_sebelumnya: string | null;
  status_baru: string;
  catatan_tindakan: string | null;
  foto_progres_url: string | null;
  waktu_update: string;
}

export interface LaporanKerusakan {
  laporan_id: number;
  user_id: number;
  pelapor_nama?: string;
  pelapor_no_hp?: string | null;
  ruas_id: number | null;
  kode_ruas?: string | null;
  nama_jalan?: string | null;
  dusun_lingkungan?: string | null;
  jenis_perkerasan?: JenisPerkerasan | null;
  kategori_id: number;
  jenis_kerusakan?: string;
  bobot_keparahan?: number;
  judul_laporan: string;
  deskripsi: string | null;
  foto_url: string;
  latitude: number;
  longitude: number;
  estimasi_luas_m2: number;
  tingkat_kerusakan: TingkatKerusakan;
  skor_prioritas: number;
  status_penanganan: StatusPenanganan;
  tanggal_lapor: string;
  logs?: LogPenanganan[];
}

export interface StatistikData {
  total_laporan: number;
  total_ruas: number;
  total_panjang_meter: number;
  rata_skor_prioritas: number;
  by_tingkat: Record<TingkatKerusakan, number>;
  by_status: Record<StatusPenanganan, number>;
}

export const TINGKAT_META: Record<
  TingkatKerusakan,
  { label: string; textClass: string; markerHex: string; ruleClass: string }
> = {
  ringan: {
    label: 'Ringan',
    textClass: 'text-emerald-800',
    markerHex: '#15803D',
    ruleClass: 'bg-emerald-700',
  },
  sedang: {
    label: 'Sedang',
    textClass: 'text-amber-800',
    markerHex: '#D97706',
    ruleClass: 'bg-amber-600',
  },
  berat: {
    label: 'Berat',
    textClass: 'text-red-800',
    markerHex: '#DC2626',
    ruleClass: 'bg-red-600',
  },
};

export const STATUS_META: Record<
  StatusPenanganan,
  { label: string; textClass: string }
> = {
  menunggu_verifikasi: { label: 'Menunggu Verifikasi', textClass: 'text-amber-900' },
  terverifikasi: { label: 'Terverifikasi', textClass: 'text-sky-900' },
  dalam_perbaikan: { label: 'Dalam Perbaikan', textClass: 'text-orange-900' },
  selesai: { label: 'Selesai Diperbaiki', textClass: 'text-emerald-900' },
  ditolak: { label: 'Ditolak', textClass: 'text-stone-600' },
};

export const PERKERASAN_META: Record<
  JenisPerkerasan,
  { label: string; colorHex: string; dashArray?: string }
> = {
  aspal: { label: 'Aspal', colorHex: '#1F2937' },
  beton: { label: 'Beton', colorHex: '#4B5563' },
  paving: { label: 'Paving Blok', colorHex: '#B45309' },
  tanah_kerikil: { label: 'Tanah / Kerikil', colorHex: '#92400E', dashArray: '8 6' },
};

const BULAN_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatTanggalJam(raw: string | null | undefined): string {
  if (!raw) return '-';
  const match = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (match) {
    const [, tahun, bulan, hari, jam, menit] = match;
    const namaBulan = BULAN_ID[Number(bulan) - 1] || bulan;
    return `${hari} ${namaBulan} ${tahun}, ${jam}:${menit} WIB`;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  const hari = String(parsed.getDate()).padStart(2, '0');
  const namaBulan = BULAN_ID[parsed.getMonth()];
  const tahun = parsed.getFullYear();
  const jam = String(parsed.getHours()).padStart(2, '0');
  const menit = String(parsed.getMinutes()).padStart(2, '0');
  return `${hari} ${namaBulan} ${tahun}, ${jam}:${menit} WIB`;
}

