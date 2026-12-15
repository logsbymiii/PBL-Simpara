const user = requireLogin('admin');
renderSidebar('admin', 'Kalender');
renderTopbar(user);

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

// Kelas warna di kalender.css untuk tiap status. Terlambat belum punya warna sendiri,
// jadi dipakai warna Dipinjam (arti statusnya: masih dipinjam).
const KELAS_STATUS = {
  'Menunggu Verifikasi': 'menunggu',
  'Disetujui': 'disetujui',
  'Dipinjam': 'dipinjam',
  'Terlambat': 'dipinjam',
  'Dikembalikan': 'dikembalikan',
};

const sekarang = new Date();
let tahun = sekarang.getFullYear();
let bulan = sekarang.getMonth();
let nomorPermintaan = 0;
let agenda = [];   // agenda HMTI dari GET /api/agenda (yang sedang berlangsung / akan datang)
let dataPinjam = [];

const info = document.getElementById('infoKalender');
const pad = n => String(n).padStart(2, '0');
const keStr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Tanggal pertama dan terakhir yang tampil di grid (termasuk sisa bulan sebelum/sesudahnya)
function rentangGrid() {
  const awalMinggu = (new Date(tahun, bulan, 1).getDay() + 6) % 7;   // Senin = 0
  const jumlahHari = new Date(tahun, bulan + 1, 0).getDate();
  const totalSel = Math.ceil((awalMinggu + jumlahHari) / 7) * 7;
  const awal = new Date(tahun, bulan, 1 - awalMinggu);
  const akhir = new Date(tahun, bulan, 1 - awalMinggu + totalSel - 1);
  return { awalMinggu, totalSel, awal, akhir };
}

// Gambar grid kalender. 'data' = baris peminjaman dari server (satu baris per barang).
function render(data) {
  document.getElementById('judul').textContent = `${BULAN[bulan]} ${tahun}`;

  // Yang ditolak atau dibatalkan tidak memakai barang, jadi tidak ditampilkan
  const pengajuan = data.filter(p => KELAS_STATUS[p.status_tampil]);
  const { awalMinggu, totalSel } = rentangGrid();
  const hariIni = keStr(sekarang);

  let html = HARI.map(h => `<div class="cal-dow">${h}</div>`).join('');

  for (let i = 0; i < totalSel; i++) {
    const d = new Date(tahun, bulan, 1 - awalMinggu + i);
    const tgl = keStr(d);
    const luar = d.getMonth() !== bulan;
    const events = pengajuan.filter(p =>
      tgl >= p.tanggal_pinjam.slice(0, 10) && tgl <= p.tanggal_kembali.slice(0, 10));
    const acara = agenda.filter(a =>
      tgl >= String(a.tanggal_mulai).slice(0, 10) && tgl <= String(a.tanggal_selesai).slice(0, 10));

    html += `
      <div class="cal-day ${luar ? 'luar' : ''} ${tgl === hariIni ? 'hari-ini' : ''} ${acara.length ? 'terkunci' : ''}">
        <span class="tgl">${d.getDate()}</span>
        ${acara.map(a => `<div class="event agenda" title="${esc(a.nama_agenda)} (tanggal terkunci)">${esc(a.nama_agenda)}</div>`).join('')}
        ${events.map(p => `<div class="event ${KELAS_STATUS[p.status_tampil]}" title="${esc(p.nama_peminjam)} - ${esc(p.nama_barang)} ×${p.jumlah} (${esc(p.status_tampil)})">${esc(p.nama_barang)}</div>`).join('')}
      </div>`;
  }
  document.getElementById('kalender').innerHTML = html;
}

async function muat() {
  const nomor = ++nomorPermintaan;   // jawaban lama yang telat datang diabaikan
  dataPinjam = [];
  render(dataPinjam);                // grid langsung tampil, peminjaman menyusul
  info.textContent = 'Memuat jadwal...';

  const { awal, akhir } = rentangGrid();
  try {
    const data = await apiGet('/api/laporan/peminjaman', { dari: keStr(awal), sampai: keStr(akhir) });
    if (nomor !== nomorPermintaan) return;
    info.textContent = '';
    dataPinjam = data;
    render(dataPinjam);
  } catch (e) {
    if (nomor !== nomorPermintaan) return;
    info.textContent = e.message;
  }
}

function geser(n) {
  bulan += n;
  if (bulan < 0) { bulan = 11; tahun--; }
  if (bulan > 11) { bulan = 0; tahun++; }
  muat();
}

// ===== Agenda HMTI: daftar, tambah, hapus =====
const daftarAgenda = document.getElementById('daftarAgenda');
const modalAgenda = document.getElementById('modalAgenda');
const formAgenda = document.getElementById('formAgenda');
const errorAgenda = document.getElementById('errorAgenda');
const btnSimpanAgenda = document.getElementById('btnSimpanAgenda');

// '2026-12-12' -> '12 Des 2026' (jam 00:00 lokal supaya tidak bergeser hari)
const tglIndo = s => formatTanggal(String(s).slice(0, 10) + 'T00:00');

function renderDaftarAgenda() {
  daftarAgenda.innerHTML = agenda.length ? agenda.map(a => `
    <div class="agenda-baris">
      <div class="agenda-tanggal">
        <b>${tglIndo(a.tanggal_mulai)}</b>
        ${a.tanggal_selesai !== a.tanggal_mulai ? `<small>s/d ${tglIndo(a.tanggal_selesai)}</small>` : ''}
      </div>
      <div class="agenda-isi">
        <b>${esc(a.nama_agenda)}</b>
        ${a.keterangan ? `<small>${esc(a.keterangan)}</small>` : ''}
      </div>
      <button type="button" class="btn btn-danger btn-sm" data-hapus="${a.id_agenda}" aria-label="Hapus agenda ${esc(a.nama_agenda)}">
        <i class="bi bi-trash"></i> Hapus
      </button>
    </div>`).join('') : '<p class="empty">Belum ada agenda HMTI yang akan datang.</p>';
}

async function muatAgenda() {
  try {
    agenda = await apiGet('/api/agenda');
  } catch (e) {
    agenda = [];
    daftarAgenda.innerHTML = `<p class="empty">${esc(e.message)}</p>`;
    render(dataPinjam);
    return;
  }
  renderDaftarAgenda();
  render(dataPinjam);
}

function bukaModalAgenda() {
  formAgenda.reset();
  errorAgenda.hidden = true;
  const hariIni = keStr(new Date());
  document.getElementById('agendaMulai').min = hariIni;
  document.getElementById('agendaSelesai').min = hariIni;
  modalAgenda.classList.add('show');
  document.getElementById('agendaNama').focus();
}

function tutupModalAgenda() {
  modalAgenda.classList.remove('show');
}

function tampilErrorAgenda(pesan, errors) {
  const detail = errors ? Object.values(errors).join(' • ') : '';
  errorAgenda.textContent = detail || pesan;
  errorAgenda.hidden = false;
}

// Tanggal selesai minimal sama dengan tanggal mulai
document.getElementById('agendaMulai').addEventListener('change', e => {
  const selesai = document.getElementById('agendaSelesai');
  selesai.min = e.target.value || keStr(new Date());
  if (!selesai.value || selesai.value < e.target.value) selesai.value = e.target.value;
});

formAgenda.addEventListener('submit', async e => {
  e.preventDefault();
  errorAgenda.hidden = true;

  const body = {
    nama_agenda: document.getElementById('agendaNama').value.trim(),
    tanggal_mulai: document.getElementById('agendaMulai').value,
    tanggal_selesai: document.getElementById('agendaSelesai').value,
    keterangan: document.getElementById('agendaKet').value.trim(),
  };
  // Cek ringan di browser; aturan sebenarnya tetap di server (422)
  if (!body.nama_agenda) return tampilErrorAgenda('Judul agenda wajib diisi');
  if (!body.tanggal_mulai || !body.tanggal_selesai) return tampilErrorAgenda('Tanggal mulai dan selesai wajib diisi');
  if (body.tanggal_selesai < body.tanggal_mulai) return tampilErrorAgenda('Tanggal selesai tidak boleh sebelum tanggal mulai');

  btnSimpanAgenda.disabled = true;
  try {
    const hasil = await apiPost('/api/agenda', body);
    tutupModalAgenda();
    toast('Agenda HMTI berhasil ditambahkan', 'success');
    if (hasil && hasil.pengajuan_bentrok > 0) {
      toast(`${hasil.pengajuan_bentrok} pengajuan aktif menabrak tanggal agenda ini. Yang masih Menunggu akan ditolak sistem saat disetujui; cek juga yang sudah Disetujui/Dipinjam.`, 'error');
    }
    await muatAgenda();
  } catch (err) {
    tampilErrorAgenda(err.message, err.errors);
  } finally {
    btnSimpanAgenda.disabled = false;
  }
});

daftarAgenda.addEventListener('click', async e => {
  const btn = e.target.closest('[data-hapus]');
  if (!btn) return;
  const a = agenda.find(x => String(x.id_agenda) === btn.dataset.hapus);
  const nama = a ? a.nama_agenda : 'ini';
  const ok = await konfirmasi(`Hapus agenda "${nama}"? Tanggalnya akan terbuka lagi untuk peminjaman.`,
    { judul: 'Hapus Agenda HMTI', ya: 'Hapus', bahaya: true });
  if (!ok) return;

  btn.disabled = true;
  try {
    await apiDelete(`/api/agenda/${btn.dataset.hapus}`);
    toast('Agenda HMTI berhasil dihapus', 'success');
    await muatAgenda();
  } catch (err) {
    toast(err.message, 'error');
    btn.disabled = false;
  }
});

document.getElementById('btnTambahAgenda').addEventListener('click', bukaModalAgenda);
document.getElementById('btnBatalAgenda').addEventListener('click', tutupModalAgenda);

document.getElementById('prev').addEventListener('click', () => geser(-1));
document.getElementById('next').addEventListener('click', () => geser(1));
muat();
muatAgenda();