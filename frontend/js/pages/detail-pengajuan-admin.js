const user = requireLogin('admin');
renderSidebar('admin', 'Pengajuan');
renderTopbar(user);

const id = Number(new URLSearchParams(location.search).get('id'));
const box = document.getElementById('detail');
const aksi = document.getElementById('aksi');

const info = (label, isi, penuh) => `
  <div class="info${penuh ? ' full' : ''}"><small class="info-label">${label}</small><b>${isi}</b></div>`;

// Tombol lanjutan sesuai tahap (sama dengan Daftar Pengajuan): tiap tahap diproses di halamannya
function tombolAksi(p) {
    const s = p.status_tampil;
    if (s === 'Menunggu Verifikasi') return '<a href="verifikasi.html" class="btn btn-green">Verifikasi</a>';
    if (s === 'Disetujui') return '<a href="pengembalian.html" class="btn btn-yellow">Serahkan</a>';
    if (s === 'Dipinjam' || s === 'Terlambat') return `<a href="form-kondisi.html?id=${p.id_pengajuan}" class="btn btn-yellow">Terima Kembali</a>`;
    return '';
}

function tampilkan(p) {
    document.getElementById('statusBadge').innerHTML = badge(p.status_tampil);

    const daftarItem = p.barang.map(it => `
      <li class="item-thumb">
        ${thumbBarang(it)}
        <div><b>${esc(it.nama_barang)} ×${it.jumlah}</b><small>${esc(it.kode_barang || '')}</small></div>
      </li>`).join('');

    box.innerHTML = `
    <div class="detail-info">
      <div class="info full"><small class="info-label">Barang yang Dipinjam</small><ul class="item-list">${daftarItem}</ul></div>
      ${info('Peminjam', esc(p.nama_peminjam))}
      ${info('NIM', esc(p.nim || '-'))}
      ${info('OKI', esc(p.nama_oki || '-'))}
      ${info('No HP', esc(p.no_hp_peminjam || '-'))}
      ${info('Nama Kegiatan', esc(p.nama_kegiatan || '-'))}
      ${info('Diajukan Pada', p.tanggal_diajukan ? formatTanggalJam(p.tanggal_diajukan) : '-')}
      ${info('Tanggal Pinjam', formatTanggalJam(p.tanggal_pinjam))}
      ${info('Tanggal Kembali', formatTanggalJam(p.tanggal_kembali))}
      ${p.tanggal_kembali_aktual ? info('Dikembalikan Pada', formatTanggalJam(p.tanggal_kembali_aktual)) : ''}
      ${p.diverifikasi_oleh ? info(p.status === 'Ditolak' ? 'Ditolak Oleh' : 'Diverifikasi Oleh', esc(p.diverifikasi_oleh)) : ''}
      ${p.alasan_penolakan ? info('Alasan Penolakan', esc(p.alasan_penolakan), true) : ''}
      ${info('Keperluan', esc(p.keperluan || '-'), true)}
      <div class="info full"><small class="info-label">Lokasi Penggunaan</small>${htmlLokasi(p)}</div>
    </div>`;

    // Peta kecil (data lama tanpa lokasi -> "Lokasi belum diisi", tanpa peta)
    pasangPetaLokasi(p);
    aksi.innerHTML = tombolAksi(p);
}

async function muat() {
    if (!id) {
        box.innerHTML = '<p>Pengajuan tidak ditemukan.</p>';
        return;
    }
    box.innerHTML = '<p>Memuat detail pengajuan...</p>';
    try {
        tampilkan(await apiGet(`/api/pengajuan/${id}`));
    } catch (e) {
        box.innerHTML = `<p>${esc(e.status === 404 ? 'Pengajuan tidak ditemukan.' : e.message)}</p>`;
    }
}

muat();
