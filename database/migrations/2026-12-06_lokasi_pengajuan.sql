-- Migrasi: lokasi penggunaan barang per pengajuan (revisi dosen) + view data peta admin.
-- Jalankan SEKALI di database yang sudah ada (database baru cukup memakai schema.sql terbaru).
-- Tidak menghapus data apa pun: pengajuan lama tetap punya lokasi NULL.
--
-- Jalankan migrasi ini SEBELUM backend versi baru ter-deploy: backend baru menyimpan kolom
-- nama_lokasi/latitude/longitude saat pengajuan dibuat.

SET search_path TO public;

BEGIN;

-- 1. Kolom lokasi (boleh NULL untuk data lama; aplikasi mewajibkannya untuk pengajuan baru)
ALTER TABLE pengajuan ADD COLUMN IF NOT EXISTS nama_lokasi VARCHAR(255);
ALTER TABLE pengajuan ADD COLUMN IF NOT EXISTS latitude    NUMERIC(9,6);
ALTER TABLE pengajuan ADD COLUMN IF NOT EXISTS longitude   NUMERIC(9,6);

ALTER TABLE pengajuan ADD CONSTRAINT chk_latitude
    CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90);
ALTER TABLE pengajuan ADD CONSTRAINT chk_longitude
    CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180);

-- 2. Buat ulang v_pengajuan_status. View ini memakai p.*, dan PostgreSQL menyimpan daftar kolomnya
--    saat view dibuat, jadi kolom baru tidak ikut tanpa dibuat ulang. v_kalender bergantung
--    padanya, jadi ikut dibuat ulang (isinya sama persis dengan schema.sql).
--    Sengaja tanpa CASCADE: kalau ada view lain di luar repo yang bergantung, migrasi gagal
--    dan seluruh transaksi dibatalkan, bukan diam-diam menghapus view itu.
DROP VIEW IF EXISTS v_kalender;
DROP VIEW IF EXISTS v_pengajuan_status;

CREATE VIEW v_pengajuan_status AS
SELECT p.*,
       CASE
           WHEN p.status = 'Menunggu' THEN 'Menunggu Verifikasi'
           WHEN p.status = 'Dipinjam' AND now_wib() > p.tgl_kembali
               THEN 'Terlambat'
           ELSE p.status
       END AS status_tampil,
       CASE
           WHEN p.status = 'Menunggu'
               THEN FLOOR(EXTRACT(EPOCH FROM (now_wib() - p.tgl_diajukan)) / 3600)::INT
       END AS jam_menunggu,
       CASE
           WHEN p.status = 'Menunggu'
            AND now_wib() - p.tgl_diajukan > INTERVAL '5 hours'
               THEN 1
           ELSE 0
       END AS peringatan_5_jam
  FROM pengajuan p;

CREATE VIEW v_kalender AS
SELECT 'Peminjaman'::TEXT AS jenis,
       p.id_pengajuan AS id_ref,
       p.nama_peminjam || ' - ' || p.nama_kegiatan AS judul,
       p.tgl_pinjam AS tgl_mulai,
       p.tgl_kembali AS tgl_selesai,
       v.status_tampil
  FROM v_pengajuan_status v
  JOIN pengajuan p ON p.id_pengajuan = v.id_pengajuan
 WHERE p.status IN ('Disetujui', 'Dipinjam', 'Dikembalikan')
UNION ALL
SELECT 'Agenda HMTI'::TEXT,
       a.id_agenda,
       a.nama_acara::TEXT,
       a.tgl_mulai + TIME '00:00:00',
       a.tgl_selesai + TIME '23:59:59',
       'Agenda'::TEXT
  FROM agenda_hmti a;

-- 3. Data peta admin: satu baris per pengajuan Disetujui/Dipinjam, dengan daftar nama barangnya.
--    Pengajuan lama tanpa lokasi tetap muncul dengan latitude/longitude NULL.
CREATE OR REPLACE VIEW v_peta_peminjaman AS
SELECT p.id_pengajuan,
       p.nama_peminjam,
       p.nama_kegiatan,
       p.tgl_pinjam,
       p.tgl_kembali,
       p.status,
       p.nama_lokasi,
       p.latitude,
       p.longitude,
       STRING_AGG(b.nama_barang, ', ' ORDER BY b.nama_barang) AS barang
  FROM pengajuan p
  JOIN detail_pengajuan d ON d.id_pengajuan = p.id_pengajuan
  JOIN barang b           ON b.id_barang    = d.id_barang
 WHERE p.status IN ('Disetujui', 'Dipinjam')
 GROUP BY p.id_pengajuan;

COMMIT;
