import L from 'leaflet';
import { useEffect, useRef } from 'react';
import type { LaporanKerusakan, RuasJalan } from '../types';
import { PERKERASAN_META, STATUS_META, TINGKAT_META } from '../types';

interface SpatialMapProps {
  ruasList: RuasJalan[];
  laporanList: LaporanKerusakan[];
  selectedLaporanId?: number | null;
  onSelectLaporan?: (laporan: LaporanKerusakan) => void;
  pickMode?: boolean;
  pickedCoordinate?: [number, number] | null;
  onPickCoordinate?: (lat: number, lng: number) => void;
  extraPolyline?: [number, number][];
  heightClass?: string;
}

const BALUNIJUK_CENTER: [number, number] = [-2.0630, 106.0732];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function SpatialMap({
  ruasList,
  laporanList,
  selectedLaporanId,
  onSelectLaporan,
  pickMode = false,
  pickedCoordinate = null,
  onPickCoordinate,
  extraPolyline = [],
  heightClass = 'h-[540px]',
}: SpatialMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);
  const pickMarkerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: BALUNIJUK_CENTER,
      zoom: 16,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const group = L.layerGroup().addTo(map);

    mapRef.current = map;
    layersRef.current = group;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, []);

  // Handle click-to-pick coordinate
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (pickMode && onPickCoordinate) {
        onPickCoordinate(
          Number(e.latlng.lat.toFixed(7)),
          Number(e.latlng.lng.toFixed(7))
        );
      }
    };

    map.on('click', handleClick);
    if (containerRef.current) {
      containerRef.current.style.cursor = pickMode ? 'crosshair' : '';
    }

    return () => {
      map.off('click', handleClick);
    };
  }, [pickMode, onPickCoordinate]);

  // Render picked coordinate pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pickMarkerRef.current) {
      pickMarkerRef.current.remove();
      pickMarkerRef.current = null;
    }

    if (pickedCoordinate) {
      const icon = L.divIcon({
        className: 'sigajalan-marker',
        iconSize: [34, 34],
        iconAnchor: [17, 34],
        html: `
          <svg width="34" height="34" viewBox="0 0 34 34" xmlns="http://www.w3.org/2000/svg">
            <path d="M17 2C10.37 2 5 7.37 5 14c0 8.5 12 18 12 18s12-9.5 12-18c0-6.63-5.37-12-12-12z" fill="#D97706" stroke="#1F2937" stroke-width="2"/>
            <circle cx="17" cy="14" r="4.5" fill="#FFFDF7"/>
          </svg>
        `,
      });
      const marker = L.marker(pickedCoordinate, { icon }).addTo(map);
      pickMarkerRef.current = marker;
    }
  }, [pickedCoordinate]);

  // Render ruas_jalan LINESTRINGs and laporan_kerusakan POINTs
  useEffect(() => {
    const map = mapRef.current;
    const group = layersRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // 1. Render LINESTRING ruas_jalan
    for (const ruas of ruasList) {
      if (!ruas.coordinates || ruas.coordinates.length < 2) continue;
      const pMeta = PERKERASAN_META[ruas.jenis_perkerasan] || PERKERASAN_META.aspal;
      const line = L.polyline(ruas.coordinates, {
        color: pMeta.colorHex,
        weight: 6,
        opacity: 0.85,
        dashArray: pMeta.dashArray,
      });

      const popupHtml = `
        <div style="min-width:210px;font-family:'Plus Jakarta Sans',sans-serif;">
          <div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#92400E;font-weight:600;">
            ${escapeHtml(ruas.kode_ruas)}
          </div>
          <div style="font-weight:700;font-size:15px;color:#1F2937;margin-top:2px;">
            ${escapeHtml(ruas.nama_jalan)}
          </div>
          <div style="font-size:12px;color:#4B5563;margin-top:6px;">
            Perkerasan: <strong>${escapeHtml(pMeta.label)}</strong><br/>
            Dimensi: ${ruas.panjang_meter ?? '-'} m × ${ruas.lebar_meter ?? '-'} m<br/>
            Laporan aktif: <strong>${ruas.laporan_aktif ?? 0}</strong>
          </div>
        </div>
      `;
      line.bindPopup(popupHtml);
      line.addTo(group);
    }

    // Optional preview polyline (for Admin Add Road form)
    if (extraPolyline.length >= 2) {
      L.polyline(extraPolyline, {
        color: '#D97706',
        weight: 6,
        dashArray: '6 4',
      }).addTo(group);
    }

    // 2. Render POINT laporan_kerusakan
    for (const laporan of laporanList) {
      const tMeta = TINGKAT_META[laporan.tingkat_kerusakan];
      const sMeta = STATUS_META[laporan.status_penanganan];
      const isSelected = laporan.laporan_id === selectedLaporanId;
      const size = isSelected ? 38 : 30;

      const icon = L.divIcon({
        className: 'sigajalan-marker',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `
          <div style="
            width:${size}px;
            height:${size}px;
            border-radius:9999px;
            background:${tMeta.markerHex};
            border:${isSelected ? '3px solid #1F2937' : '2.5px solid #FFFDF7'};
            box-shadow:0 3px 10px rgba(31,41,55,0.28);
            display:flex;
            align-items:center;
            justify-content:center;
            color:#FFFFFF;
            font-family:'JetBrains Mono',monospace;
            font-size:${isSelected ? '12px' : '11px'};
            font-weight:700;
          ">${laporan.skor_prioritas}</div>
        `,
      });

      const marker = L.marker([laporan.latitude, laporan.longitude], { icon });
      marker.bindTooltip(
        `<div style="font-size:12px;"><strong>${escapeHtml(laporan.judul_laporan)}</strong><br/>${escapeHtml(tMeta.label)} · Skor ${laporan.skor_prioritas} · ${escapeHtml(sMeta.label)}</div>`,
        { direction: 'top', offset: [0, -12] }
      );
      marker.on('click', () => {
        if (onSelectLaporan && !pickMode) {
          onSelectLaporan(laporan);
        }
      });
      marker.addTo(group);
    }
  }, [ruasList, laporanList, selectedLaporanId, onSelectLaporan, pickMode, extraPolyline]);

  // Pan cleanly when user selects a report
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedLaporanId) return;
    const found = laporanList.find((l) => l.laporan_id === selectedLaporanId);
    if (found) {
      map.panTo([found.latitude, found.longitude], { animate: true });
    }
  }, [selectedLaporanId, laporanList]);

  return (
    <div className={`relative w-full overflow-hidden rounded-xl border border-[#E7DEC3] ${heightClass}`}>
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
