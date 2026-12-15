<?php
declare(strict_types=1);

class AgendaController
{
    // GET /api/agenda
    // PUBLIK (tanpa login): agenda internal HMTI yang akan datang / sedang berlangsung.
    // Sengaja membaca tabel agenda_hmti langsung, BUKAN view v_kalender:
    // v_kalender berisi nama peminjam, tidak boleh dilihat tamu.
    public static function index(array $params = []): void
    {
        $stmt = db()->query(
            'SELECT id_agenda, nama_acara AS nama_agenda, tgl_mulai AS tanggal_mulai,
                    tgl_selesai AS tanggal_selesai, keterangan
             FROM agenda_hmti
             WHERE tgl_selesai >= now_wib()::DATE
             ORDER BY tgl_mulai, id_agenda'
        );
        json_success($stmt->fetchAll());
    }

    // POST /api/agenda  (admin)
    // Body JSON: { "nama_agenda", "tanggal_mulai": "YYYY-MM-DD", "tanggal_selesai": "YYYY-MM-DD", "keterangan" }
    // Pola sama dengan BarangController::store: requireAdmin -> validasi (422 + errors per kolom) -> INSERT -> 201.
    public static function store(array $params = []): void
    {
        $admin = requireAdmin();
        $data  = self::validasi(get_json_body());

        $stmt = db()->prepare(
            'INSERT INTO agenda_hmti (nama_acara, tgl_mulai, tgl_selesai, keterangan, id_admin)
             VALUES (:nama, CAST(:mulai AS DATE), CAST(:selesai AS DATE), :keterangan, CAST(:admin AS INT))
             RETURNING id_agenda'
        );
        $stmt->execute($data + ['admin' => $admin['id']]);
        $id = (int)$stmt->fetchColumn();

        // Pengajuan aktif yang tanggalnya menabrak agenda baru (rumus sama dengan fn_tanggal_terkunci).
        // Agenda tetap disimpan; angka ini hanya untuk peringatan di layar admin.
        // Catatan: yang masih Menunggu akan ditolak saat disetujui; yang sudah Disetujui/Dipinjam tidak dicek ulang.
        $stmt = db()->prepare(
            "SELECT COUNT(*) FROM pengajuan
             WHERE status IN ('Menunggu', 'Disetujui', 'Dipinjam')
               AND tgl_pinjam::DATE <= CAST(:selesai AS DATE)
               AND tgl_kembali::DATE >= CAST(:mulai AS DATE)"
        );
        $stmt->execute(['mulai' => $data['mulai'], 'selesai' => $data['selesai']]);
        $bentrok = (int)$stmt->fetchColumn();

        json_success([
            'id_agenda'         => $id,
            'nama_agenda'       => $data['nama'],
            'tanggal_mulai'     => $data['mulai'],
            'tanggal_selesai'   => $data['selesai'],
            'keterangan'        => $data['keterangan'],
            'pengajuan_bentrok' => $bentrok,
        ], 'Agenda HMTI berhasil ditambahkan', 201);
    }

    // DELETE /api/agenda/{id}  (admin)
    // Pola sama dengan BarangController::destroy: requireAdmin -> parse_id -> DELETE -> 404 kalau tidak ada.
    public static function destroy(array $params): void
    {
        requireAdmin();
        $id = parse_id($params['id'] ?? '', 'agenda');

        $stmt = db()->prepare('DELETE FROM agenda_hmti WHERE id_agenda = :id');
        $stmt->execute(['id' => $id]);

        if ($stmt->rowCount() === 0) {
            json_error('Agenda tidak ditemukan', 404);
        }
        json_success(null, 'Agenda HMTI berhasil dihapus');
    }

    // ---------- fungsi bantu ----------

    // Validasi body tambah agenda; hasilnya siap dipakai sebagai parameter query
    private static function validasi(array $body): array
    {
        $nama       = trim((string)($body['nama_agenda'] ?? ''));
        $mulai      = self::tanggal($body['tanggal_mulai'] ?? '');
        $selesai    = self::tanggal($body['tanggal_selesai'] ?? '');
        $keterangan = trim((string)($body['keterangan'] ?? ''));

        $errors = [];
        if ($nama === '' || mb_strlen($nama) > 150) $errors['nama_agenda']     = 'Judul agenda wajib diisi (maks. 150 karakter)';
        if ($mulai === null)                        $errors['tanggal_mulai']   = 'Tanggal mulai wajib diisi (format YYYY-MM-DD)';
        if ($selesai === null)                      $errors['tanggal_selesai'] = 'Tanggal selesai wajib diisi (format YYYY-MM-DD)';
        if ($mulai !== null && $selesai !== null && $selesai < $mulai) {
            $errors['tanggal_selesai'] = 'Tanggal selesai tidak boleh sebelum tanggal mulai';
        }
        if (mb_strlen($keterangan) > 255)           $errors['keterangan']      = 'Keterangan maks. 255 karakter';

        if ($errors) {
            json_error('Data tidak valid', 422, $errors);
        }

        return [
            'nama'       => $nama,
            'mulai'      => $mulai,
            'selesai'    => $selesai,
            'keterangan' => $keterangan === '' ? null : $keterangan,
        ];
    }

    // Tanggal YYYY-MM-DD yang benar-benar ada (2026-02-31 ditolak); null kalau salah
    private static function tanggal(mixed $nilai): ?string
    {
        $nilai = trim((string)$nilai);
        $dt    = DateTime::createFromFormat('!Y-m-d', $nilai);
        return ($dt !== false && $dt->format('Y-m-d') === $nilai) ? $nilai : null;
    }
}
