import { Plus, RefreshCw, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type {
  JenisPerkerasan,
  KategoriKerusakan,
  LaporanKerusakan,
  RuasJalan,
  StatistikData,
  StatusPenanganan,
  TingkatKerusakan,
} from '../types';
import { formatTanggalJam, PERKERASAN_META, STATUS_META, TINGKAT_META } from '../types';
import { SpatialMap } from './SpatialMap';

interface AdminPanelProps {
  token: string;
  laporanList: LaporanKerusakan[];
  ruasList: RuasJalan[];
  kategoriList: KategoriKerusakan[];
  statistik: StatistikData | null;
  onRefresh: () => Promise<void>;
  externalVerifyTarget?: LaporanKerusakan | null;
  onClearExternalTarget?: () => void;
}

export function AdminPanel({
  token,
  laporanList,
  ruasList,
  kategoriList,
  statistik,
  onRefresh,
  externalVerifyTarget,
  onClearExternalTarget,
}: AdminPanelProps) {
  const [subTab, setSubTab] = useState<'antrean' | 'log' | 'ruas' | 'skema'>('antrean');
  const [filterStatus, setFilterStatus] = useState<string>('semua');
  const [sortMode, setSortMode] = useState<'terbaru' | 'prioritas'>('terbaru');
  const [refreshing, setRefreshing] = useState(false);
  const [editingLaporan, setEditingLaporan] = useState<LaporanKerusakan | null>(null);

  const activeVerifyTarget = externalVerifyTarget || editingLaporan;

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!activeVerifyTarget) {
        onRefresh().catch(() => {});
      }
    }, 12000);
    return () => window.clearInterval(timer);
  }, [activeVerifyTarget, onRefresh]);

  async function handleManualRefresh() {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  // Verification modal state
  const [vRuasId, setVRuasId] = useState<string>('');
  const [vTingkat, setVTingkat] = useState<TingkatKerusakan>('sedang');
  const [vSkor, setVSkor] = useState<number>(50);
  const [vStatus, setVStatus] = useState<StatusPenanganan>('terverifikasi');
  const [vCatatan, setVCatatan] = useState('');
  const [vFotoProgres, setVFotoProgres] = useState('');
  const [vSaving, setVSaving] = useState(false);
  const [vUploading, setVUploading] = useState(false);
  const [vError, setVError] = useState<string | null>(null);

  // Add Road Segment state
  const [showAddRoad, setShowAddRoad] = useState(false);
  const [rKode, setRKode] = useState('');
  const [rNama, setRNama] = useState('');
  const [rDusun, setRDusun] = useState('Desa Balunijuk');
  const [rPerkerasan, setRPerkerasan] = useState<JenisPerkerasan>('aspal');
  const [rPanjang, setRPanjang] = useState('100');
  const [rLebar, setRLebar] = useState('4.0');
  const [rPoints, setRPoints] = useState<[number, number][]>([]);
  const [rSaving, setRSaving] = useState(false);
  const [rError, setRError] = useState<string | null>(null);

  function openVerifyModal(item: LaporanKerusakan) {
    setEditingLaporan(item);
    setVRuasId(item.ruas_id ? String(item.ruas_id) : '');
    setVTingkat(item.tingkat_kerusakan);
    setVSkor(item.skor_prioritas);
    setVStatus(item.status_penanganan);
    setVCatatan('');
    setVFotoProgres('');
    setVError(null);
  }

  function closeVerifyModal() {
    setEditingLaporan(null);
    if (onClearExternalTarget) onClearExternalTarget();
  }

  // Sync modal state if opened from detail drawer
  if (externalVerifyTarget && editingLaporan?.laporan_id !== externalVerifyTarget.laporan_id) {
    setEditingLaporan(externalVerifyTarget);
    setVRuasId(externalVerifyTarget.ruas_id ? String(externalVerifyTarget.ruas_id) : '');
    setVTingkat(externalVerifyTarget.tingkat_kerusakan);
    setVSkor(externalVerifyTarget.skor_prioritas);
    setVStatus(externalVerifyTarget.status_penanganan);
    setVCatatan('');
    setVFotoProgres('');
    setVError(null);
  }

  function handleAutoComputeScore() {
    if (!activeVerifyTarget) return;
    const bobot = activeVerifyTarget.bobot_keparahan || 5;
    const luas = activeVerifyTarget.estimasi_luas_m2 || 1;
    const ruas = ruasList.find((r) => String(r.ruas_id) === vRuasId);
    const surfaceScore =
      ruas?.jenis_perkerasan === 'tanah_kerikil'
        ? 10
        : ruas?.jenis_perkerasan === 'aspal'
          ? 8
          : ruas?.jenis_perkerasan === 'beton'
            ? 6
            : 5;
    const computed = Math.max(
      10,
      Math.min(100, bobot * 7 + Math.min(22, Math.round(luas * 7)) + surfaceScore)
    );
    setVSkor(computed);
    setVTingkat(computed >= 75 ? 'berat' : computed >= 45 ? 'sedang' : 'ringan');
  }

  async function handleUploadProgres(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setVUploading(true);
    setVError(null);
    try {
      const url = await api.uploadPhoto(file, token);
      setVFotoProgres(url);
    } catch (err) {
      setVError(err instanceof Error ? err.message : 'Gagal mengunggah foto progres.');
    } finally {
      setVUploading(false);
    }
  }

  async function handleSubmitVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!activeVerifyTarget) return;
    setVSaving(true);
    setVError(null);
    try {
      await api.verifyLaporan(
        activeVerifyTarget.laporan_id,
        {
          ruas_id: vRuasId ? Number(vRuasId) : null,
          tingkat_kerusakan: vTingkat,
          skor_prioritas: Number(vSkor),
          status_penanganan: vStatus,
          catatan_tindakan: vCatatan,
          foto_progres_url: vFotoProgres,
        },
        token
      );
      await onRefresh();
      closeVerifyModal();
    } catch (err) {
      setVError(err instanceof Error ? err.message : 'Gagal menyimpan verifikasi laporan.');
    } finally {
      setVSaving(false);
    }
  }

  async function handleCreateRoad(e: React.FormEvent) {
    e.preventDefault();
    if (rPoints.length < 2) {
      setRError('Klik minimal 2 titik koordinat pada peta untuk membentuk geometri LINESTRING.');
      return;
    }
    setRSaving(true);
    setRError(null);
    try {
      await api.createRuasJalan(
        {
          kode_ruas: rKode,
          nama_jalan: rNama,
          dusun_lingkungan: rDusun,
          jenis_perkerasan: rPerkerasan,
          panjang_meter: rPanjang ? Number(rPanjang) : null,
          lebar_meter: rLebar ? Number(rLebar) : null,
          coordinates: rPoints,
        },
        token
      );
      setRKode('');
      setRNama('');
      setRPoints([]);
      setShowAddRoad(false);
      await onRefresh();
    } catch (err) {
      setRError(err instanceof Error ? err.message : 'Gagal menambahkan ruas jalan.');
    } finally {
      setRSaving(false);
    }
  }

  const newestReports = [...laporanList].sort(
    (a, b) =>
      b.tanggal_lapor.localeCompare(a.tanggal_lapor) || b.laporan_id - a.laporan_id
  );
  const latestIncoming = newestReports.slice(0, 3);
  const pendingCount = laporanList.filter(
    (l) => l.status_penanganan === 'menunggu_verifikasi'
  ).length;

  const filteredQueue = laporanList
    .filter((l) => filterStatus === 'semua' || l.status_penanganan === filterStatus)
    .sort((a, b) =>
      sortMode === 'terbaru'
        ? b.tanggal_lapor.localeCompare(a.tanggal_lapor) || b.laporan_id - a.laporan_id
        : b.skor_prioritas - a.skor_prioritas || b.laporan_id - a.laporan_id
    );

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E7DEC3] pb-5">
        <div>
          <h2 className="font-display text-3xl font-bold text-[#1F2937]">
            Panel Kendali Admin Desa Balunijuk
          </h2>
          <p className="mt-1.5 text-base text-[#4B5563]">
            Verifikasi laporan masuk, tetapkan klasifikasi tingkat kerusakan, skor prioritas, dan log penanganan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E7DEC3] bg-[#FEF9E7] p-1">
          <button
            type="button"
            onClick={() => setSubTab('antrean')}
            className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'antrean'
                ? 'bg-[#FFFDF7] text-[#1F2937] shadow-xs'
                : 'text-[#4B5563] hover:text-[#1F2937]'
            }`}
          >
            Antrean Verifikasi ({laporanList.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('log')}
            className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'log'
                ? 'bg-[#FFFDF7] text-[#1F2937] shadow-xs'
                : 'text-[#4B5563] hover:text-[#1F2937]'
            }`}
          >
            Log Penanganan
          </button>
          <button
            type="button"
            onClick={() => setSubTab('ruas')}
            className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'ruas'
                ? 'bg-[#FFFDF7] text-[#1F2937] shadow-xs'
                : 'text-[#4B5563] hover:text-[#1F2937]'
            }`}
          >
            Ruas Jalan ({ruasList.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('skema')}
            className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'skema'
                ? 'bg-[#FFFDF7] text-[#1F2937] shadow-xs'
                : 'text-[#4B5563] hover:text-[#1F2937]'
            }`}
          >
            Skema Klasifikasi
          </button>
        </div>
      </div>

      {/* Ringkasan Operasional Admin */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/70 p-4">
          <div className="text-sm font-medium text-[#4B5563]">Total Laporan Masuk</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#1F2937] tabular-nums">
            {statistik?.total_laporan ?? laporanList.length}
          </div>
          <div className="mt-0.5 text-xs text-[#4B5563]">
            Rata-rata skor {statistik?.rata_skor_prioritas ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/70 p-4">
          <div className="text-sm font-medium text-[#4B5563]">Kerusakan Berat</div>
          <div className="mt-1 font-mono text-2xl font-bold text-red-700 tabular-nums">
            {statistik?.by_tingkat.berat ?? 0}
          </div>
          <div className="mt-0.5 text-xs text-[#4B5563]">
            Sedang: {statistik?.by_tingkat.sedang ?? 0} · Ringan: {statistik?.by_tingkat.ringan ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/70 p-4">
          <div className="text-sm font-medium text-[#4B5563]">Dalam Penanganan</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#92400E] tabular-nums">
            {(statistik?.by_status.terverifikasi ?? 0) +
              (statistik?.by_status.dalam_perbaikan ?? 0)}
          </div>
          <div className="mt-0.5 text-xs text-[#4B5563]">
            Menunggu: {statistik?.by_status.menunggu_verifikasi ?? 0} · Selesai: {statistik?.by_status.selesai ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/70 p-4">
          <div className="text-sm font-medium text-[#4B5563]">Ruas Jalan Terdata</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#1F2937] tabular-nums">
            {statistik?.total_ruas ?? ruasList.length}
          </div>
          <div className="mt-0.5 text-xs text-[#4B5563] font-mono tabular-nums">
            Panjang {statistik?.total_panjang_meter ?? 0} m
          </div>
        </div>
      </div>

      {/* Laporan Terbaru dari Warga */}
      <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE7CE] pb-3.5">
          <div>
            <h3 className="font-display text-xl font-bold text-[#1F2937]">
              Laporan Terbaru Masuk
            </h3>
            <p className="text-xs text-[#4B5563]">
              Menampilkan laporan paling baru dikirim oleh warga ({pendingCount} menunggu verifikasi)
            </p>
          </div>
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8CCB0] bg-[#FFFDF7] px-3.5 py-2 text-xs font-semibold text-[#1F2937] hover:bg-[#F7EED3] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#92400E] ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Memuat...' : 'Muat Laporan Terbaru'}
          </button>
        </div>

        {latestIncoming.length === 0 ? (
          <p className="text-sm text-[#4B5563]">Belum ada laporan masuk dari warga.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {latestIncoming.map((item) => {
              const tMeta = TINGKAT_META[item.tingkat_kerusakan];
              const sMeta = STATUS_META[item.status_penanganan];
              const isPending = item.status_penanganan === 'menunggu_verifikasi';
              return (
                <article
                  key={item.laporan_id}
                  className={`rounded-xl border bg-[#FFFDF7] p-4 flex flex-col justify-between gap-3 ${
                    isPending ? 'border-[#D97706]' : 'border-[#E7DEC3]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#92400E]">
                        #{item.laporan_id} · {item.kode_ruas || 'Ruas Baru'}
                      </span>
                      <span className={`font-semibold ${sMeta.textClass}`}>
                        {sMeta.label}
                      </span>
                    </div>
                    <h4 className="font-display text-base font-bold text-[#1F2937] line-clamp-2">
                      {item.judul_laporan}
                    </h4>
                    <p className="text-xs text-[#4B5563] truncate">
                      Pelapor: <span className="font-medium text-[#1F2937]">{item.pelapor_nama}</span> · {item.nama_jalan || 'Desa Balunijuk'}
                    </p>
                  </div>

                  <div className="border-t border-[#EFE7CE] pt-3 flex items-center justify-between gap-2">
                    <div className="text-xs space-y-0.5">
                      <div>
                        <span className={`font-bold ${tMeta.textClass}`}>{tMeta.label}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono font-semibold text-[#1F2937] tabular-nums">
                          Skor {item.skor_prioritas}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                        {formatTanggalJam(item.tanggal_lapor)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openVerifyModal(item)}
                      className="rounded-lg bg-[#D97706] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B45309] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Verifikasi
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {subTab === 'antrean' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['semua', 'Semua Status'],
                  ['menunggu_verifikasi', 'Menunggu Verifikasi'],
                  ['terverifikasi', 'Terverifikasi'],
                  ['dalam_perbaikan', 'Dalam Perbaikan'],
                  ['selesai', 'Selesai'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setFilterStatus(val)}
                  className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    filterStatus === val
                      ? 'border-[#D97706] bg-[#FEF9E7] text-[#1F2937] font-semibold'
                      : 'border-[#E7DEC3] bg-[#FFFDF7] text-[#4B5563] hover:text-[#1F2937]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-[#E7DEC3] bg-[#FEF9E7] p-1">
              <button
                type="button"
                onClick={() => setSortMode('terbaru')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  sortMode === 'terbaru'
                    ? 'bg-[#FFFDF7] text-[#1F2937] shadow-xs'
                    : 'text-[#4B5563] hover:text-[#1F2937]'
                }`}
              >
                Laporan Terbaru
              </button>
              <button
                type="button"
                onClick={() => setSortMode('prioritas')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  sortMode === 'prioritas'
                    ? 'bg-[#FFFDF7] text-[#1F2937] shadow-xs'
                    : 'text-[#4B5563] hover:text-[#1F2937]'
                }`}
              >
                Prioritas Tertinggi
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E7DEC3] bg-[#FFFDF7]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7DEC3] bg-[#FEF9E7] text-xs font-semibold text-[#4B5563]">
                  <th className="px-4 py-3.5">Prioritas</th>
                  <th className="px-4 py-3.5">Laporan & Ruas Jalan</th>
                  <th className="px-4 py-3.5">Waktu Lapor</th>
                  <th className="px-4 py-3.5">Kategori & Luas</th>
                  <th className="px-4 py-3.5">Tingkat</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7CE] text-sm">
                {filteredQueue.map((item) => {
                  const tMeta = TINGKAT_META[item.tingkat_kerusakan];
                  const sMeta = STATUS_META[item.status_penanganan];
                  return (
                    <tr key={item.laporan_id} className="hover:bg-[#FEF9E7]/60 transition-colors">
                      <td className="px-4 py-3.5 font-mono text-lg font-bold text-[#1F2937] tabular-nums">
                        {item.skor_prioritas}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#1F2937] text-base">
                          {item.judul_laporan}
                        </div>
                        <div className="mt-0.5 text-xs text-[#4B5563]">
                          <span>{item.pelapor_nama}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{item.kode_ruas || '-'}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{item.nama_jalan || 'Belum tertaut'}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">
                            {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-[#4B5563] tabular-nums whitespace-nowrap">
                        {formatTanggalJam(item.tanggal_lapor)}
                      </td>
                      <td className="px-4 py-3.5 text-[#374151]">
                        <div>{item.jenis_kerusakan}</div>
                        <div className="font-mono text-xs text-[#4B5563] tabular-nums">
                          {item.estimasi_luas_m2.toFixed(2)} m²
                        </div>
                      </td>
                      <td className={`px-4 py-3.5 font-bold ${tMeta.textClass}`}>
                        {tMeta.label}
                      </td>
                      <td className={`px-4 py-3.5 font-semibold ${sMeta.textClass}`}>
                        {sMeta.label}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openVerifyModal(item)}
                          className="rounded-lg bg-[#D97706] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B45309] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Verifikasi & Log
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredQueue.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-base text-[#4B5563]">
                      Tidak ada laporan dengan filter status tersebut.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'ruas' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <p className="text-base text-[#4B5563]">
              Daftar ruas jalan yang terdata di Desa Balunijuk.
            </p>
            <button
              type="button"
              onClick={() => setShowAddRoad((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#D97706] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#B45309] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {showAddRoad ? 'Tutup Form Ruas' : 'Tambah Ruas Jalan'}
            </button>
          </div>

          {showAddRoad && (
            <div className="grid gap-6 rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/70 p-6 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-[#1F2937]">
                    Klik peta untuk menambah titik jalur ({rPoints.length} titik terpilih)
                  </span>
                  {rPoints.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setRPoints([])}
                      className="text-xs font-semibold text-[#92400E] underline cursor-pointer"
                    >
                      Reset Titik
                    </button>
                  )}
                </div>
                <SpatialMap
                  ruasList={ruasList}
                  laporanList={[]}
                  pickMode={true}
                  extraPolyline={rPoints}
                  onPickCoordinate={(lat, lng) => setRPoints((prev) => [...prev, [lat, lng]])}
                  heightClass="h-[340px]"
                />
              </div>

              <form onSubmit={handleCreateRoad} className="lg:col-span-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-semibold text-[#1F2937]">Kode Ruas</label>
                    <input
                      type="text"
                      required
                      value={rKode}
                      onChange={(e) => setRKode(e.target.value)}
                      placeholder="BLJ-008"
                      className="mt-1 w-full rounded-lg border border-[#D8CCB0] bg-white px-3.5 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-[#1F2937]">Perkerasan</label>
                    <select
                      value={rPerkerasan}
                      onChange={(e) => setRPerkerasan(e.target.value as JenisPerkerasan)}
                      className="mt-1 w-full rounded-lg border border-[#D8CCB0] bg-white px-3 py-2 text-sm"
                    >
                      <option value="aspal">Aspal</option>
                      <option value="beton">Beton</option>
                      <option value="paving">Paving Blok</option>
                      <option value="tanah_kerikil">Tanah / Kerikil</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#1F2937]">Nama Jalan</label>
                  <input
                    type="text"
                    required
                    value={rNama}
                    onChange={(e) => setRNama(e.target.value)}
                    placeholder="Contoh: Gg. Durian"
                    className="mt-1 w-full rounded-lg border border-[#D8CCB0] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#1F2937]">Dusun / Lingkungan</label>
                  <input
                    type="text"
                    value={rDusun}
                    onChange={(e) => setRDusun(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D8CCB0] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-semibold text-[#1F2937]">Panjang (m)</label>
                    <input
                      type="number"
                      value={rPanjang}
                      onChange={(e) => setRPanjang(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D8CCB0] bg-white px-3.5 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-[#1F2937]">Lebar (m)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={rLebar}
                      onChange={(e) => setRLebar(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D8CCB0] bg-white px-3.5 py-2 font-mono text-sm"
                    />
                  </div>
                </div>
                {rError && (
                  <p className="text-sm font-medium text-red-800">{rError}</p>
                )}
                <button
                  type="submit"
                  disabled={rSaving}
                  className="w-full rounded-lg bg-[#D97706] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#B45309] cursor-pointer"
                >
                  {rSaving ? 'Menyimpan...' : 'Simpan Ruas Jalan'}
                </button>
              </form>
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-[#E7DEC3] bg-[#FFFDF7]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7DEC3] bg-[#FEF9E7] text-xs font-semibold text-[#4B5563]">
                  <th className="px-4 py-3.5">Kode</th>
                  <th className="px-4 py-3.5">Nama Ruas Jalan</th>
                  <th className="px-4 py-3.5">Perkerasan</th>
                  <th className="px-4 py-3.5">Panjang × Lebar</th>
                  <th className="px-4 py-3.5">Laporan Aktif</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7CE] text-sm">
                {ruasList.map((r) => (
                  <tr key={r.ruas_id} className="hover:bg-[#FEF9E7]/60">
                    <td className="px-4 py-3 font-mono font-semibold text-[#92400E]">
                      {r.kode_ruas}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#1F2937]">{r.nama_jalan}</div>
                      <div className="text-xs text-[#4B5563]">{r.dusun_lingkungan}</div>
                    </td>
                    <td className="px-4 py-3 text-[#374151]">
                      {PERKERASAN_META[r.jenis_perkerasan]?.label || r.jenis_perkerasan}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#1F2937]">
                      {r.panjang_meter ?? '-'} m × {r.lebar_meter ?? '-'} m
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold tabular-nums text-[#1F2937]">
                      {r.laporan_aktif ?? 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'log' && (
        <div className="overflow-x-auto rounded-xl border border-[#E7DEC3] bg-[#FFFDF7]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E7DEC3] bg-[#FEF9E7] text-xs font-semibold text-[#4B5563]">
                <th className="px-4 py-3.5">Waktu Update</th>
                <th className="px-4 py-3.5">Laporan & Ruas</th>
                <th className="px-4 py-3.5">Perubahan Status</th>
                <th className="px-4 py-3.5">Catatan Tindakan</th>
                <th className="px-4 py-3.5">Petugas</th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7CE] text-sm">
              {laporanList
                .flatMap((lap) =>
                  (lap.logs || []).map((lg) => ({ lap, lg }))
                )
                .sort((a, b) =>
                  b.lg.waktu_update.localeCompare(a.lg.waktu_update) ||
                  b.lg.log_id - a.lg.log_id
                )
                .map(({ lap, lg }) => {
                  const prevLabel = lg.status_sebelumnya
                    ? STATUS_META[lg.status_sebelumnya as StatusPenanganan]?.label ||
                      lg.status_sebelumnya
                    : '-';
                  const newLabel =
                    STATUS_META[lg.status_baru as StatusPenanganan]?.label ||
                    lg.status_baru;
                  return (
                    <tr key={lg.log_id} className="hover:bg-[#FEF9E7]/60">
                      <td className="px-4 py-3.5 font-mono text-xs text-[#4B5563] tabular-nums whitespace-nowrap">
                        {formatTanggalJam(lg.waktu_update)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#1F2937]">
                          {lap.judul_laporan}
                        </div>
                        <div className="text-xs text-[#4B5563]">
                          {lap.kode_ruas || '-'} · {lap.nama_jalan || 'Desa Balunijuk'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-[#1F2937] whitespace-nowrap">
                        {prevLabel} → {newLabel}
                      </td>
                      <td className="px-4 py-3.5 text-[#374151] max-w-md">
                        {lg.catatan_tindakan || '-'}
                      </td>
                      <td className="px-4 py-3.5 text-[#374151] whitespace-nowrap">
                        {lg.petugas_nama || 'Admin Desa'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openVerifyModal(lap)}
                          className="rounded-lg border border-[#D8CCB0] bg-[#FEF9E7] px-3 py-1.5 text-xs font-semibold text-[#1F2937] hover:bg-[#F7EED3] whitespace-nowrap cursor-pointer"
                        >
                          Perbarui
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'skema' && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-[#E7DEC3] bg-[#FFFDF7] p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#1F2937]">
              Parameter Kategori Kerusakan
            </h3>
            <div className="divide-y divide-[#EFE7CE]">
              {kategoriList.map((k) => (
                <div key={k.kategori_id} className="py-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-[#1F2937]">
                      {k.jenis_kerusakan}
                    </span>
                    <span className="font-mono text-sm font-semibold text-[#92400E] tabular-nums">
                      Bobot {k.bobot_keparahan} / 10
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#4B5563] leading-relaxed">
                    {k.deskripsi_parameter}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/70 p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#1F2937]">
              Rumus Klasifikasi & Skor Prioritas (0–100)
            </h3>
            <p className="text-base text-[#374151] leading-relaxed">
              Setiap laporan warga diklasifikasikan otomatis berdasarkan kombinasi bobot kategori kerusakan, luas area terdampak, dan jenis perkerasan ruas jalan:
            </p>
            <div className="rounded-lg border border-[#E7DEC3] bg-[#FFFDF7] p-4 font-mono text-sm text-[#1F2937]">
              Skor = (Bobot × 7) + min(22, Luas m² × 7) + Faktor Perkerasan
            </div>
            <div className="divide-y divide-[#EFE7CE] text-sm">
              <div className="flex items-center justify-between py-2.5">
                <span className="font-bold text-emerald-800">Tingkat Ringan</span>
                <span className="font-mono text-[#1F2937]">Skor 10 – 44</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="font-bold text-amber-800">Tingkat Sedang</span>
                <span className="font-mono text-[#1F2937]">Skor 45 – 74</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="font-bold text-red-800">Tingkat Berat (Prioritas Utama)</span>
                <span className="font-mono text-[#1F2937]">Skor 75 – 100</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Verifikasi & Update Log Penanganan */}
      {activeVerifyTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2937]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-[#E7DEC3] bg-[#FFFDF7] p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-[#EFE7CE] pb-4">
              <div>
                <span className="font-mono text-xs font-semibold text-[#92400E]">
                  VERIFIKASI LAPORAN #{activeVerifyTarget.laporan_id} · {formatTanggalJam(activeVerifyTarget.tanggal_lapor)}
                </span>
                <h3 className="mt-1 font-display text-xl font-bold text-[#1F2937]">
                  {activeVerifyTarget.judul_laporan}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeVerifyModal}
                className="rounded-lg p-1.5 text-[#4B5563] hover:bg-[#FEF9E7] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitVerify} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#1F2937]">
                  Tautkan ke Ruas Jalan
                </label>
                <select
                  value={vRuasId}
                  onChange={(e) => setVRuasId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D8CCB0] bg-white px-3.5 py-2.5 text-base"
                >
                  <option value="">Tidak ditautkan</option>
                  {ruasList.map((r) => (
                    <option key={r.ruas_id} value={r.ruas_id}>
                      {r.kode_ruas} — {r.nama_jalan}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#1F2937]">
                    Tingkat Kerusakan
                  </label>
                  <select
                    value={vTingkat}
                    onChange={(e) => setVTingkat(e.target.value as TingkatKerusakan)}
                    className="mt-1.5 w-full rounded-lg border border-[#D8CCB0] bg-white px-3.5 py-2.5 text-base"
                  >
                    <option value="ringan">Ringan</option>
                    <option value="sedang">Sedang</option>
                    <option value="berat">Berat</option>
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-sm font-semibold text-[#1F2937]">
                      Skor Prioritas (0–100)
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoComputeScore}
                      className="text-xs font-semibold text-[#92400E] underline cursor-pointer"
                    >
                      Hitung Otomatis
                    </button>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={vSkor}
                    onChange={(e) => setVSkor(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-[#D8CCB0] bg-white px-3.5 py-2.5 font-mono text-base"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#1F2937]">
                  Status Penanganan Baru
                </label>
                <select
                  value={vStatus}
                  onChange={(e) => setVStatus(e.target.value as StatusPenanganan)}
                  className="mt-1.5 w-full rounded-lg border border-[#D8CCB0] bg-white px-3.5 py-2.5 text-base"
                >
                  <option value="menunggu_verifikasi">Menunggu Verifikasi</option>
                  <option value="terverifikasi">Terverifikasi</option>
                  <option value="dalam_perbaikan">Dalam Perbaikan</option>
                  <option value="selesai">Selesai Diperbaiki</option>
                  <option value="ditolak">Ditolak</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#1F2937]">
                  Catatan Tindakan Petugas (Tercatat di Log Penanganan)
                </label>
                <textarea
                  rows={3}
                  required
                  value={vCatatan}
                  onChange={(e) => setVCatatan(e.target.value)}
                  placeholder="Contoh: Tim survei telah meninjau titik lubang dan menjadwalkan penambalan aspal."
                  className="mt-1.5 w-full rounded-lg border border-[#D8CCB0] bg-white px-4 py-2.5 text-base"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#1F2937]">
                  Foto Progres Penanganan (Opsional)
                </label>
                <div className="mt-1.5 flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 rounded-lg border border-[#D8CCB0] bg-white px-4 py-2 text-sm font-semibold text-[#1F2937] hover:bg-[#FEF9E7] cursor-pointer">
                    <Upload className="h-4 w-4 text-[#B45309]" />
                    {vUploading ? 'Mengunggah...' : 'Unggah Foto Progres'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleUploadProgres}
                      disabled={vUploading}
                      className="hidden"
                    />
                  </label>
                  {vFotoProgres && (
                    <span className="text-xs font-mono text-emerald-800">
                      Foto progres terlampir
                    </span>
                  )}
                </div>
              </div>

              {vError && (
                <p className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-800">
                  {vError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-[#EFE7CE] pt-4">
                <button
                  type="button"
                  onClick={closeVerifyModal}
                  className="rounded-lg border border-[#D8CCB0] bg-white px-4 py-2.5 text-sm font-semibold text-[#1F2937] hover:bg-[#FEF9E7] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={vSaving}
                  className="rounded-lg bg-[#D97706] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B45309] disabled:opacity-60 cursor-pointer"
                >
                  {vSaving ? 'Menyimpan...' : 'Simpan Verifikasi & Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
