import type { PublicUser } from '../types';

export type ActiveView = 'peta' | 'laporan' | 'lapor' | 'admin';

interface TopBarProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
  user: PublicUser | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function TopBar({
  activeView,
  onChangeView,
  user,
  onOpenAuth,
  onLogout,
}: TopBarProps) {
  const publicAnchors = [
    { id: 'beranda', label: 'Beranda', href: '#beranda' },
    { id: 'tentang', label: 'Tentang Aplikasi', href: '#tentang-aplikasi' },
    { id: 'cara-kerja', label: 'Cara Kerja', href: '#cara-kerja' },
    { id: 'klasifikasi', label: 'Klasifikasi Jalan', href: '#klasifikasi' },
  ];

  const navItems: { id: ActiveView; label: string }[] = [
    { id: 'peta', label: 'Beranda' },
    ...(user?.peran === 'admin'
      ? [
          { id: 'laporan' as const, label: 'Daftar Laporan' },
          { id: 'admin' as const, label: 'Panel Admin' },
        ]
      : [
          { id: 'laporan' as const, label: 'Laporan Saya' },
          { id: 'lapor' as const, label: 'Lapor Jalan' },
        ]),
  ];

  function handlePublicNav(href: string) {
    onChangeView('peta');
    if (href === '#beranda') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = document.querySelector(href);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[#E7DEC3] bg-[#FFFDF7]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-8 px-6 py-4">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            onChangeView('peta');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-display text-2xl font-bold tracking-tight text-[#1F2937] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D97706] cursor-pointer"
        >
          SIGAjalan
        </button>

        {/* Zone 2: Concise single-line text navigation links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-7 text-base font-medium text-[#4B5563]"
        >
          {!user
            ? publicAnchors.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handlePublicNav(item.href)}
                  className="whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 border-transparent hover:border-[#D97706] hover:text-[#1F2937] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D97706]"
                >
                  {item.label}
                </button>
              ))
            : navItems.map((item) => {
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeView(item.id)}
                    className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D97706] ${
                      isActive
                        ? 'border-[#D97706] text-[#1F2937] font-semibold'
                        : 'border-transparent hover:border-[#E7DEC3] hover:text-[#1F2937]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-4 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onLogout}
              title={`Masuk sebagai ${user.nama_lengkap} (${user.peran})`}
              className="rounded-lg border border-[#D97706] bg-[#FEF9E7] px-4 py-2 text-sm font-semibold text-[#1F2937] hover:bg-[#F7EED3] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706]"
            >
              {user.nama_lengkap} · Keluar
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-lg bg-[#D97706] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B45309] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706]"
            >
              Masuk Akun
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Navigasi seluler"
        className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-[#EFE7CE] px-6 py-2.5 text-sm font-medium text-[#4B5563]"
      >
        {!user
          ? publicAnchors.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePublicNav(item.href)}
                className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent text-[#4B5563] hover:text-[#1F2937] cursor-pointer"
              >
                {item.label}
              </button>
            ))
          : navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeView(item.id)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                    isActive
                      ? 'border-[#D97706] text-[#1F2937] font-semibold'
                      : 'border-transparent text-[#4B5563]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
      </nav>
    </header>
  );
}
