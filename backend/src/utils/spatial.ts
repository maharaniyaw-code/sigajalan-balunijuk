import type { JenisPerkerasan, RuasJalanRecord, TingkatKerusakan } from '../types/index.js';

export function isValidLatitude(lat: unknown): lat is number {
  return typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90;
}

export function isValidLongitude(lng: unknown): lng is number {
  return typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180;
}

/**
 * Menghitung jarak Haversine dalam meter antara dua titik koordinat (lat, lng).
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Menghitung jarak terpendek dari titik ke segmen garis (koordinat lat/lng).
 */
function pointToSegmentMeters(
  pLat: number,
  pLng: number,
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number
): number {
  const dx = bLng - aLng;
  const dy = bLat - aLat;
  if (dx === 0 && dy === 0) {
    return haversineDistanceMeters(pLat, pLng, aLat, aLng);
  }
  const t = Math.max(0, Math.min(1, ((pLng - aLng) * dx + (pLat - aLat) * dy) / (dx * dx + dy * dy)));
  const projLat = aLat + t * dy;
  const projLng = aLng + t * dx;
  return haversineDistanceMeters(pLat, pLng, projLat, projLng);
}

/**
 * Menemukan ruas_jalan terdekat dari titik lokasi laporan berdasarkan geometri LINESTRING.
 */
export function findNearestRuas(
  latitude: number,
  longitude: number,
  ruasList: RuasJalanRecord[]
): { ruas: RuasJalanRecord | null; distanceMeters: number } {
  let bestRuas: RuasJalanRecord | null = null;
  let bestDist = Infinity;

  for (const ruas of ruasList) {
    const coords = ruas.coordinates;
    for (let i = 0; i < coords.length - 1; i++) {
      const dist = pointToSegmentMeters(
        latitude,
        longitude,
        coords[i][0],
        coords[i][1],
        coords[i + 1][0],
        coords[i + 1][1]
      );
      if (dist < bestDist) {
        bestDist = dist;
        bestRuas = ruas;
      }
    }
    if (coords.length === 1) {
      const dist = haversineDistanceMeters(latitude, longitude, coords[0][0], coords[0][1]);
      if (dist < bestDist) {
        bestDist = dist;
        bestRuas = ruas;
      }
    }
  }

  return { ruas: bestRuas, distanceMeters: Math.round(bestDist) };
}

/**
 * Skema klasifikasi tingkat kerusakan dan perhitungan skor prioritas (0-100)
 * berbasis bobot parameter kerusakan, estimasi luas terdampak, dan jenis perkerasan jalan.
 */
export function classifyDamageAndScore(params: {
  bobotKeparahan: number;
  estimasiLuasM2: number;
  jenisPerkerasan?: JenisPerkerasan | null;
}): { tingkat_kerusakan: TingkatKerusakan; skor_prioritas: number } {
  const bobot = Math.max(1, Math.min(10, Number(params.bobotKeparahan) || 3));
  const luas = Math.max(0, Number(params.estimasiLuasM2) || 0);

  const bobotScore = bobot * 7; // max 70
  const luasScore = Math.min(22, Math.round(luas * 7));
  let perkerasanScore = 6;
  switch (params.jenisPerkerasan) {
    case 'tanah_kerikil':
      perkerasanScore = 10;
      break;
    case 'aspal':
      perkerasanScore = 8;
      break;
    case 'beton':
      perkerasanScore = 6;
      break;
    case 'paving':
      perkerasanScore = 5;
      break;
    default:
      perkerasanScore = 6;
  }

  const skor_prioritas = Math.max(10, Math.min(100, bobotScore + luasScore + perkerasanScore));

  let tingkat_kerusakan: TingkatKerusakan = 'ringan';
  if (skor_prioritas >= 75) {
    tingkat_kerusakan = 'berat';
  } else if (skor_prioritas >= 45) {
    tingkat_kerusakan = 'sedang';
  }

  return { tingkat_kerusakan, skor_prioritas };
}

/**
 * Validasi URL foto agar aman dari skema berbahaya (javascript:, data:text/html, dll).
 */
export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
