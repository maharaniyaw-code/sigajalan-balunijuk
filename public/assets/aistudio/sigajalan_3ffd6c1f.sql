-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: localhost:3306
-- Generation Time: Dec 03, 2026 at 09:08 AM
-- Server version: 8.4.3
-- PHP Version: 8.3.30

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `sigajalan`
--

-- --------------------------------------------------------

--
-- Table structure for table `kategori_kerusakan`
--

CREATE TABLE `kategori_kerusakan` (
  `kategori_id` int NOT NULL,
  `jenis_kerusakan` varchar(100) NOT NULL,
  `bobot_keparahan` int NOT NULL,
  `deskripsi_parameter` text
) ;

--
-- Dumping data for table `kategori_kerusakan`
--

INSERT INTO `kategori_kerusakan` (`kategori_id`, `jenis_kerusakan`, `bobot_keparahan`, `deskripsi_parameter`) VALUES
(1, 'Retak Permukaan', 3, 'Retak rambut atau retak memanjang lebar < 3 mm, belum mengganggu struktur jalan.'),
(2, 'Lubang (Pothole)', 7, 'Lubang pada perkerasan jalan dengan kedalaman 5–10 cm atau diameter > 30 cm.'),
(3, 'Amblas & Bergelombang', 9, 'Penurunan lapisan jalan atau deformasi berat yang membahayakan kendaraan roda dua dan empat.');

-- --------------------------------------------------------

--
-- Table structure for table `laporan_kerusakan`
--

CREATE TABLE `laporan_kerusakan` (
  `laporan_id` int NOT NULL,
  `user_id` int NOT NULL,
  `ruas_id` int DEFAULT NULL,
  `kategori_id` int NOT NULL,
  `judul_laporan` varchar(150) NOT NULL,
  `deskripsi` text,
  `foto_url` varchar(255) NOT NULL,
  `lokasi_titik` point NOT NULL SRID 4326,
  `estimasi_luas_m2` decimal(6,2) DEFAULT '0.00',
  `tingkat_kerusakan` enum('ringan','sedang','berat') NOT NULL,
  `skor_prioritas` int DEFAULT '0',
  `status_penanganan` enum('menunggu_verifikasi','terverifikasi','dalam_perbaikan','selesai','ditolak') DEFAULT 'menunggu_verifikasi',
  `tanggal_lapor` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `laporan_kerusakan`
--

INSERT INTO `laporan_kerusakan` (`laporan_id`, `user_id`, `ruas_id`, `kategori_id`, `judul_laporan`, `deskripsi`, `foto_url`, `lokasi_titik`, `estimasi_luas_m2`, `tingkat_kerusakan`, `skor_prioritas`, `status_penanganan`, `tanggal_lapor`) VALUES
(8, 2, 1, 2, 'Lubang di Jalan Raya Desa Balunijuk', 'Terdapat lubang cukup dalam pada jalur kendaraan di Jalan Raya Desa Balunijuk.', 'https://contoh-storage.local/sigajalan/jalan-raya-balunijuk.jpg', 0xe61000000101000000ecf6a1c3e5845a4024d92ae1f67f00c0, 1.80, 'sedang', 70, 'terverifikasi', '2026-12-03 08:55:11'),
(9, 2, 2, 1, 'Retak permukaan di Gg. Manggis', 'Permukaan jalan mengalami retak memanjang di area Gg. Manggis.', 'https://contoh-storage.local/sigajalan/gg-manggis.jpg', 0xe61000000101000000a191bf8cd0845a40ddf5b95f4d8100c0, 0.90, 'ringan', 30, 'menunggu_verifikasi', '2026-12-03 08:55:11'),
(10, 3, 3, 2, 'Kerusakan paving di Gg. Bali Garden', 'Beberapa blok paving lepas dan berlubang di Gg. Bali Garden.', 'https://contoh-storage.local/sigajalan/gg-bali-garden.jpg', 0xe610000001010000002c913fbf2c855a40dac16653947e00c0, 1.40, 'sedang', 65, 'menunggu_verifikasi', '2026-12-03 08:55:11'),
(11, 3, 4, 1, 'Retak jalan di Gg. Nanas', 'Retakan pada badan jalan di sekitar Gg. Nanas.', 'https://contoh-storage.local/sigajalan/gg-nanas.jpg', 0xe6100000010100000063c50934f6845a409f24c33d0c8000c0, 0.75, 'ringan', 25, 'menunggu_verifikasi', '2026-12-03 08:55:11'),
(12, 2, 5, 2, 'Lubang jalan di Gg. Lengkeng', 'Terdapat lubang yang tergenang air saat hujan di Gg. Lengkeng.', 'https://contoh-storage.local/sigajalan/gg-lengkeng.jpg', 0xe61000000101000000f62e7f7b8c845a4000c72a7de98200c0, 1.50, 'sedang', 72, 'terverifikasi', '2026-12-03 08:55:11'),
(13, 3, 6, 3, 'Jalan amblas & berlubang di Gg. Bukit 1', 'Kondisi badan jalan amblas dan bergelombang cukup parah di Gg. Bukit 1.', 'https://contoh-storage.local/sigajalan/gg-bukit-1.jpg', 0xe6100000010100000045b17c0747845a40474ab9a2018200c0, 3.20, 'berat', 90, 'dalam_perbaikan', '2026-12-03 08:55:11'),
(14, 2, 7, 3, 'Kerusakan berat di Gg. Bukit 3', 'Permukaan jalan tidak rata dan berlubang besar di Gg. Bukit 3.', 'https://contoh-storage.local/sigajalan/gg-bukit-3.jpg', 0xe61000000101000000678df2141b845a409583e88a4b8400c0, 2.80, 'berat', 88, 'menunggu_verifikasi', '2026-12-03 08:55:11');

-- --------------------------------------------------------

--
-- Table structure for table `log_penanganan`
--

CREATE TABLE `log_penanganan` (
  `log_id` int NOT NULL,
  `laporan_id` int NOT NULL,
  `petugas_id` int NOT NULL,
  `status_sebelumnya` varchar(50) DEFAULT NULL,
  `status_baru` varchar(50) NOT NULL,
  `catatan_tindakan` text,
  `foto_progres_url` varchar(255) DEFAULT NULL,
  `waktu_update` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `log_penanganan`
--

INSERT INTO `log_penanganan` (`log_id`, `laporan_id`, `petugas_id`, `status_sebelumnya`, `status_baru`, `catatan_tindakan`, `foto_progres_url`, `waktu_update`) VALUES
(10, 8, 1, 'menunggu_verifikasi', 'terverifikasi', 'Sudah dicek admin di Jalan Raya Desa Balunijuk dan masuk daftar prioritas penanganan.', 'https://contoh-storage.local/sigajalan/progres-1.jpg', '2026-12-03 09:00:20'),
(11, 12, 1, 'menunggu_verifikasi', 'terverifikasi', 'Lokasi lubang di Gg. Lengkeng terkonfirmasi dan dijadwalkan untuk penimbunan.', 'https://contoh-storage.local/sigajalan/progres-5.jpg', '2026-12-03 09:00:20'),
(12, 13, 1, 'terverifikasi', 'dalam_perbaikan', 'Proses perataan dan pengerasan awal sedang berjalan di Gg. Bukit 1.', 'https://contoh-storage.local/sigajalan/progres-6.jpg', '2026-12-03 09:00:20');

-- --------------------------------------------------------

--
-- Table structure for table `ruas_jalan`
--

CREATE TABLE `ruas_jalan` (
  `ruas_id` int NOT NULL,
  `kode_ruas` varchar(20) NOT NULL,
  `nama_jalan` varchar(150) NOT NULL,
  `dusun_lingkungan` varchar(100) DEFAULT NULL,
  `jenis_perkerasan` enum('aspal','beton','paving','tanah_kerikil') NOT NULL,
  `panjang_meter` decimal(10,2) DEFAULT NULL,
  `lebar_meter` decimal(5,2) DEFAULT NULL,
  `geom` linestring NOT NULL SRID 4326
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `ruas_jalan`
--

INSERT INTO `ruas_jalan` (`ruas_id`, `kode_ruas`, `nama_jalan`, `dusun_lingkungan`, `jenis_perkerasan`, `panjang_meter`, `lebar_meter`, `geom`) VALUES
(1, 'BLJ-001', 'Jalan Raya Desa Balunijuk', 'Desa Balunijuk', 'aspal', 120.00, 6.00, 0xe6100000010200000002000000ecf6a1c3e5845a4024d92ae1f67f00c064e0c8f4ed845a4024d92ae1f67f00c0),
(2, 'BLJ-002', 'Gg. Manggis', 'Desa Balunijuk', 'aspal', 85.00, 3.50, 0xe6100000010200000002000000a191bf8cd0845a40ddf5b95f4d8100c0684c781ad7845a40ddf5b95f4d8100c0),
(3, 'BLJ-003', 'Gg. Bali Garden', 'Desa Balunijuk', 'paving', 95.00, 4.00, 0xe61000000102000000020000002c913fbf2c855a40dac16653947e00c0f34bf84c33855a40dac16653947e00c0),
(4, 'BLJ-004', 'Gg. Nanas', 'Desa Balunijuk', 'aspal', 80.00, 3.50, 0xe610000001020000000200000063c50934f6845a409f24c33d0c8000c02a80c2c1fc845a409f24c33d0c8000c0),
(5, 'BLJ-005', 'Gg. Lengkeng', 'Desa Balunijuk', 'aspal', 90.00, 3.50, 0xe6100000010200000002000000f62e7f7b8c845a4000c72a7de98200c0bde9370993845a4000c72a7de98200c0),
(6, 'BLJ-006', 'Gg. Bukit 1', 'Desa Balunijuk', 'tanah_kerikil', 110.00, 4.00, 0xe610000001020000000200000045b17c0747845a40474ab9a2018200c00c6c35954d845a40474ab9a2018200c0),
(7, 'BLJ-007', 'Gg. Bukit 3', 'Desa Balunijuk', 'tanah_kerikil', 105.00, 4.00, 0xe6100000010200000002000000678df2141b845a409583e88a4b8400c02e48aba221845a409583e88a4b8400c0);

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `user_id` int NOT NULL,
  `nama_lengkap` varchar(100) NOT NULL,
  `email` varchar(100) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `no_hp` varchar(20) DEFAULT NULL,
  `peran` enum('admin','warga') NOT NULL DEFAULT 'warga',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`user_id`, `nama_lengkap`, `email`, `password_hash`, `no_hp`, `peran`, `created_at`) VALUES
(1, 'Admin Desa Balunijuk', 'admin.balunijuk@sigajalan.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '081278001001', 'admin', '2026-12-03 08:46:34'),
(2, 'Warga Balunijuk 1', 'warga1.balunijuk@sigajalan.id', '$2y$10$TKh8H1.PfQx37YgCzwiKb.KjNyWgaHb9cbcoQgdIVFlYg7B77UdFm', '081367002002', 'warga', '2026-12-03 08:46:34'),
(3, 'Warga Balunijuk 2', 'warga2.balunijuk@sigajalan.id', '$2y$10$eImiTXuWVxfM37uY4JANjQ==', '085268003003', 'warga', '2026-12-03 08:46:34');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `kategori_kerusakan`
--
ALTER TABLE `kategori_kerusakan`
  ADD PRIMARY KEY (`kategori_id`);

--
-- Indexes for table `laporan_kerusakan`
--
ALTER TABLE `laporan_kerusakan`
  ADD PRIMARY KEY (`laporan_id`),
  ADD SPATIAL KEY `idx_laporan_titik` (`lokasi_titik`),
  ADD KEY `fk_laporan_user` (`user_id`),
  ADD KEY `fk_laporan_ruas` (`ruas_id`),
  ADD KEY `fk_laporan_kategori` (`kategori_id`);

--
-- Indexes for table `log_penanganan`
--
ALTER TABLE `log_penanganan`
  ADD PRIMARY KEY (`log_id`),
  ADD KEY `fk_log_laporan` (`laporan_id`),
  ADD KEY `fk_log_petugas` (`petugas_id`);

--
-- Indexes for table `ruas_jalan`
--
ALTER TABLE `ruas_jalan`
  ADD PRIMARY KEY (`ruas_id`),
  ADD UNIQUE KEY `kode_ruas` (`kode_ruas`),
  ADD SPATIAL KEY `idx_ruas_geom` (`geom`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`user_id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `kategori_kerusakan`
--
ALTER TABLE `kategori_kerusakan`
  MODIFY `kategori_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `laporan_kerusakan`
--
ALTER TABLE `laporan_kerusakan`
  MODIFY `laporan_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=15;

--
-- AUTO_INCREMENT for table `log_penanganan`
--
ALTER TABLE `log_penanganan`
  MODIFY `log_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=13;

--
-- AUTO_INCREMENT for table `ruas_jalan`
--
ALTER TABLE `ruas_jalan`
  MODIFY `ruas_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `user_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `laporan_kerusakan`
--
ALTER TABLE `laporan_kerusakan`
  ADD CONSTRAINT `fk_laporan_kategori` FOREIGN KEY (`kategori_id`) REFERENCES `kategori_kerusakan` (`kategori_id`) ON DELETE RESTRICT,
  ADD CONSTRAINT `fk_laporan_ruas` FOREIGN KEY (`ruas_id`) REFERENCES `ruas_jalan` (`ruas_id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_laporan_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints for table `log_penanganan`
--
ALTER TABLE `log_penanganan`
  ADD CONSTRAINT `fk_log_laporan` FOREIGN KEY (`laporan_id`) REFERENCES `laporan_kerusakan` (`laporan_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_log_petugas` FOREIGN KEY (`petugas_id`) REFERENCES `users` (`user_id`) ON DELETE RESTRICT;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
