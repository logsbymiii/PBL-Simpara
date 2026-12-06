const user = requireLogin('peminjam');
renderSidebar('peminjam', 'Riwayat');
renderTopbar(user);

const box = document.getElementById('detail');
const tracking = document.getElementById('tracking');
const aksi = document.getElementById('aksi');

const info = (label, isi, penuh) => `
  <div class="info${penuh ? ' full' : ''}"><small class="info-label">${label}</small><b>${isi}</b></div>`;

// Format informasi tanggal dan petugas pada timeline
const timelineMeta = (tanggal, petugas, label) => `
    <div class="timeline-meta">
        ${tanggal ? formatTanggalJam(tanggal) : 'Tanggal belum tercatat'}
        <br>
        ${label}: ${petugas || 'Belum tercatat'}
    </div>`;


// Membuat timeline berdasarkan status pengajuan
const buatTimeline = (p) => {
    const ditolak = p.status_tampil === 'Ditolak';
    const dibatalkan = p.status_tampil === 'Dibatalkan';
    const berhenti = ditolak || dibatalkan;   // alur berhenti di tahap kedua

    const diajukan = { judul: 'Diajukan', tanggal: p.tanggal_diajukan, petugas: p.nama_peminjam, label: 'Diajukan oleh' };

    const tahapan = ditolak
        ? [
            diajukan,
            { judul: 'Ditolak', tanggal: p.tanggal_verifikasi, petugas: p.diverifikasi_oleh, label: 'Ditolak oleh' },
            { judul: 'Dipinjam' },
            { judul: 'Dikembalikan' }
        ]
        : dibatalkan
        ? [
            diajukan,
            { judul: 'Dibatalkan', tanggal: null, petugas: p.nama_peminjam, label: 'Dibatalkan oleh' },
            { judul: 'Dipinjam' },
            { judul: 'Dikembalikan' }
        ]
        : [
            diajukan,
            { judul: 'Disetujui', tanggal: p.tanggal_verifikasi, petugas: p.diverifikasi_oleh, label: 'Disetujui oleh' },
            { judul: 'Dipinjam', tanggal: p.tanggal_serah_terima, petugas: p.diserahkan_oleh, label: 'Diserahkan oleh' },
            { judul: 'Dikembalikan', tanggal: p.tanggal_kembali_aktual, petugas: p.diterima_oleh, label: 'Diterima oleh' }
        ];

    const statusIndex = {
        'Menunggu Verifikasi': 0,
        'Disetujui': 1,
        'Dipinjam': 2,
        'Terlambat': 2,
        'Dikembalikan': 4      // semua tahap selesai
    };

    const tahapAktif = statusIndex[p.status_tampil] ?? 0;

    return `
        <div class="timeline">
            ${tahapan.map((t, i) => {
                let kelas = 'pending';
                let ikon = '<i class="bi bi-circle"></i>';

                if (berhenti && i === 0) {
                    kelas = 'completed';
                    ikon = '<i class="bi bi-check-lg"></i>';
                } else if (berhenti && i === 1) {
                    kelas = 'rejected';
                    ikon = '<i class="bi bi-x-lg"></i>';
                } else if (!berhenti && i < tahapAktif) {
                    kelas = 'completed';
                    ikon = '<i class="bi bi-check-lg"></i>';
                } else if (!berhenti && i === tahapAktif) {
                    kelas = 'current';
                    ikon = '<i class="bi bi-clock"></i>';
                }

                const sudahDilakukan = kelas !== 'pending';

                return `
                    <div class="timeline-item ${kelas}">
                        <div class="timeline-marker">${ikon}</div>
                        <div class="timeline-content">
                            <div class="timeline-title">${t.judul}</div>
                            ${sudahDilakukan
                                ? timelineMeta(t.tanggal, t.petugas, t.label)
                                : '<div class="timeline-meta">Belum dilakukan</div>'
                            }
                        </div>
                    </div>`;
            }).join('')}
        </div>
        ${ditolak ? `
            <div class="timeline-reason">
                  <b>Alasan Penolakan:</b><br>
                  ${esc(p.alasan_penolakan) || 'Tidak ada alasan yang dicatat.'}
            </div>
        ` : ''}
    `;
};


function tampilkanDetail(p, kondisiBarang) {
    document.getElementById('statusBadge').innerHTML = badge(p.status_tampil);

    // Kondisi & catatan per barang hanya ada setelah barang dikembalikan.
    // Tiap barang diberi thumbnail foto (fallback file statis -> ikon, lihat thumbBarang di dummy.js).
    const daftarItem = p.barang.map(it => {
        const k = kondisiBarang[it.id_barang] || {};
        return `
      <li class="item-thumb">
        ${thumbBarang(it)}
        <div>
          <b>${esc(it.nama_barang)} ×${it.jumlah}</b>
          ${k.kondisi_kembali ? `<span class="kondisi ${k.kondisi_kembali === 'Baik' ? 'baik' : 'rusak'}">${esc(k.kondisi_kembali)}</span>` : ''}
          ${k.catatan ? `<small>${esc(k.catatan)}</small>` : ''}
        </div>
      </li>`;
    }).join('');

    // Gambar besar di kiri: foto barang pertama yang punya foto (klik = modal foto penuh), kalau tidak ada -> ikon
    const utama = p.barang.find(it => fotoBarang(it));

    // Lokasi penggunaan: pengajuan lama belum punya lokasi (null) -> tulisan saja, tanpa peta
    const adaTitik = Number.isFinite(p.latitude) && Number.isFinite(p.longitude);
    const lokasi = adaTitik || p.nama_lokasi
        ? `<b>${esc(p.nama_lokasi || 'Titik di peta')}</b>
           ${adaTitik ? `<div class="peta peta-kecil" id="petaDetail" aria-label="Peta lokasi penggunaan"></div>
           <a class="link-peta" href="https://www.openstreetmap.org/?mlat=${p.latitude}&amp;mlon=${p.longitude}#map=17/${p.latitude}/${p.longitude}"
              target="_blank" rel="noopener">Buka di OpenStreetMap <i class="bi bi-box-arrow-up-right"></i></a>` : ''}`
        : '<b class="lokasi-kosong">Lokasi belum diisi</b>';

    box.innerHTML = `
    <div class="detail-card">
      ${utama
        ? `<button type="button" class="img ada-foto" id="thumbFoto" aria-label="Lihat foto barang ${esc(utama.nama_barang)}">
             <img ${atributFoto(utama)} alt="${esc(utama.nama_barang)}" loading="lazy">
           </button>`
        : `<div class="img">${ikonBarang(p.barang[0] || null)}</div>`}
      <div class="detail-info">
        <div class="info"><small class="info-label">Barang yang Dipinjam</small><ul class="item-list">${daftarItem}</ul></div>
        ${info('Peminjam', esc(p.nama_peminjam))}
        ${info('NIM', esc(p.nim || '-'))}
        ${info('OKI', esc(p.nama_oki || '-'))}
        ${info('Nama Kegiatan', esc(p.nama_kegiatan || '-'))}
        ${info('Tanggal Pinjam', formatTanggalJam(p.tanggal_pinjam))}
        ${info('Tanggal Kembali', formatTanggalJam(p.tanggal_kembali))}
        ${p.tanggal_kembali_aktual ? info('Dikembalikan Pada', formatTanggalJam(p.tanggal_kembali_aktual)) : ''}
        ${info('Diajukan Pada', p.tanggal_diajukan ? formatTanggal(p.tanggal_diajukan) : '-')}
        ${info('Keperluan', esc(p.keperluan || '-'), true)}
        <div class="info full"><small class="info-label">Lokasi Penggunaan</small>${lokasi}</div>
      </div>
    </div>`;

    if (adaTitik) petaStatis(document.getElementById('petaDetail'), p.latitude, p.longitude, p.nama_lokasi || 'Lokasi penggunaan');

    // Foto utama: klik -> modal; gagal dimuat (proxy dan file statis) -> kembali ke ikon
    if (utama) {
        const thumb = document.getElementById('thumbFoto');
        thumb.addEventListener('click', () => bukaFoto(utama));
        thumb.querySelector('img').addEventListener('error', () => {
            thumb.outerHTML = `<div class="img">${ikonBarang(utama)}</div>`;
        });
    }

    tracking.innerHTML = `
        <h3>Tracking Proses</h3>
        ${buatTimeline(p)}
    `;

        // Tombol batalkan hanya muncul selama pengajuan masih menunggu verifikasi
    aksi.innerHTML = p.status_tampil === 'Menunggu Verifikasi'
        ? '<button type="button" class="btn btn-gray" id="btnBatal">Batalkan Pengajuan</button>'
        : '';
    const btnBatal = document.getElementById('btnBatal');
    if (btnBatal) btnBatal.addEventListener('click', () => batalkan(p.id_pengajuan, btnBatal));
    }


// ---------- PIN pembatalan: 3 kali salah -> terkunci 5 menit (diatur server) ----------
// Waktu selesai kunci (ms) disimpan, bukan sisa detiknya, supaya countdown tetap benar
// walaupun modal ditutup lalu dibuka lagi, atau halaman dimuat ulang.
const KUNCI_PIN = 'kunciPinSampai';
const kunciPinSampai = () => Number(sessionStorage.getItem(KUNCI_PIN)) || 0;
const mmss = detik => `${String(Math.floor(detik / 60)).padStart(2, '0')}:${String(detik % 60).padStart(2, '0')}`;

// Modal PIN. Selama modal terbuka, PIN salah tidak menutup modal: tampil sisa kesempatan,
// dan saat terkunci tampil countdown mm:ss. Hasil: true kalau pengajuan berhasil dibatalkan.
function mintaPinDanBatalkan(id) {
    return new Promise(selesai => {
        const m = document.createElement('div');
        m.className = 'modal show';
        m.innerHTML = `
        <form class="modal-box" role="dialog" aria-modal="true">
          <h3>Batalkan Pengajuan</h3>
          <p class="konfirmasi-isi">Masukkan PIN pengajuan ini untuk membatalkannya. Tindakan ini tidak bisa dibatalkan.</p>
          <div class="form-group">
            <input type="password" id="inputPin" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6"
              placeholder="PIN (4-6 angka)" autocomplete="off" required>
          </div>
          <p class="pin-pesan" id="pinPesan" aria-live="polite"></p>
          <div class="actions">
            <button type="button" class="btn btn-gray">Kembali</button>
            <button type="submit" class="btn btn-red">Batalkan</button>
          </div>
        </form>`;
        const form = m.querySelector('form');
        const input = m.querySelector('#inputPin');
        const pesan = m.querySelector('#pinPesan');
        const kirim = m.querySelector('button[type="submit"]');
        let timer = null;

        // Hitung mundur dari waktu selesai kunci; tombol aktif lagi otomatis saat habis
        const perbaruiKunci = () => {
            const sisa = Math.ceil((kunciPinSampai() - Date.now()) / 1000);
            if (sisa > 0) {
                kirim.disabled = true;
                input.disabled = true;
                pesan.textContent = `Terlalu banyak PIN salah. Coba lagi dalam ${mmss(sisa)}`;
                return;
            }
            clearInterval(timer);
            timer = null;
            if (kunciPinSampai()) {
                sessionStorage.removeItem(KUNCI_PIN);
                pesan.textContent = 'Silakan coba lagi.';
            }
            kirim.disabled = false;
            input.disabled = false;
        };
        const mulaiKunci = detik => {
            sessionStorage.setItem(KUNCI_PIN, String(Date.now() + detik * 1000));
            perbaruiKunci();
            if (!timer) timer = setInterval(perbaruiKunci, 1000);
        };

        const tutup = hasil => {
            clearInterval(timer);
            document.removeEventListener('keydown', tombol);
            m.remove();
            selesai(hasil);
        };
        const tombol = e => { if (e.key === 'Escape') tutup(false); };
        m.addEventListener('click', e => { if (e.target === m) tutup(false); });
        m.querySelector('.btn-gray').addEventListener('click', () => tutup(false));

        form.addEventListener('submit', async e => {
            e.preventDefault();
            kirim.disabled = true;
            pesan.textContent = '';
            try {
                await apiPost(`/api/pengajuan/${id}/batal`, { pin: input.value });
                tutup(true);
                return;
            } catch (err) {
                const info = err.errors || {};
                if (err.status === 429 && info.retry_after) {
                    input.value = '';
                    mulaiKunci(Number(info.retry_after));
                    return;
                }
                pesan.textContent = err.message;   // mis. "PIN salah, sisa 2 kesempatan"
                if (info.sisa_kesempatan !== undefined) {
                    input.value = '';
                    input.focus();
                }
            }
            kirim.disabled = false;
        });

        document.addEventListener('keydown', tombol);
        document.body.appendChild(m);
        if (kunciPinSampai() > Date.now()) {
            perbaruiKunci();
            timer = setInterval(perbaruiKunci, 1000);
        } else {
            input.focus();
        }
    });
}

async function batalkan(id, tombol) {
    tombol.disabled = true;
    if (await mintaPinDanBatalkan(id)) {
        toast('Pengajuan berhasil dibatalkan', 'success');
        await muat(id);   // ambil data terbaru supaya status dan timeline ikut berubah
        return;
    }
    tombol.disabled = false;
}

async function muat(id) {
    const p = await apiGet(`/api/pengajuan/${id}`);

    // Kondisi tiap barang ada di endpoint pengembalian; gagal di sini tidak boleh merusak halaman
    const kondisiBarang = {};
    if (p.status_tampil === 'Dikembalikan') {
        try {
            const kembali = await apiGet(`/api/pengajuan/${id}/pengembalian`);
            kembali.barang.forEach(b => { kondisiBarang[b.id_barang] = b; });
        } catch (e) { /* tampilkan detail tanpa kondisi */ }
    }

    tampilkanDetail(p, kondisiBarang);
}

async function mulai() {
    box.innerHTML = '<p>Memuat detail...</p>';
    try {
        let id = Number(new URLSearchParams(location.search).get('id'));
        if (!id) {
            // Tanpa ?id= (misal dari dashboard): tampilkan pengajuan terbaru
            const daftar = await apiGet('/api/pengajuan');
            if (!daftar.length) { box.innerHTML = '<p>Belum ada pengajuan.</p>'; return; }
            id = daftar[0].id_pengajuan;
        }
        await muat(id);
    } catch (e) {
        box.innerHTML = `<p>${esc(e.status === 404 ? 'Data tidak ditemukan.' : e.message)}</p>`;
    }
}

mulai();