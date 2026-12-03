import type {
  JenisPerkerasan,
  KategoriKerusakan,
  LaporanKerusakan,
  PublicUser,
  RuasJalan,
  StatistikData,
  StatusPenanganan,
  TingkatKerusakan,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || `Permintaan gagal (${res.status})`);
  }
  return payload as T;
}

export const api = {
  async login(email: string, password: string): Promise<{ token: string; user: PublicUser }> {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async register(input: {
    nama_lengkap: string;
    email: string;
    password: string;
    no_hp?: string;
  }): Promise<{ token: string; user: PublicUser }> {
    return request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async getMe(token: string): Promise<{ user: PublicUser }> {
    return request('/api/auth/me', {}, token);
  },

  async getKategori(): Promise<KategoriKerusakan[]> {
    const res = await request<{ data: KategoriKerusakan[] }>('/api/kategori');
    return res.data;
  },

  async getRuasJalan(): Promise<RuasJalan[]> {
    const res = await request<{ data: RuasJalan[] }>('/api/ruas-jalan');
    return res.data;
  },

  async createRuasJalan(
    input: {
      kode_ruas: string;
      nama_jalan: string;
      dusun_lingkungan: string;
      jenis_perkerasan: JenisPerkerasan;
      panjang_meter: number | null;
      lebar_meter: number | null;
      coordinates: [number, number][];
    },
    token: string
  ): Promise<RuasJalan> {
    const res = await request<{ data: RuasJalan }>(
      '/api/ruas-jalan',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      token
    );
    return res.data;
  },

  async getNearestRuas(
    lat: number,
    lng: number
  ): Promise<{ ruas: RuasJalan | null; distanceMeters: number }> {
    const res = await request<{ data: { ruas: RuasJalan | null; distanceMeters: number } }>(
      `/api/ruas-jalan/terdekat?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
    );
    return res.data;
  },

  async getStatistik(): Promise<StatistikData> {
    const res = await request<{ data: StatistikData }>('/api/statistik');
    return res.data;
  },

  async getLaporan(filters?: {
    tingkat?: string;
    status?: string;
    ruas_id?: number;
    user_id?: number;
    search?: string;
  }): Promise<LaporanKerusakan[]> {
    const params = new URLSearchParams();
    if (filters?.tingkat && filters.tingkat !== 'semua') params.set('tingkat', filters.tingkat);
    if (filters?.status && filters.status !== 'semua') params.set('status', filters.status);
    if (filters?.ruas_id) params.set('ruas_id', String(filters.ruas_id));
    if (filters?.user_id) params.set('user_id', String(filters.user_id));
    if (filters?.search?.trim()) params.set('search', filters.search.trim());

    const qs = params.toString();
    const res = await request<{ data: LaporanKerusakan[] }>(
      `/api/laporan${qs ? `?${qs}` : ''}`
    );
    return res.data;
  },

  async getLaporanById(id: number): Promise<LaporanKerusakan> {
    const res = await request<{ data: LaporanKerusakan }>(`/api/laporan/${id}`);
    return res.data;
  },

  async createLaporan(
    input: {
      judul_laporan: string;
      deskripsi: string;
      kategori_id: number;
      ruas_id: number | null;
      latitude: number;
      longitude: number;
      estimasi_luas_m2: number;
      foto_url: string;
    },
    token: string
  ): Promise<LaporanKerusakan> {
    const res = await request<{ data: LaporanKerusakan }>(
      '/api/laporan',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      token
    );
    return res.data;
  },

  async verifyLaporan(
    laporanId: number,
    input: {
      ruas_id: number | null;
      tingkat_kerusakan: TingkatKerusakan;
      skor_prioritas: number;
      status_penanganan: StatusPenanganan;
      catatan_tindakan: string;
      foto_progres_url: string;
    },
    token: string
  ): Promise<LaporanKerusakan> {
    const res = await request<{ data: LaporanKerusakan }>(
      `/api/laporan/${laporanId}/verifikasi`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
      token
    );
    return res.data;
  },

  async uploadPhoto(file: File, token: string): Promise<string> {
    const formData = new FormData();
    formData.append('foto', file);
    const res = await request<{ url: string }>(
      '/api/upload',
      {
        method: 'POST',
        body: formData,
      },
      token
    );
    return `${API_BASE}${res.url}`;
  },
};
