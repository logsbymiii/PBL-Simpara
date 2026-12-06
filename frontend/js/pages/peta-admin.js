const user = requireLogin('admin');
renderSidebar('admin', 'Peta Peminjaman');
renderTopbar(user);

const tabel = document.getElementById('tabel');
const filter = document.getElementById('filter');
const catatan = document.getElementById('catatanPeta');

// Data dari GET /api/peta-peminjaman (view v_peta_peminjaman): pengajuan Disetujui/Dipinjam
let semua = [];
const pinPerId = new Map();   // id_pengajuan -> marker, untuk klik baris tabel

const tglJam = formatTanggalJam;   // sudah menangani format '2026-11-10 16:05:00' dari server
const adaTitik = p => Number.isFinite(p.latitude) && Number.isFinite(p.longitude);

// Peta besar: bisa digeser dan di-zoom (scroll wheel mati supaya halaman tetap mudah di-scroll)
let peta = null;
let lapisanPin = null;
if (petaSiap()) {
    peta = L.map('peta', { scrollWheelZoom: false }).setView(PETA_PUSAT, 15);
    lapisanOsm().addTo(peta);
    lapisanPin = L.layerGroup().addTo(peta);
} else {
    document.getElementById('peta').innerHTML = '<p class="peta-gagal">Peta tidak dapat dimuat. Data tetap tersedia di tabel di bawah.</p>';
}

// Isi popup pin: semua teks dari server di-escape
function isiPopup(p) {
    return `<div class="popup-peta">
      <b>${esc(p.barang)}</b>
      <span>Peminjam: ${esc(p.nama_peminjam)}</span>
      <span>Kegiatan: ${esc(p.nama_kegiatan)}</span>
      <span>${tglJam(p.tanggal_pinjam)} – ${tglJam(p.tanggal_kembali)}</span>
      <span>Lokasi: ${esc(p.nama_lokasi || '-')}</span>
      <span>${badge(p.status)}</span>
      <a href="detail-pengajuan.html?id=${p.id_pengajuan}">Lihat detail</a>
    </div>`;
}

function tampilkan() {
    const status = filter.value;
    const hasil = semua.filter(p => !status || p.status === status);
    const berTitik = hasil.filter(adaTitik);

    // Pin: warna dibedakan lewat kelas CSS (.pin-disetujui / .pin-dipinjam)
    pinPerId.clear();
    if (lapisanPin) {
        lapisanPin.clearLayers();
        berTitik.forEach(p => {
            const pin = L.circleMarker([p.latitude, p.longitude], {
                radius: 9, weight: 2, fillOpacity: 0.85,
                className: p.status === 'Dipinjam' ? 'pin-dipinjam' : 'pin-disetujui',
            }).bindPopup(isiPopup(p));
            pin.addTo(lapisanPin);
            pinPerId.set(p.id_pengajuan, pin);
        });
        if (berTitik.length) {
            peta.fitBounds(L.latLngBounds(berTitik.map(p => [p.latitude, p.longitude])), { padding: [30, 30], maxZoom: 17 });
        }
    }

    const tanpaTitik = hasil.length - berTitik.length;
    catatan.hidden = tanpaTitik === 0;
    catatan.textContent = `${tanpaTitik} pengajuan belum punya lokasi (data lama), hanya tampil di tabel.`;

    tabel.innerHTML = hasil.length ? hasil.map((p, i) => `
    <tr${adaTitik(p) ? ` class="baris-peta" data-id="${p.id_pengajuan}" title="Klik untuk melihat di peta"` : ''}>
      <td>${i + 1}</td>
      <td>${esc(p.barang)}</td>
      <td>${esc(p.nama_peminjam)}</td>
      <td>${esc(p.nama_kegiatan)}</td>
      <td>${tglJam(p.tanggal_pinjam)} – ${tglJam(p.tanggal_kembali)}</td>
      <td>${badge(p.status)}</td>
      <td>${p.nama_lokasi ? esc(p.nama_lokasi) : '<span class="lokasi-kosong">Lokasi belum diisi</span>'}</td>
    </tr>`).join('') : '<tr><td colspan="7" class="empty">Tidak ada pengajuan yang disetujui atau sedang dipinjam.</td></tr>';
}

// Klik baris tabel -> geser peta ke pin itu dan buka popup-nya
tabel.addEventListener('click', e => {
    if (e.target.closest('a')) return;
    const baris = e.target.closest('tr.baris-peta');
    const pin = baris && pinPerId.get(Number(baris.dataset.id));
    if (!pin) return;
    peta.setView(pin.getLatLng(), Math.max(peta.getZoom(), 16));
    pin.openPopup();
    document.getElementById('peta').scrollIntoView({ behavior: 'smooth', block: 'center' });
});

async function muat() {
    tabel.innerHTML = '<tr><td colspan="7" class="empty">Memuat...</td></tr>';
    try {
        semua = await apiGet('/api/peta-peminjaman');
        tampilkan();
    } catch (e) {
        tabel.innerHTML = `<tr><td colspan="7" class="empty">${esc(e.message)}</td></tr>`;
    }
}

filter.addEventListener('change', tampilkan);
muat();
