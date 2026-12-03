import { ArrowRight, CheckCircle2, Crosshair, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type {
  KategoriKerusakan,
  LaporanKerusakan,
  PublicUser,
  RuasJalan,
  TingkatKerusakan,
} from '../types';
import { formatTanggalJam, STATUS_META, TINGKAT_META } from '../types';
import { SpatialMap } from './SpatialMap';

interface ReportFormProps {
  user: PublicUser | null;
  token: string | null;
  ruasList: RuasJalan[];
  kategoriList: KategoriKerusakan[];
  laporanList: LaporanKerusakan[];
  onOpenAuth: () => void;
  onCreated: (created: LaporanKerusakan) => void;
  onViewMyReports: (laporan?: LaporanKerusakan) => void;
}

function estimateLocalClassification(
  bobot: number,
  luas: number,
  perkerasan?: string | null
): { tingkat: TingkatKerusakan; skor: number } {
  const bobotScore = bobot * 7;
  const luasScore = Math.min(22, Math.round(luas * 7));
  const surfaceScore =
    perkerasan === 'tanah_kerikil'
      ? 10
      : perkerasan === 'aspal'
        ? 8
        : perkerasan === 'beton'
          ? 6
          : 5;
  const skor = Math.max(10, Math.min(100, bobotScore + luasScore + surfaceScore));
  const tingkat: TingkatKerusakan =
    skor >= 75 ? 'berat' : skor >= 45 ? 'sedang' : 'ringan';
  return { tingkat, skor };
}

export function ReportForm({
  user,
  token,
  ruasList,
  kategoriList,
  laporanList,
  onOpenAuth,
  onCreated,
  onViewMyReports,
}: ReportFormProps) {
  const [judul, setJudul] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [kategoriId, setKategoriId] = useState<number>(kategoriList[0]?.kategori_id || 1);
  const [ruasId, setRuasId] = useState<string>('');
  const [estimasiLuas, setEstimasiLuas] = useState('1.5');
  const [latitude, setLatitude] = useState(-2.0626);
  const [longitude, setLongitude] = useState(106.0762);
  const [nearestInfo, setNearestInfo] = useState<string>('');
  const [fotoUrl, setFotoUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [lastSubmitted, setLastSubmitted] = useState<LaporanKerusakan | null>(null);

  useEffect(() => {
    if (kategoriList.length > 0 && !kategoriList.some((k) => k.kategori_id === kategoriId)) {
      setKategoriId(kategoriList[0].kategori_id);
    }
  }, [kategoriList, kategoriId]);

  useEffect(() => {
    let active = true;
    api
      .getNearestRuas(latitude, longitude)
      .then((res) => {
        if (!active) return;
        if (res.ruas) {
          setNearestInfo(
            `Ruas terdekat: ${res.ruas.kode_ruas} (${res.ruas.nama_jalan}, jarak ±${res.distanceMeters} m)`
          );
          if (!ruasId) {
            setRuasId(String(res.ruas.ruas_id));
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [latitude, longitude]);

  const selectedKategori = kategoriList.find((k) => k.kategori_id === kategoriId);
  const selectedRuas = ruasList.find((r) => String(r.ruas_id) === ruasId);
  const preview = estimateLocalClassification(
    selectedKategori?.bobot_keparahan || 3,
    Number(estimasiLuas) || 0,
    selectedRuas?.jenis_perkerasan
  );
  const previewMeta = TINGKAT_META[preview.tingkat];

  function handleUseGps() {
    if (!navigator.geolocation) {
      setError('Peramban tidak mendukung fitur GPS.');
      return;
    }
    setGpsLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(7)));
        setLongitude(Number(pos.coords.longitude.toFixed(7)));
        setRuasId('');
        setGpsLoading(false);
      },
      () => {
        setError('Gagal mengakses lokasi GPS. Silakan klik langsung titik pada peta.');
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploading(true);
    setError(null);
    try {
      const uploadedUrl = await api.uploadPhoto(file, token);
      setFotoUrl(uploadedUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !token) {
      onOpenAuth();
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const created = await api.createLaporan(
        {
          judul_laporan: judul,
          deskripsi,
          kategori_id: kategoriId,
          ruas_id: ruasId ? Number(ruasId) : null,
          latitude,
          longitude,
          estimasi_luas_m2: Number(estimasiLuas) || 0,
          foto_url: fotoUrl,
        },
        token
      );
      setJudul('');
      setDeskripsi('');
      setFotoUrl('');
      setLastSubmitted(created);
      setSuccessMsg(
        `Laporan #${created.laporan_id} berhasil dikirim pada ${formatTanggalJam(created.tanggal_lapor)} dengan klasifikasi awal ${TINGKAT_META[created.tingkat_kerusakan].label} (Skor ${created.skor_prioritas}).`
      );
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim laporan kerusakan.');
    } finally {
      setSubmitting(false);
    }
  }

  const myRecentReports = user
    ? (() => {
        const mine = laporanList.filter((item) => item.user_id === user.user_id);
        if (lastSubmitted && !mine.some((m) => m.laporan_id === lastSubmitted.laporan_id)) {
          return [lastSubmitted, ...mine].slice(0, 3);
        }
        return mine.slice(0, 3);
      })()
    : [];

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E7DEC3] pb-5">
        <div>
          <h2 className="font-display text-3xl font-bold text-[#1F2937]">
            Lapor Kerusakan Jalan Desa Balunijuk
          </h2>
          <p className="mt-1.5 text-base text-[#4B5563]">
            Klik titik lokasi pada peta atau gunakan GPS untuk menentukan koordinat lokasi kerusakan jalan.
          </p>
        </div>
        {!user && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="rounded-lg bg-[#D97706] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B45309] transition-colors cursor-pointer"
          >
            Masuk untuk Mengirim Laporan
          </button>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Left: Interactive Coordinate Picker Map */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-semibold text-[#1F2937]">
              1. Tentukan Titik Lokasi Kerusakan (Klik Peta)
            </span>
            <button
              type="button"
              onClick={handleUseGps}
              disabled={gpsLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-[#D97706] bg-[#FEF9E7] px-3.5 py-2 text-sm font-semibold text-[#1F2937] hover:bg-[#F7EED3] transition-colors cursor-pointer"
            >
              <Crosshair className="h-4 w-4 text-[#B45309]" />
              {gpsLoading ? 'Mencari GPS...' : 'Gunakan Lokasi GPS Saya'}
            </button>
          </div>

          <SpatialMap
            ruasList={ruasList}
            laporanList={laporanList}
            pickMode={true}
            pickedCoordinate={[latitude, longitude]}
            onPickCoordinate={(lat, lng) => {
              setLatitude(lat);
              setLongitude(lng);
              setRuasId('');
            }}
            heightClass="h-[460px]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E7DEC3] bg-[#FEF9E7] px-4 py-3 text-sm">
            <div>
              <span className="text-[#4B5563]">Koordinat Terpilih (Lat, Lng): </span>
              <span className="font-mono font-semibold text-[#1F2937] tabular-nums">
                {latitude.toFixed(6)}, {longitude.toFixed(6)}
              </span>
            </div>
            {nearestInfo && (
              <span className="text-xs font-medium text-[#92400E]">{nearestInfo}</span>
            )}
          </div>
        </div>

        {/* Right: Report Details Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/65 p-6 space-y-5"
        >
          <h3 className="font-display text-xl font-bold text-[#1F2937]">
            2. Detail Laporan & Estimasi Dampak
          </h3>

          <div>
            <label className="block text-sm font-semibold text-[#1F2937]">
              Judul Laporan
            </label>
            <input
              type="text"
              required
              minLength={5}
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              placeholder="Contoh: Lubang besar dekat simpang Gg. Manggis"
              className="mt-1.5 w-full rounded-lg border border-[#D8CCB0] bg-white px-4 py-2.5 text-base text-[#1F2937] focus:border-[#D97706] focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-[#1F2937]">
                Kategori Kerusakan
              </label>
              <select
                value={kategoriId}
                onChange={(e) => setKategoriId(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#D8CCB0] bg-white px-3.5 py-2.5 text-base text-[#1F2937] focus:border-[#D97706] focus:outline-none"
              >
                {kategoriList.map((k) => (
                  <option key={k.kategori_id} value={k.kategori_id}>
                    {k.jenis_kerusakan} (Bobot {k.bobot_keparahan})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1F2937]">
                Estimasi Luas (m²)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                max="1000"
                required
                value={estimasiLuas}
                onChange={(e) => setEstimasiLuas(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D8CCB0] bg-white px-4 py-2.5 font-mono text-base text-[#1F2937] focus:border-[#D97706] focus:outline-none"
              />
            </div>
          </div>

          {selectedKategori?.deskripsi_parameter && (
            <p className="text-sm text-[#4B5563]">
              Parameter: {selectedKategori.deskripsi_parameter}
            </p>
          )}

          <div>
            <label className="block text-sm font-semibold text-[#1F2937]">
              Ruas Jalan Terkait
            </label>
            <select
              value={ruasId}
              onChange={(e) => setRuasId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#D8CCB0] bg-white px-3.5 py-2.5 text-base text-[#1F2937] focus:border-[#D97706] focus:outline-none"
            >
              <option value="">Deteksi otomatis ruas terdekat</option>
              {ruasList.map((r) => (
                <option key={r.ruas_id} value={r.ruas_id}>
                  {r.kode_ruas} — {r.nama_jalan}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#1F2937]">
              Deskripsi Kondisi Jalan
            </label>
            <textarea
              rows={3}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Jelaskan kondisi genangan, kedalaman lubang, atau risiko bagi pengendara..."
              className="mt-1.5 w-full rounded-lg border border-[#D8CCB0] bg-white px-4 py-2.5 text-base text-[#1F2937] focus:border-[#D97706] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#1F2937]">
              Foto Dokumentasi Lapangan
            </label>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-lg border border-[#D8CCB0] bg-white px-4 py-2.5 text-sm font-semibold text-[#1F2937] hover:bg-[#FEF9E7] cursor-pointer">
                <Upload className="h-4 w-4 text-[#B45309]" />
                {uploading ? 'Mengunggah...' : 'Pilih Berkas Foto'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileUpload}
                  disabled={!user || uploading}
                  className="hidden"
                />
              </label>
              {fotoUrl && (
                <span className="text-xs font-mono text-emerald-800 truncate max-w-[200px]">
                  Foto siap dilampirkan
                </span>
              )}
            </div>
          </div>

          {/* Live Classification & Timestamp Preview */}
          <div className="rounded-lg border border-[#E7DEC3] bg-[#FFFDF7] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-[#4B5563]">Estimasi Klasifikasi Sistem</div>
                <div className={`mt-0.5 text-base font-bold ${previewMeta.textClass}`}>
                  Tingkat {previewMeta.label}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-[#4B5563]">Skor Prioritas Awal</div>
                <div className="font-mono text-xl font-bold text-[#1F2937] tabular-nums">
                  {preview.skor} / 100
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-[#EFE7CE] pt-2.5 text-xs">
              <span className="text-[#4B5563]">Tanggal & Jam Pelaporan</span>
              <span className="font-mono font-semibold text-[#1F2937] tabular-nums">
                {formatTanggalJam(new Date().toISOString())}
              </span>
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-800">
              {error}
            </p>
          )}

          {successMsg && (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 space-y-2.5">
              <div className="flex items-start gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
                <span>{successMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => onViewMyReports(lastSubmitted ?? undefined)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-900 transition-colors cursor-pointer"
              >
                Lihat Laporan Saya
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#D97706] px-5 py-3 text-base font-semibold text-white hover:bg-[#B45309] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting
              ? 'Menyimpan ke Basis Data...'
              : user
                ? 'Kirim Laporan Kerusakan'
                : 'Masuk & Kirim Laporan'}
          </button>
        </form>
      </div>

      {lastSubmitted && user && (
        <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/80 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE7CE] pb-4">
            <div>
              <p className="text-xs font-semibold text-[#92400E]">Laporan Baru Terkirim</p>
              <h3 className="font-display text-2xl font-bold text-[#1F2937]">
                Lihat Laporan Saya
              </h3>
              <p className="mt-1 text-sm text-[#4B5563]">
                Laporan Anda telah tersimpan dan menunggu verifikasi petugas desa. Pantau status penanganannya di daftar laporan Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onViewMyReports(lastSubmitted)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#D97706] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B45309] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buka Semua Laporan Saya
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {myRecentReports.map((item) => {
              const tMeta = TINGKAT_META[item.tingkat_kerusakan];
              const sMeta = STATUS_META[item.status_penanganan];
              const isJustSent = item.laporan_id === lastSubmitted.laporan_id;
              return (
                <article
                  key={item.laporan_id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3 bg-[#FFFDF7] ${
                    isJustSent ? 'border-[#D97706]' : 'border-[#E7DEC3]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#92400E]">
                        {item.kode_ruas || `#${item.laporan_id}`}
                      </span>
                      {isJustSent && (
                        <span className="font-semibold text-emerald-800">Baru Dikirim</span>
                      )}
                    </div>
                    <h4 className="font-display text-base font-bold text-[#1F2937] line-clamp-2">
                      {item.judul_laporan}
                    </h4>
                    <p className="text-xs text-[#4B5563] truncate">
                      {item.nama_jalan || 'Desa Balunijuk'}
                    </p>
                  </div>

                  <div className="border-t border-[#EFE7CE] pt-3 flex items-center justify-between gap-2">
                    <div className="text-xs space-y-0.5">
                      <div>
                        <span className={`font-bold ${tMeta.textClass}`}>{tMeta.label}</span>
                        <span aria-hidden="true"> · </span>
                        <span className={`font-semibold ${sMeta.textClass}`}>{sMeta.label}</span>
                      </div>
                      <div className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                        {formatTanggalJam(item.tanggal_lapor)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onViewMyReports(item)}
                      className="rounded-lg border border-[#D8CCB0] bg-[#FEF9E7] px-3 py-1.5 text-xs font-semibold text-[#1F2937] hover:bg-[#F7EED3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Lihat Detail
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
