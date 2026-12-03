import type { KategoriKerusakan, LaporanKerusakan, RuasJalan } from '../types';
import { PERKERASAN_META, TINGKAT_META } from '../types';
import { ReportDetailDrawer } from './ReportDetailDrawer';
import { SpatialMap } from './SpatialMap';

interface LandingPageProps {
  ruasList: RuasJalan[];
  laporanList: LaporanKerusakan[];
  kategoriList: KategoriKerusakan[];
  selectedLaporan: LaporanKerusakan | null;
  onSelectLaporan: (laporan: LaporanKerusakan | null) => void;
  onOpenAuth: () => void;
}

export function LandingPage({
  ruasList,
  laporanList,
  kategoriList,
  selectedLaporan,
  onSelectLaporan,
  onOpenAuth,
}: LandingPageProps) {
  return (
    <div id="beranda" className="space-y-16">
      {/* 1. Hero Proposition + Live Desa Balunijuk Map */}
      <section className="grid gap-10 lg:grid-cols-12 items-stretch border-b border-[#E7DEC3] pb-12">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-semibold text-[#92400E]">
              Desa Balunijuk · Portal Pelaporan Infrastruktur Jalan
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#1F2937] leading-[1.12] [text-wrap:balance]">
              Bersama Jaga Jalan Desa Balunijuk Tetap Aman Dilalui
            </h1>
            <p className="text-lg leading-relaxed text-[#4B5563] max-w-xl">
              Warga dan mahasiswa dapat melaporkan jalan berlubang, retak, atau amblas secara langsung berbasis titik lokasi peta agar pemerintah desa dapat memverifikasi dan memprioritaskan perbaikan secara transparan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-lg bg-[#D97706] px-6 py-3.5 text-base font-semibold text-white hover:bg-[#B45309] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Masuk atau Daftar Akun
            </button>
            <a
              href="#tentang-aplikasi"
              className="rounded-lg border border-[#D8CCB0] bg-[#FEF9E7] px-6 py-3.5 text-base font-semibold text-[#1F2937] hover:bg-[#F7EED3] transition-colors whitespace-nowrap shrink-0"
            >
              Tentang Aplikasi
            </a>
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col justify-between space-y-3">
          <SpatialMap
            ruasList={ruasList}
            laporanList={laporanList}
            selectedLaporanId={selectedLaporan?.laporan_id ?? null}
            onSelectLaporan={(item) => onSelectLaporan(item)}
            heightClass="h-[420px] lg:h-full lg:min-h-[430px]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#4B5563]">
            <span>Peta wilayah Desa Balunijuk · Klik penanda untuk melihat ringkasan titik jalan.</span>
            <div className="flex flex-wrap items-center gap-3">
              {(['ringan', 'sedang', 'berat'] as const).map((level) => (
                <span key={level} className="inline-flex items-center gap-1.5 font-medium text-[#1F2937]">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: TINGKAT_META[level].markerHex }}
                  />
                  {TINGKAT_META[level].label}
                </span>
              ))}
              <span aria-hidden="true">·</span>
              {(['aspal', 'paving'] as const).map((p) => (
                <span key={p} className="inline-flex items-center gap-1.5 font-medium">
                  <span
                    className="inline-block w-4 border-t-2"
                    style={{ borderColor: PERKERASAN_META[p].colorHex }}
                  />
                  {PERKERASAN_META[p].label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {selectedLaporan && (
        <ReportDetailDrawer
          laporan={selectedLaporan}
          user={null}
          onClose={() => onSelectLaporan(null)}
        />
      )}

      {/* 2. Info Tentang Aplikasi SIGAjalan */}
      <section id="tentang-aplikasi" className="scroll-mt-24 grid gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 space-y-3">
          <p className="text-sm font-semibold text-[#92400E]">Tentang Aplikasi</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F2937] [text-wrap:balance]">
            Pendataan Jalan Partisipatif untuk Desa Balunijuk
          </h2>
          <p className="text-base leading-relaxed text-[#4B5563]">
            SIGAjalan dibangun untuk menggantikan proses pelaporan jalan rusak yang sebelumnya masih manual dan tersebar, sehingga warga dan mahasiswa dapat ikut menjaga keselamatan mobilitas harian bersama pemerintah desa.
          </p>
        </div>

        <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/75 p-6 space-y-2">
            <h3 className="font-display text-lg font-bold text-[#1F2937]">
              Untuk Warga & Mahasiswa
            </h3>
            <p className="text-base leading-relaxed text-[#4B5563]">
              Mempermudah penyampaian laporan jalan berlubang atau retak lengkap dengan titik koordinat lokasi, foto lapangan, serta pemantauan status penanganannya.
            </p>
          </div>

          <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/75 p-6 space-y-2">
            <h3 className="font-display text-lg font-bold text-[#1F2937]">
              Untuk Pemerintah Desa
            </h3>
            <p className="text-base leading-relaxed text-[#4B5563]">
              Membantu verifikasi lapangan, klasifikasi tingkat kerusakan (ringan, sedang, berat), penyusunan prioritas perbaikan, serta pencatatan riwayat tindakan secara terbuka.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Cara Kerja Partisipatif */}
      <section id="cara-kerja" className="scroll-mt-24 space-y-6">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#92400E]">Alur Layanan</p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#1F2937]">
            Bagaimana SIGAjalan Bekerja
          </h2>
          <p className="mt-2 text-base text-[#4B5563]">
            Tiga langkah terstruktur mulai dari pelaporan masyarakat hingga penyelesaian perbaikan di lapangan.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-12">
          <div className="md:col-span-5 rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/75 p-6 space-y-2.5">
            <div className="font-mono text-sm font-semibold text-[#92400E]">01.</div>
            <h3 className="font-display text-xl font-bold text-[#1F2937]">
              Tandai Lokasi & Unggah Foto
            </h3>
            <p className="text-base leading-relaxed text-[#4B5563]">
              Setelah masuk akun, warga menandai titik jalan rusak di peta atau melalui GPS, memilih jenis kerusakan, memperkirakan luas area, dan melampirkan foto kondisi jalan.
            </p>
          </div>

          <div className="md:col-span-4 rounded-xl border border-[#E7DEC3] bg-[#FFFDF7] p-6 space-y-2.5">
            <div className="font-mono text-sm font-semibold text-[#92400E]">02.</div>
            <h3 className="font-display text-xl font-bold text-[#1F2937]">
              Verifikasi & Penentuan Prioritas
            </h3>
            <p className="text-base leading-relaxed text-[#4B5563]">
              Petugas admin desa memeriksa kebenaran laporan, menautkannya ke ruas jalan terkait, dan menetapkan tingkat keparahan beserta skor prioritas perbaikan.
            </p>
          </div>

          <div className="md:col-span-3 rounded-xl border border-[#E7DEC3] bg-[#FFFDF7] p-6 space-y-2.5">
            <div className="font-mono text-sm font-semibold text-[#92400E]">03.</div>
            <h3 className="font-display text-xl font-bold text-[#1F2937]">
              Pantau Progres Perbaikan
            </h3>
            <p className="text-base leading-relaxed text-[#4B5563]">
              Setiap perubahan status dari terverifikasi, dalam perbaikan, hingga selesai tercatat lengkap bersama catatan tindakan petugas.
            </p>
          </div>
        </div>
      </section>

      {/* 4. Klasifikasi & Jenis Kerusakan yang Dapat Dilaporkan */}
      <section id="klasifikasi" className="scroll-mt-24 space-y-6">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#92400E]">Standar Penilaian</p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#1F2937]">
            Kategori & Klasifikasi Kondisi Jalan
          </h2>
          <p className="mt-2 text-base text-[#4B5563]">
            Setiap laporan dikelompokkan berdasarkan jenis kerusakan dan tingkat dampaknya agar perbaikan tepat sasaran.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-[#E7DEC3] bg-[#FFFDF7] p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#1F2937]">
              Jenis Kerusakan yang Didata
            </h3>
            <div className="divide-y divide-[#EFE7CE]">
              {kategoriList.map((k) => (
                <div key={k.kategori_id} className="py-3.5">
                  <div className="flex items-center justify-between gap-4">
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

          <div className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7]/75 p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#1F2937]">
              Tingkat Keparahan & Cakupan Ruas Jalan
            </h3>
            <div className="divide-y divide-[#EFE7CE] text-sm">
              <div className="py-3">
                <div className="font-bold text-emerald-800 text-base">Tingkat Ringan</div>
                <p className="mt-0.5 text-[#4B5563]">
                  Kerusakan awal seperti retak permukaan kecil yang belum mengganggu kelancaran kendaraan.
                </p>
              </div>
              <div className="py-3">
                <div className="font-bold text-amber-800 text-base">Tingkat Sedang</div>
                <p className="mt-0.5 text-[#4B5563]">
                  Lubang jalan atau paving lepas yang memerlukan penambalan terjadwal agar tidak meluas.
                </p>
              </div>
              <div className="py-3">
                <div className="font-bold text-red-800 text-base">Tingkat Berat (Prioritas Utama)</div>
                <p className="mt-0.5 text-[#4B5563]">
                  Badan jalan amblas, bergelombang parah, atau lubang besar yang membahayakan pengendara.
                </p>
              </div>
            </div>
            <p className="text-xs text-[#4B5563] pt-1">
              Mencakup jalan beraspal, paving blok, beton, hingga tanah/kerikil di wilayah Desa Balunijuk.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Ajakan Partisipasi Penutup */}
      <section className="rounded-xl border border-[#E7DEC3] bg-[#FEF9E7] p-8 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F2937]">
            Ikut Berkontribusi untuk Jalan Desa yang Lebih Baik
          </h2>
          <p className="text-base text-[#4B5563]">
            Masuk dengan akun Anda atau daftar sebagai warga Desa Balunijuk untuk mulai mengirim laporan dan memantau perbaikan jalan.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAuth}
          className="rounded-lg bg-[#D97706] px-6 py-3.5 text-base font-semibold text-white hover:bg-[#B45309] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Masuk / Daftar Sekarang
        </button>
      </section>
    </div>
  );
}
