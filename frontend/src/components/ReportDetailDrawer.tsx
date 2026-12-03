import { MapPin, X } from 'lucide-react';
import type { LaporanKerusakan, PublicUser } from '../types';
import { formatTanggalJam, PERKERASAN_META, STATUS_META, TINGKAT_META } from '../types';
import { DamageVisual } from './DamageVisual';

interface ReportDetailDrawerProps {
  laporan: LaporanKerusakan | null;
  user: PublicUser | null;
  onClose: () => void;
  onOpenVerify?: (laporan: LaporanKerusakan) => void;
}

export function ReportDetailDrawer({
  laporan,
  user,
  onClose,
  onOpenVerify,
}: ReportDetailDrawerProps) {
  if (!laporan) return null;

  const tMeta = TINGKAT_META[laporan.tingkat_kerusakan];
  const sMeta = STATUS_META[laporan.status_penanganan];
  const pMeta = laporan.jenis_perkerasan ? PERKERASAN_META[laporan.jenis_perkerasan] : null;

  return (
    <aside
      aria-label="Detail laporan kerusakan"
      className="rounded-xl border border-[#E7DEC3] bg-[#FFFDF7] p-6"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#EFE7CE] pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-x-2 text-sm text-[#4B5563]">
            <span className="font-mono font-semibold text-[#92400E]">
              #{laporan.laporan_id}
            </span>
            <span aria-hidden="true">·</span>
            <span>{laporan.kode_ruas || 'Ruas Umum'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{formatTanggalJam(laporan.tanggal_lapor)}</span>
          </div>
          <h3 className="mt-1.5 font-display text-2xl font-bold text-[#1F2937]">
            {laporan.judul_laporan}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup detail laporan"
          className="rounded-lg p-2 text-[#4B5563] hover:bg-[#FEF9E7] hover:text-[#1F2937] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <DamageVisual
            fotoUrl={laporan.foto_url}
            judul={laporan.judul_laporan}
            jenisKerusakan={laporan.jenis_kerusakan}
            tingkat={laporan.tingkat_kerusakan}
            kodeRuas={laporan.kode_ruas}
            estimasiLuasM2={laporan.estimasi_luas_m2}
            className="h-52 w-full"
          />

          <div className="mt-4 rounded-lg border border-[#EFE7CE] bg-[#FEF9E7] p-4 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#4B5563]">Tanggal & Jam Lapor</span>
              <span className="font-mono font-semibold text-[#1F2937] tabular-nums">
                {formatTanggalJam(laporan.tanggal_lapor)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#4B5563]">Koordinat Lokasi</span>
              <span className="font-mono font-semibold text-[#1F2937] tabular-nums">
                {laporan.latitude.toFixed(6)}, {laporan.longitude.toFixed(6)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#4B5563]">Ruas Jalan</span>
              <span className="font-semibold text-[#1F2937] text-right">
                {laporan.nama_jalan || 'Belum tertaut'}
              </span>
            </div>
            {pMeta && (
              <div className="flex items-center justify-between">
                <span className="text-[#4B5563]">Perkerasan</span>
                <span className="font-medium text-[#1F2937]">{pMeta.label}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-[#4B5563]">Estimasi Luas</span>
              <span className="font-mono font-semibold text-[#1F2937] tabular-nums">
                {laporan.estimasi_luas_m2.toFixed(2)} m²
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            {/* Classification & Priority Summary Row */}
            <div className="grid grid-cols-3 gap-4 border-b border-[#EFE7CE] pb-4">
              <div>
                <div className="text-xs font-medium text-[#4B5563]">Tingkat Kerusakan</div>
                <div className={`mt-1 text-lg font-bold ${tMeta.textClass}`}>
                  {tMeta.label}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-[#4B5563]">Skor Prioritas</div>
                <div className="mt-1 font-mono text-2xl font-bold text-[#1F2937] tabular-nums">
                  {laporan.skor_prioritas}
                  <span className="text-sm font-normal text-[#4B5563]"> / 100</span>
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-[#4B5563]">Status Penanganan</div>
                <div className={`mt-1 text-base font-bold ${sMeta.textClass}`}>
                  {sMeta.label}
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-[#1F2937]">Deskripsi Lapangan</h4>
              <p className="mt-1.5 text-base leading-relaxed text-[#374151]">
                {laporan.deskripsi || 'Tidak ada keterangan tambahan dari pelapor.'}
              </p>
              <p className="mt-2 text-sm text-[#4B5563]">
                Pelapor: <span className="font-semibold text-[#1F2937]">{laporan.pelapor_nama || 'Warga'}</span>
                {laporan.jenis_kerusakan ? (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span>Kategori: {laporan.jenis_kerusakan} (Bobot {laporan.bobot_keparahan ?? '-'})</span>
                  </>
                ) : null}
              </p>
            </div>

            {/* Riwayat Log Penanganan */}
            <div>
              <h4 className="text-sm font-semibold text-[#1F2937]">
                Riwayat Log Penanganan ({laporan.logs?.length || 0})
              </h4>
              {laporan.logs && laporan.logs.length > 0 ? (
                <div className="mt-2.5 divide-y divide-[#EFE7CE] rounded-lg border border-[#EFE7CE] bg-[#FEF9E7]/60">
                  {laporan.logs.map((log) => {
                    const newStatusLabel =
                      STATUS_META[log.status_baru as keyof typeof STATUS_META]?.label ||
                      log.status_baru;
                    const prevStatusLabel = log.status_sebelumnya
                      ? STATUS_META[log.status_sebelumnya as keyof typeof STATUS_META]?.label ||
                        log.status_sebelumnya
                      : '-';

                    return (
                      <div key={log.log_id} className="p-3.5 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#1F2937]">
                            {prevStatusLabel} → {newStatusLabel}
                          </span>
                          <span className="font-mono text-xs text-[#4B5563] tabular-nums">
                            {formatTanggalJam(log.waktu_update)}
                          </span>
                        </div>
                        {log.catatan_tindakan && (
                          <p className="mt-1 text-[#374151] leading-relaxed">
                            {log.catatan_tindakan}
                          </p>
                        )}
                        <div className="mt-1.5 flex items-center justify-between text-xs text-[#4B5563]">
                          <span>Petugas: {log.petugas_nama || 'Admin Desa'}</span>
                          {log.foto_progres_url &&
                            !log.foto_progres_url.includes('contoh-storage.local') && (
                              <a
                                href={log.foto_progres_url}
                                target="_blank"
                                rel="noreferrer"
                                className="font-semibold text-[#92400E] underline"
                              >
                                Lihat Foto Progres
                              </a>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-1.5 text-sm text-[#4B5563]">
                  Belum ada pembaruan log tindakan dari petugas desa.
                </p>
              )}
            </div>
          </div>

          {user?.peran === 'admin' && onOpenVerify && (
            <div className="flex items-center justify-end gap-3 border-t border-[#EFE7CE] pt-4">
              <button
                type="button"
                onClick={() => onOpenVerify(laporan)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#D97706] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B45309] transition-colors cursor-pointer"
              >
                <MapPin className="h-4 w-4" />
                Verifikasi & Perbarui Penanganan
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
