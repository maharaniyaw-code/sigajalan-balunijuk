export type UserRole = 'admin' | 'warga';

export type JenisPerkerasan = 'aspal' | 'beton' | 'paving' | 'tanah_kerikil';

export type TingkatKerusakan = 'ringan' | 'sedang' | 'berat';

export type StatusPenanganan =
  | 'menunggu_verifikasi'
  | 'terverifikasi'
  | 'dalam_perbaikan'
  | 'selesai'
  | 'ditolak';

export interface UserRecord {
  user_id: number;
  nama_lengkap: string;
  email: string;
  password_hash: string;
  no_hp: string | null;
  peran: UserRole;
  created_at: string;
}

export interface PublicUser {
  user_id: number;
  nama_lengkap: string;
  email: string;
  no_hp: string | null;
  peran: UserRole;
  created_at: string;
}

export interface RuasJalanRecord {
  ruas_id: number;
  kode_ruas: string;
  nama_jalan: string;
  dusun_lingkungan: string | null;
  jenis_perkerasan: JenisPerkerasan;
  panjang_meter: number | null;
  lebar_meter: number | null;
  coordinates: [number, number][]; // [latitude, longitude][]
  laporan_aktif?: number;
}

export interface KategoriKerusakanRecord {
  kategori_id: number;
  jenis_kerusakan: string;
  bobot_keparahan: number;
  deskripsi_parameter: string | null;
}

export interface LogPenangananRecord {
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

export interface LaporanKerusakanRecord {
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
  logs?: LogPenangananRecord[];
}
