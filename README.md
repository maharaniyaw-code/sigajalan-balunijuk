# SIGAjalan — Sistem Informasi Geografis Kerusakan Jalan Desa Balunijuk

Aplikasi web pelaporan dan pemantauan kerusakan infrastruktur jalan partisipatif di kawasan **Desa Balunijuk** berbasis data spasial **MySQL 8 (SRID 4326)**.

## Struktur Folder Terpisah

- `/backend` — REST API **Express.js** + koneksi **MySQL 8** (`mysql2`) mendukung `POINT` & `LINESTRING` (`SRID 4326`, urutan koordinat `latitude longitude`).
- `/frontend` — Antarmuka **React + Vite + Tailwind CSS + Leaflet** bernuansa krim kuning.

## Menjalankan Sebagai Dua Aplikasi Terpisah (Lokal / Laragon)

1. Impor basis data MySQL `public/assets/aistudio/sigajalan_3ffd6c1f.sql` ke database bernama `sigajalan` melalui **phpMyAdmin** di Laragon.
2. **Terminal 1 (Back-end Express API — port 5000):**
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npm run dev
   ```
3. **Terminal 2 (Front-end React Vite — port 5173):**
   ```bash
   cd frontend
   cp .env.example .env
   npm install
   npm run dev
   ```
4. Buka `http://localhost:5173` di peramban.
