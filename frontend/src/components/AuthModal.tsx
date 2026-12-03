import { useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../api/client';
import type { PublicUser } from '../types';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (token: string, user: PublicUser) => void;
}

export function AuthModal({ open, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [email, setEmail] = useState('');
  const [noHp, setNoHp] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleClose() {
    setError(null);
    setPassword('');
    setMode('login');
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register({
              nama_lengkap: namaLengkap,
              email,
              password,
              no_hp: noHp,
            });
      onSuccess(res.token, res.user);
      setPassword('');
      setMode('login');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat autentikasi.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2937]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#E7DEC3] bg-[#FFFDF7] p-7 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="auth-modal-title"
              className="font-display text-2xl font-bold text-[#1F2937]"
            >
              {mode === 'login' ? 'Masuk ke SIGAjalan' : 'Daftar Akun Warga'}
            </h2>
            <p className="mt-1 text-base text-[#4B5563]">
              {mode === 'login'
                ? 'Masuk sebagai warga, mahasiswa, atau admin Desa Balunijuk.'
                : 'Buat akun pelapor untuk mengirim dan memantau laporan jalan.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup jendela masuk"
            className="rounded-lg p-2 text-[#4B5563] hover:bg-[#FEF9E7] hover:text-[#1F2937] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-[#FEF9E7] p-1 border border-[#E7DEC3]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-md py-2 text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-[#FFFDF7] text-[#1F2937] shadow-xs'
                : 'text-[#4B5563] hover:text-[#1F2937]'
            }`}
          >
            Masuk Akun
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`rounded-md py-2 text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-[#FFFDF7] text-[#1F2937] shadow-xs'
                : 'text-[#4B5563] hover:text-[#1F2937]'
            }`}
          >
            Daftar Warga
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-sm font-semibold text-[#1F2937]">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={namaLengkap}
                  onChange={(e) => setNamaLengkap(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="mt-1.5 w-full rounded-lg border border-[#D8CCB0] bg-white px-4 py-2.5 text-base text-[#1F2937] focus:border-[#D97706] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#1F2937]">
                  Nomor HP (WhatsApp)
                </label>
                <input
                  type="tel"
                  value={noHp}
                  onChange={(e) => setNoHp(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="mt-1.5 w-full rounded-lg border border-[#D8CCB0] bg-white px-4 py-2.5 text-base text-[#1F2937] focus:border-[#D97706] focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-semibold text-[#1F2937]">
              Alamat Email
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@sigajalan.id"
              className="mt-1.5 w-full rounded-lg border border-[#D8CCB0] bg-white px-4 py-2.5 text-base text-[#1F2937] focus:border-[#D97706] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#1F2937]">
              Kata Sandi
            </label>
            <input
              type="password"
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="mt-1.5 w-full rounded-lg border border-[#D8CCB0] bg-white px-4 py-2.5 text-base text-[#1F2937] focus:border-[#D97706] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#D97706] px-5 py-3 text-base font-semibold text-white hover:bg-[#B45309] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading
              ? 'Memproses...'
              : mode === 'login'
                ? 'Masuk Sekarang'
                : 'Buat Akun Warga'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="mt-5 border-t border-[#EFE7CE] pt-4 text-sm text-[#4B5563]">
            <p className="font-semibold text-[#1F2937]">Akun Terdaftar di Basis Data Balunijuk:</p>
            <div className="mt-2 space-y-1.5 font-mono text-xs">
              <button
                type="button"
                onClick={() => setEmail('admin.balunijuk@sigajalan.id')}
                className="block w-full text-left rounded-md px-2.5 py-1.5 hover:bg-[#FEF9E7] text-[#1F2937] cursor-pointer"
              >
                Admin: admin.balunijuk@sigajalan.id
              </button>
              <button
                type="button"
                onClick={() => setEmail('warga1.balunijuk@sigajalan.id')}
                className="block w-full text-left rounded-md px-2.5 py-1.5 hover:bg-[#FEF9E7] text-[#1F2937] cursor-pointer"
              >
                Warga: warga1.balunijuk@sigajalan.id
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
