<?php
declare(strict_types=1);

require_once __DIR__ . '/../src/controllers/PengajuanController.php';
require_once __DIR__ . '/../src/controllers/AuthController.php';
require_once __DIR__ . '/../src/controllers/BarangController.php';
require_once __DIR__ . '/../src/controllers/PengembalianController.php';
require_once __DIR__ . '/../src/controllers/PenggunaController.php';
require_once __DIR__ . '/../src/controllers/LaporanController.php';
require_once __DIR__ . '/../src/controllers/AgendaController.php';

// GET /api/ping  -> cek server hidup + cek koneksi database
$router->get('/api/ping', function (): void {
    $database = 'terhubung';
    $detail   = null;

    try {
        db()->query('SELECT 1');
    } catch (Throwable $e) {
        $database = 'gagal terhubung';
        // alasan gagal hanya ditampilkan saat development
        if (env('APP_ENV') === 'development') {
            $detail = $e->getMessage();
        }
    }

    json_success([
        'server'   => 'SIMPARA API',
        'waktu'    => date('Y-m-d H:i:s'),
        'database' => $database,
    ], 'pong');
});

// Autentikasi
$router->get('/api/oki',            [AuthController::class, 'daftarOki']);
$router->post('/api/auth/register', [AuthController::class, 'register']);
$router->post('/api/auth/login',    [AuthController::class, 'login']);
$router->post('/api/auth/logout',   [AuthController::class, 'logout']);
$router->get('/api/auth/me',        [AuthController::class, 'me']);

// Barang.
// PENTING: rute yang spesifik (statistik, tersedia) harus DI ATAS rute {id},
// kalau tidak, "statistik" akan dibaca sebagai id barang.
$router->get('/api/kategori',         [BarangController::class, 'kategori']);
$router->get('/api/barang/statistik', [BarangController::class, 'statistik']);
$router->get('/api/barang/tersedia',  [BarangController::class, 'tersedia']);
$router->get('/api/barang',           [BarangController::class, 'index']);
$router->post('/api/barang',          [BarangController::class, 'store']);
$router->get('/api/barang/{id}/riwayat', [BarangController::class, 'riwayat']);
$router->get('/api/barang/{id}/peminjaman', [BarangController::class, 'peminjaman']);
$router->get('/api/barang/{id}/foto',    [BarangController::class, 'fotoTampil']);
$router->post('/api/barang/{id}/foto',   [BarangController::class, 'fotoUnggah']);
$router->delete('/api/barang/{id}/foto', [BarangController::class, 'fotoHapus']);
$router->get('/api/barang/{id}',      [BarangController::class, 'show']);
$router->put('/api/barang/{id}',      [BarangController::class, 'update']);
$router->delete('/api/barang/{id}',   [BarangController::class, 'destroy']);

// Agenda HMTI (publik: tanggal yang dikunci untuk acara internal)
$router->get('/api/agenda',         [AgendaController::class, 'index']);
$router->post('/api/agenda',        [AgendaController::class, 'store']);   // admin
$router->delete('/api/agenda/{id}', [AgendaController::class, 'destroy']); // admin

// Pengajuan
$router->post('/api/pengajuan',     [PengajuanController::class, 'store']);
$router->get('/api/pengajuan',      [PengajuanController::class, 'index']);
$router->get('/api/pengajuan/{id}', [PengajuanController::class, 'show']);

// Peta peminjaman (admin): lokasi pengajuan Disetujui/Dipinjam
$router->get('/api/peta-peminjaman', [PengajuanController::class, 'peta']);

// Verifikasi pengajuan
$router->post('/api/pengajuan/{id}/setujui', [PengajuanController::class, 'setujui']);
$router->post('/api/pengajuan/{id}/tolak',   [PengajuanController::class, 'tolak']);
$router->post('/api/pengajuan/{id}/serah-terima', [PengajuanController::class, 'serahTerima']);
$router->post('/api/pengajuan/{id}/batal',   [PengajuanController::class, 'batal']);
$router->post('/api/pengajuan/{id}/reset-pin', [PengajuanController::class, 'resetPin']);

// Pengembalian
$router->get('/api/pengembalian/dipinjam',        [PengembalianController::class, 'dipinjam']);
$router->get('/api/pengajuan/{id}/pengembalian',  [PengembalianController::class, 'show']);
$router->post('/api/pengajuan/{id}/pengembalian', [PengembalianController::class, 'store']);

// Kelola akun OKI (admin)
$router->get('/api/pengguna',                   [PenggunaController::class, 'index']);
$router->get('/api/pengguna/{id}',              [PenggunaController::class, 'show']);
$router->post('/api/pengguna/{id}/nonaktifkan', [PenggunaController::class, 'nonaktifkan']);
$router->post('/api/pengguna/{id}/aktifkan',    [PenggunaController::class, 'aktifkan']);

// Laporan (admin)
$router->get('/api/laporan/peminjaman',      [LaporanController::class, 'peminjaman']);
$router->get('/api/laporan/mingguan',        [LaporanController::class, 'mingguan']);
$router->get('/api/laporan/mingguan/detail', [LaporanController::class, 'mingguanDetail']);
$router->get('/api/laporan/ringkasan',       [LaporanController::class, 'ringkasan']);

$router->post('/api/auth/ubah-password', [AuthController::class, 'ubahPassword']);