import { Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from './api/client';
import { AdminPanel } from './components/AdminPanel';
import { AuthModal } from './components/AuthModal';
import { DamageVisual } from './components/DamageVisual';
import { LandingPage } from './components/LandingPage';
import { ReportDetailDrawer } from './components/ReportDetailDrawer';
import { ReportForm } from './components/ReportForm';
import { SpatialMap } from './components/SpatialMap';
import { TopBar, type ActiveView } from './components/TopBar';
import type {
  KategoriKerusakan,
  LaporanKerusakan,
  PublicUser,
  RuasJalan,
  StatistikData,
  TingkatKerusakan,
} from './types';
import { formatTanggalJam, PERKERASAN_META, STATUS_META, TINGKAT_META } from './types';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('peta');
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [ruasList, setRuasList] = useState<RuasJalan[]>([]);
  const [kategoriList, setKategoriList] = useState<KategoriKerusakan[]>([]);
  const [laporanList, setLaporanList] = useState<LaporanKerusakan[]>([]);
  const [statistik, setStatistik] = useState<StatistikData | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filterTingkat, setFilterTingkat] = useState<'semua' | TingkatKerusakan>('semua');
  const [filterStatus, setFilterStatus] = useState<string>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);

  const [selectedLaporan, setSelectedLaporan] = useState<LaporanKerusakan | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<LaporanKerusakan | null>(null);

  const fetchAllData = useCallback(async () => {
    setLoadError(null);
    try {
      const [ruas, kategori, laporan, stats] = await Promise.all([
        api.getRuasJalan(),
        api.getKategori(),
        api.getLaporan(),
        api.getStatistik(),
      ]);
      setRuasList(ruas);
      setKategoriList(kategori);
      setLaporanList(laporan);
      setStatistik(stats);

      setSelectedLaporan((prev) =>
        prev ? laporan.find((l) => l.laporan_id === prev.laporan_id) || null : null
      );
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat data jalan dari server SIGAjalan.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  function handleAuthSuccess(newToken: string, loggedUser: PublicUser) {
    setToken(newToken);
    setUser(loggedUser);
    if (loggedUser.peran === 'admin') {
      setOnlyMine(false);
      setActiveView('admin');
    } else {
      setOnlyMine(true);
    }
    fetchAllData();
  }

  function handleLogout() {
    setToken(null);
    setUser(null);
    setOnlyMine(false);
    if (activeView === 'admin' || activeView === 'laporan' || activeView === 'lapor') {
      setActiveView('peta');
    }
  }

  const filteredLaporan = laporanList.filter((item) => {
    if (filterTingkat !== 'semua' && item.tingkat_kerusakan !== filterTingkat) return false;
    if (filterStatus !== 'semua' && item.status_penanganan !== filterStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = `${item.judul_laporan} ${item.deskripsi || ''} ${item.nama_jalan || ''} ${item.kode_ruas || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const laporanViewItems =
    onlyMine && user
      ? filteredLaporan.filter((item) => item.user_id === user.user_id)
      : filteredLaporan;

  const myReports = user
    ? laporanList.filter((item) => item.user_id === user.user_id)
    : [];

  const urgentRouteReport =
    laporanList.find(
      (item) =>
        item.status_penanganan === 'dalam_perbaikan' ||
        (item.tingkat_kerusakan === 'berat' && item.status_penanganan !== 'selesai')
    ) || laporanList[0] || null;

  const latestUpdateEntry = (() => {
    let best: { laporan: LaporanKerusakan; log: NonNullable<LaporanKerusakan['logs']>[number] } | null = null;
    for (const item of laporanList) {
      for (const lg of item.logs || []) {
        if (!best || lg.waktu_update > best.log.waktu_update || lg.log_id > best.log.log_id) {
          best = { laporan: item, log: lg };
        }
      }
    }
    return best;
  })();

  return (
    <div className="min-h-screen bg-[#FFFDF7] text-[#1F2937] flex flex-col">
      <TopBar
        activeView={activeView}
        onChangeView={setActiveView}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      <main className="mx-auto w-full max-w-[1380px] flex-1 px-6 py-8 space-y-8">
        {loadError && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-300 bg-red-50 px-5 py-4">
            <p className="text-base font-medium text-red-900">{loadError}</p>
            <button
              type="button"
              onClick={fetchAllData}
              className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 cursor-pointer"
            >
              Muat Ulang Data
            </button>
          </div>
        )}

        {activeView === 'peta' && !user && (
          <LandingPage
            ruasList={ruasList}
            laporanList={laporanList}
            kategoriList={kategoriList}
            selectedLaporan={selectedLaporan}
            onSelectLaporan={(item) => setSelectedLaporan(item)}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {activeView === 'peta' && user && (
          <>
            {/* Editorial Overview & Primary Action */}
            <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between border-b border-[#E7DEC3] pb-7">
              <div className="max-w-3xl">
                <p className="text-sm font-semibold text-[#92400E]">
                  Sistem Informasi Geografis Partisipatif · Desa Balunijuk
                </p>
                <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1F2937] [text-wrap:balance]">
                  Pantau Kondisi & Percepat Perbaikan Jalan Desa Balunijuk
                </h1>
                <p className="mt-3 text-base sm:text-lg leading-relaxed text-[#4B5563]">
                  Warga dan mahasiswa dapat melaporkan titik jalan berlubang atau retak secara akurat melalui koordinat peta, untuk diverifikasi dan diprioritaskan penanganannya oleh pemerintah desa.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {user?.peran === 'admin' ? (
                  <button
                    type="button"
                    onClick={() => setActiveView('admin')}
                    className="rounded-lg bg-[#D97706] px-6 py-3 text-base font-semibold text-white hover:bg-[#B45309] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Buka Panel Admin
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveView('lapor')}
                    className="rounded-lg bg-[#D97706] px-6 py-3 text-base font-semibold text-white hover:bg-[#B45309] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Laporkan Kerusakan Jalan
                  </button>
                )}
              </div>
            </section>

            {user?.peran === 'admin' ? (
              /* Admin 4-Column Operational Summary Strip */
              <section
                aria-label="Ringkasan operasional admin"
                className="grid grid-cols-2 gap-4 lg:grid-cols-4"
              >
                <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/75 p-5">
                  <div className="text-sm font-medium text-[#4B5563]">Total Laporan Masuk</div>
                  <div className="mt-1.5 font-mono text-3xl font-bold text-[#1F2937] tabular-nums">
                    {loading ? '—' : statistik?.total_laporan ?? laporanList.length}
                  </div>
                  <div className="mt-1 text-xs text-[#4B5563]">
                    Rata-rata skor prioritas {statistik?.rata_skor_prioritas ?? 0}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/75 p-5">
                  <div className="text-sm font-medium text-[#4B5563]">Kerusakan Berat</div>
                  <div className="mt-1.5 font-mono text-3xl font-bold text-red-700 tabular-nums">
                    {loading ? '—' : statistik?.by_tingkat.berat ?? 0}
                  </div>
                  <div className="mt-1 text-xs text-[#4B5563]">
                    Sedang: {statistik?.by_tingkat.sedang ?? 0} · Ringan: {statistik?.by_tingkat.ringan ?? 0}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/75 p-5">
                  <div className="text-sm font-medium text-[#4B5563]">Dalam Penanganan</div>
                  <div className="mt-1.5 font-mono text-3xl font-bold text-[#92400E] tabular-nums">
                    {loading
                      ? '—'
                      : (statistik?.by_status.terverifikasi ?? 0) +
                        (statistik?.by_status.dalam_perbaikan ?? 0)}
                  </div>
                  <div className="mt-1 text-xs text-[#4B5563]">
                    Menunggu: {statistik?.by_status.menunggu_verifikasi ?? 0} · Selesai: {statistik?.by_status.selesai ?? 0}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/75 p-5">
                  <div className="text-sm font-medium text-[#4B5563]">Ruas Jalan Terdata</div>
                  <div className="mt-1.5 font-mono text-3xl font-bold text-[#1F2937] tabular-nums">
                    {loading ? '—' : statistik?.total_ruas ?? ruasList.length}
                  </div>
                  <div className="mt-1 text-xs text-[#4B5563] font-mono tabular-nums">
                    Total panjang {statistik?.total_panjang_meter ?? 0} m
                  </div>
                </div>
              </section>
            ) : (
              /* Citizen-Focused 3-Column Dashboard Strip */
              <section
                aria-label="Ringkasan partisipasi warga"
                className="grid gap-4 md:grid-cols-3"
              >
                {/* 1. Status Laporan Saya */}
                <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/75 p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-[#92400E]">
                      Laporan Saya
                    </div>
                    {user ? (
                      myReports.length > 0 ? (
                        <>
                          <div className="mt-1.5 font-display text-2xl font-bold text-[#1F2937]">
                            <span className="font-mono tabular-nums">{myReports.length}</span> Laporan Terkirim
                          </div>
                          <p className="mt-1.5 text-sm text-[#4B5563] line-clamp-2">
                            Terbaru: <span className="font-semibold text-[#1F2937]">{myReports[0].judul_laporan}</span> —{' '}
                            <span className={`font-semibold ${STATUS_META[myReports[0].status_penanganan].textClass}`}>
                              {STATUS_META[myReports[0].status_penanganan].label}
                            </span>
                          </p>
                        </>
                      ) : (
                        <>
                          <div className="mt-1.5 font-display text-xl font-bold text-[#1F2937]">
                            Belum Ada Laporan Pribadi
                          </div>
                          <p className="mt-1.5 text-sm text-[#4B5563]">
                            Bantu laporkan titik jalan berlubang atau rusak di sekitar rute harian Anda.
                          </p>
                        </>
                      )
                    ) : (
                      <>
                        <div className="mt-1.5 font-display text-xl font-bold text-[#1F2937]">
                          Pantau Pengaduan Anda
                        </div>
                        <p className="mt-1.5 text-sm text-[#4B5563]">
                          Masuk sebagai warga atau mahasiswa untuk mengirim laporan dan memantau status perbaikannya.
                        </p>
                      </>
                    )}
                  </div>

                  <div>
                    {user ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (myReports.length > 0) {
                            setOnlyMine(true);
                            setActiveView('laporan');
                          } else {
                            setActiveView('lapor');
                          }
                        }}
                        className="text-sm font-semibold text-[#92400E] hover:text-[#1F2937] underline underline-offset-4 cursor-pointer"
                      >
                        {myReports.length > 0 ? 'Buka Riwayat Laporan Saya' : 'Buat Laporan Pertama'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAuthModalOpen(true)}
                        className="text-sm font-semibold text-[#92400E] hover:text-[#1F2937] underline underline-offset-4 cursor-pointer"
                      >
                        Masuk atau Daftar Akun Warga
                      </button>
                    )}
                  </div>
                </div>

                {/* 2. Peringatan Rute & Titik Rawan */}
                <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/75 p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-[#92400E]">
                      Titik Rawan di Rute Desa
                    </div>
                    {loading ? (
                      <div className="mt-2 h-14 rounded-lg bg-[#F7EED3] animate-pulse" />
                    ) : urgentRouteReport ? (
                      <>
                        <div className="mt-1.5 font-display text-xl font-bold text-[#1F2937]">
                          {urgentRouteReport.nama_jalan || urgentRouteReport.judul_laporan}
                        </div>
                        <p className="mt-1.5 text-sm text-[#4B5563] line-clamp-2">
                          <span className={`font-bold ${TINGKAT_META[urgentRouteReport.tingkat_kerusakan].textClass}`}>
                            Kerusakan {TINGKAT_META[urgentRouteReport.tingkat_kerusakan].label}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{urgentRouteReport.jenis_kerusakan}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{STATUS_META[urgentRouteReport.status_penanganan].label}</span>
                        </p>
                      </>
                    ) : (
                      <p className="mt-1.5 text-sm text-[#4B5563]">
                        Belum ada titik rawan yang dilaporkan saat ini.
                      </p>
                    )}
                  </div>

                  {urgentRouteReport && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setSelectedLaporan(urgentRouteReport)}
                        className="text-sm font-semibold text-[#92400E] hover:text-[#1F2937] underline underline-offset-4 cursor-pointer"
                      >
                        Tunjukkan Lokasi di Peta
                      </button>
                    </div>
                  )}
                </div>

                {/* 3. Kabar Penanganan Terbaru */}
                <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/75 p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-[#92400E]">
                      Kabar Perbaikan Terbaru
                    </div>
                    {loading ? (
                      <div className="mt-2 h-14 rounded-lg bg-[#F7EED3] animate-pulse" />
                    ) : latestUpdateEntry ? (
                      <>
                        <div className="mt-1.5 font-display text-xl font-bold text-[#1F2937] truncate">
                          {latestUpdateEntry.laporan.nama_jalan || latestUpdateEntry.laporan.judul_laporan}
                        </div>
                        <p className="mt-1.5 text-sm text-[#4B5563] line-clamp-2">
                          {latestUpdateEntry.log.catatan_tindakan ||
                            `Status diperbarui menjadi ${
                              STATUS_META[latestUpdateEntry.log.status_baru as keyof typeof STATUS_META]?.label ||
                              latestUpdateEntry.log.status_baru
                            }.`}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1.5 text-sm text-[#4B5563]">
                        Belum ada pembaruan tindak lanjut dari pemerintah desa.
                      </p>
                    )}
                  </div>

                  {latestUpdateEntry && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setSelectedLaporan(latestUpdateEntry.laporan)}
                        className="text-sm font-semibold text-[#92400E] hover:text-[#1F2937] underline underline-offset-4 cursor-pointer"
                      >
                        Lihat Progres Penanganan
                      </button>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Filter Toolbar */}
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/50 p-4">
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#E7DEC3] bg-[#FFFDF7] p-1">
                {(
                  [
                    ['semua', 'Semua Tingkat'],
                    ['berat', 'Berat'],
                    ['sedang', 'Sedang'],
                    ['ringan', 'Ringan'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setFilterTingkat(val)}
                    className={`rounded-md px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      filterTingkat === val
                        ? 'bg-[#D97706] text-white'
                        : 'text-[#4B5563] hover:text-[#1F2937]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 flex-1 justify-end">
                <select
                  aria-label="Filter status penanganan"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="rounded-lg border border-[#D8CCB0] bg-white px-3.5 py-2 text-sm font-medium text-[#1F2937] focus:border-[#D97706] focus:outline-none"
                >
                  <option value="semua">Semua Status</option>
                  <option value="menunggu_verifikasi">Menunggu Verifikasi</option>
                  <option value="terverifikasi">Terverifikasi</option>
                  <option value="dalam_perbaikan">Dalam Perbaikan</option>
                  <option value="selesai">Selesai Diperbaiki</option>
                </select>

                <div className="relative min-w-[220px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama jalan atau laporan..."
                    className="w-full rounded-lg border border-[#D8CCB0] bg-white pl-9 pr-3.5 py-2 text-sm text-[#1F2937] focus:border-[#D97706] focus:outline-none"
                  />
                </div>
              </div>
            </section>

            {/* Primary 2-Column Spatial Map + Priority Queue List */}
            <section className="grid gap-6 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-8 flex flex-col space-y-3">
                <SpatialMap
                  ruasList={ruasList}
                  laporanList={filteredLaporan}
                  selectedLaporanId={selectedLaporan?.laporan_id ?? null}
                  onSelectLaporan={(item) => setSelectedLaporan(item)}
                  heightClass="h-[520px]"
                />

                {/* Map Legend (Explicit Text Labels, No Color-Only State) */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/60 px-4 py-3 text-xs text-[#374151]">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="font-semibold text-[#1F2937]">Titik Laporan:</span>
                    {(['ringan', 'sedang', 'berat'] as const).map((level) => (
                      <span key={level} className="inline-flex items-center gap-1.5 font-medium">
                        <span
                          className="inline-block h-3 w-3 rounded-full border border-[#1F2937]/20"
                          style={{ backgroundColor: TINGKAT_META[level].markerHex }}
                        />
                        {TINGKAT_META[level].label}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="font-semibold text-[#1F2937]">Ruas Jalan:</span>
                    {(['aspal', 'paving', 'tanah_kerikil'] as const).map((p) => (
                      <span key={p} className="inline-flex items-center gap-1.5 font-medium">
                        <span
                          className="inline-block w-5 border-t-2"
                          style={{
                            borderColor: PERKERASAN_META[p].colorHex,
                            borderTopStyle: PERKERASAN_META[p].dashArray ? 'dashed' : 'solid',
                          }}
                        />
                        {PERKERASAN_META[p].label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 rounded-xl border border-[#E7DEC3] bg-[#FFFDF7] flex flex-col h-[580px]">
                <div className="border-b border-[#EFE7CE] bg-[#FEF9E7]/70 px-5 py-4 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#1F2937]">
                      Prioritas Penanganan
                    </h2>
                    <p className="text-xs text-[#4B5563]">
                      Diurutkan berdasarkan skor tertinggi ({filteredLaporan.length} titik)
                    </p>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-[#EFE7CE]">
                  {loading ? (
                    <div className="p-5 space-y-4">
                      {[1, 2, 3, 4].map((n) => (
                        <div
                          key={n}
                          className="h-20 rounded-lg bg-[#FEF9E7] animate-pulse"
                        />
                      ))}
                    </div>
                  ) : filteredLaporan.length === 0 ? (
                    <div className="p-8 text-center space-y-3">
                      <p className="text-base font-semibold text-[#1F2937]">
                        Tidak ada laporan sesuai filter
                      </p>
                      <p className="text-sm text-[#4B5563]">
                        Atur ulang filter pencarian atau laporkan titik kerusakan baru di Desa Balunijuk.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setFilterTingkat('semua');
                          setFilterStatus('semua');
                          setSearchQuery('');
                        }}
                        className="rounded-lg border border-[#D97706] bg-[#FEF9E7] px-4 py-2 text-sm font-semibold text-[#1F2937] cursor-pointer"
                      >
                        Reset Filter
                      </button>
                    </div>
                  ) : (
                    filteredLaporan.map((item) => {
                      const tMeta = TINGKAT_META[item.tingkat_kerusakan];
                      const sMeta = STATUS_META[item.status_penanganan];
                      const isSelected = selectedLaporan?.laporan_id === item.laporan_id;
                      return (
                        <button
                          key={item.laporan_id}
                          type="button"
                          onClick={() => setSelectedLaporan(item)}
                          className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                            isSelected ? 'bg-[#FEF9E7]' : 'hover:bg-[#FEF9E7]/55'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <span className="font-semibold text-base text-[#1F2937] leading-snug">
                              {item.judul_laporan}
                            </span>
                            <span className="font-mono text-base font-bold text-[#1F2937] tabular-nums shrink-0">
                              {item.skor_prioritas}
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-[#4B5563]">
                            <span>{item.kode_ruas || 'Ruas'}</span>
                            <span aria-hidden="true">·</span>
                            <span className={`font-bold ${tMeta.textClass}`}>
                              {tMeta.label}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={`font-semibold ${sMeta.textClass}`}>
                              {sMeta.label}
                            </span>
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-[#6B7280] tabular-nums">
                            {formatTanggalJam(item.tanggal_lapor)}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </section>

            {/* Selected Report Full Detail Drawer */}
            {selectedLaporan && (
              <ReportDetailDrawer
                laporan={selectedLaporan}
                user={user}
                onClose={() => setSelectedLaporan(null)}
                onOpenVerify={(item) => {
                  setVerifyTarget(item);
                  setActiveView('admin');
                }}
              />
            )}
          </>
        )}

        {activeView === 'laporan' && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E7DEC3] pb-5">
              <div>
                <h1 className="font-display text-3xl font-bold text-[#1F2937]">
                  {user?.peran === 'admin'
                    ? 'Daftar Laporan Infrastruktur Jalan'
                    : onlyMine
                      ? 'Laporan Saya'
                      : 'Semua Laporan Jalan Desa'}
                </h1>
                <p className="mt-1.5 text-base text-[#4B5563]">
                  {user?.peran === 'admin'
                    ? 'Pantau status verifikasi, skor prioritas, dan progres perbaikan di seluruh ruas jalan Desa Balunijuk.'
                    : onlyMine
                      ? 'Pantau status verifikasi, tingkat kerusakan, dan progres perbaikan dari laporan yang telah Anda kirimkan.'
                      : 'Menampilkan seluruh laporan kondisi jalan yang masuk di wilayah Desa Balunijuk.'}
                </p>
              </div>
              {user && user.peran !== 'admin' && (
                <button
                  type="button"
                  onClick={() => setOnlyMine((v) => !v)}
                  className={`rounded-lg border px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                    onlyMine
                      ? 'border-[#D8CCB0] bg-[#FEF9E7] text-[#1F2937] hover:bg-[#F7EED3]'
                      : 'border-[#D97706] bg-[#D97706] text-white'
                  }`}
                >
                  {onlyMine ? 'Lihat Semua Laporan Desa' : 'Kembali ke Laporan Saya'}
                </button>
              )}
            </div>

            {selectedLaporan && (
              <ReportDetailDrawer
                laporan={selectedLaporan}
                user={user}
                onClose={() => setSelectedLaporan(null)}
                onOpenVerify={(item) => {
                  setVerifyTarget(item);
                  setActiveView('admin');
                }}
              />
            )}

            {laporanViewItems.length === 0 ? (
              <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/65 p-10 text-center space-y-3">
                <h2 className="font-display text-xl font-bold text-[#1F2937]">
                  {onlyMine ? 'Anda Belum Memiliki Laporan' : 'Belum Ada Laporan Tersedia'}
                </h2>
                <p className="text-base text-[#4B5563] max-w-md mx-auto">
                  {onlyMine
                    ? 'Laporkan titik jalan berlubang atau rusak di sekitar Desa Balunijuk agar dapat segera diverifikasi petugas desa.'
                    : 'Tidak ada laporan yang cocok dengan filter pencarian saat ini.'}
                </p>
                {user?.peran !== 'admin' && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveView('lapor')}
                      className="rounded-lg bg-[#D97706] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B45309] cursor-pointer"
                    >
                      Buat Laporan Baru
                    </button>
                  </div>
                )}
              </div>
            ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {laporanViewItems.map((item) => {
                const tMeta = TINGKAT_META[item.tingkat_kerusakan];
                const sMeta = STATUS_META[item.status_penanganan];
                return (
                  <article
                    key={item.laporan_id}
                    className="rounded-xl border border-[#E7DEC3] bg-[#FFFDF7] p-5 flex flex-col justify-between space-y-4 hover:border-[#D97706] transition-colors"
                  >
                    <div className="space-y-3.5">
                      <DamageVisual
                        fotoUrl={item.foto_url}
                        judul={item.judul_laporan}
                        jenisKerusakan={item.jenis_kerusakan}
                        tingkat={item.tingkat_kerusakan}
                        kodeRuas={item.kode_ruas}
                        estimasiLuasM2={item.estimasi_luas_m2}
                        className="h-40 w-full"
                      />

                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#4B5563]">
                          <span className="font-mono font-semibold text-[#92400E]">
                            {item.kode_ruas || `#${item.laporan_id}`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{item.nama_jalan || 'Desa Balunijuk'}</span>
                        </div>
                        <h2 className="mt-1 font-display text-xl font-bold text-[#1F2937]">
                          {item.judul_laporan}
                        </h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#4B5563] line-clamp-2">
                          {item.deskripsi || 'Tidak ada keterangan tambahan.'}
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-[#EFE7CE] pt-3.5 flex items-center justify-between gap-3">
                      <div className="text-xs space-y-0.5">
                        <div>
                          <span className={`font-bold ${tMeta.textClass}`}>
                            {tMeta.label}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono font-semibold text-[#1F2937] tabular-nums">
                            Skor {item.skor_prioritas}
                          </span>
                        </div>
                        <div className={`font-semibold ${sMeta.textClass}`}>
                          {sMeta.label}
                        </div>
                        <div className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                          {formatTanggalJam(item.tanggal_lapor)}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLaporan(item);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="rounded-lg border border-[#D8CCB0] bg-[#FEF9E7] px-3.5 py-2 text-xs font-semibold text-[#1F2937] hover:bg-[#F7EED3] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Lihat Detail
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            )}
          </section>
        )}

        {activeView === 'lapor' && user?.peran !== 'admin' && (
          <ReportForm
            user={user}
            token={token}
            ruasList={ruasList}
            kategoriList={kategoriList}
            laporanList={laporanList}
            onOpenAuth={() => setAuthModalOpen(true)}
            onCreated={async (created) => {
              await fetchAllData();
              setSelectedLaporan(created);
            }}
            onViewMyReports={(target) => {
              setOnlyMine(true);
              if (target) {
                setSelectedLaporan(target);
              }
              setActiveView('laporan');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeView === 'admin' && user?.peran === 'admin' && token && (
          <AdminPanel
            token={token}
            laporanList={laporanList}
            ruasList={ruasList}
            kategoriList={kategoriList}
            statistik={statistik}
            onRefresh={fetchAllData}
            externalVerifyTarget={verifyTarget}
            onClearExternalTarget={() => setVerifyTarget(null)}
          />
        )}
      </main>

      <footer className="border-t border-[#E7DEC3] bg-[#FEF9E7]/50 py-6 mt-12">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-4 px-6 text-sm text-[#4B5563]">
          <span className="font-semibold text-[#1F2937]">
            SIGAjalan — Sistem Pemantauan Infrastruktur Jalan Desa Balunijuk
          </span>
          <span>Pelaporan Partisipatif Warga & Pemerintah Desa Balunijuk</span>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}
