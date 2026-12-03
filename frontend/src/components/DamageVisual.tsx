import { useState } from 'react';
import type { TingkatKerusakan } from '../types';
import { TINGKAT_META } from '../types';

interface DamageVisualProps {
  fotoUrl: string | null | undefined;
  judul: string;
  jenisKerusakan?: string;
  tingkat: TingkatKerusakan;
  kodeRuas?: string | null;
  estimasiLuasM2?: number;
  className?: string;
}

export function DamageVisual({
  fotoUrl,
  judul,
  jenisKerusakan,
  tingkat,
  kodeRuas,
  estimasiLuasM2,
  className = 'h-44 w-full',
}: DamageVisualProps) {
  const [failed, setFailed] = useState(false);

  const isSeedPlaceholder =
    !fotoUrl || fotoUrl.includes('contoh-storage.local');

  if (fotoUrl && !isSeedPlaceholder && !failed) {
    return (
      <div className={`overflow-hidden rounded-lg border border-[#E7DEC3] bg-[#FEF9E7] ${className}`}>
        <img
          src={fotoUrl}
          alt={judul}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const meta = TINGKAT_META[tingkat];

  return (
    <div
      className={`relative overflow-hidden rounded-lg border border-[#E7DEC3] bg-gradient-to-br from-[#FEF9E7] via-[#FDF4D7] to-[#F7E9BD] p-4 flex flex-col justify-between ${className}`}
    >
      <div className="flex items-center justify-between text-xs font-mono text-[#6B5B35]">
        <span>{kodeRuas || 'BLJ-JALAN'}</span>
        <span>{estimasiLuasM2 !== undefined ? `${estimasiLuasM2.toFixed(2)} m²` : ''}</span>
      </div>

      {/* Technical Road Surface Profile Diagram */}
      <svg
        viewBox="0 0 280 76"
        className="my-auto w-full max-h-20"
        aria-hidden="true"
      >
        <path
          d="M 8 56 L 272 56"
          stroke="#92400E"
          strokeOpacity="0.35"
          strokeWidth="2"
          strokeDasharray="6 4"
        />
        {tingkat === 'ringan' && (
          <>
            <path
              d="M 16 42 L 264 42"
              stroke="#1F2937"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M 110 42 L 122 50 L 136 44 L 148 53"
              fill="none"
              stroke={meta.markerHex}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
        {tingkat === 'sedang' && (
          <path
            d="M 16 40 L 100 40 C 110 40, 114 55, 138 55 C 162 55, 166 40, 178 40 L 264 40"
            fill="none"
            stroke={meta.markerHex}
            strokeWidth="4"
            strokeLinecap="round"
          />
        )}
        {tingkat === 'berat' && (
          <path
            d="M 16 38 L 78 38 C 92 38, 96 60, 118 60 C 136 60, 144 46, 158 58 C 176 62, 188 38, 206 38 L 264 38"
            fill="none"
            stroke={meta.markerHex}
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        )}
      </svg>

      <div className="flex items-center justify-between text-xs text-[#4B5563]">
        <span className="font-semibold text-[#1F2937] truncate">
          {jenisKerusakan || 'Dokumentasi Lapangan'}
        </span>
        <span className={`font-semibold shrink-0 ${meta.textClass}`}>
          Tingkat {meta.label}
        </span>
      </div>
    </div>
  );
}
