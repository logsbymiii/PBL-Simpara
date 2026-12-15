// Revisi 3: bantuan memilih tanggal di form pengajuan (hanya bantuan UX).
// - Tanggal agenda HMTI (GET /api/agenda) dinonaktifkan di kalender flatpickr + tooltip nama agenda.
// - Panel "Tanggal terkunci HMTI" di bawah input, dan peringatan kalau RENTANG pinjam-kembali menabrak agenda
//   (dua input terpisah, jadi rentang 10-14 bisa melewati agenda tanggal 12 tanpa memilih tanggal 12).
// - Kalau flatpickr gagal dimuat dari CDN, input tetap datetime-local bawaan; panel & peringatan tetap jalan.
// Validasi sebenarnya tetap di server: fn_tanggal_terkunci di sp_tambah_barang_pengajuan dan sp_setujui_pengajuan.
// Sengaja dibungkus fungsi supaya tidak menambah nama global (file ini dimuat setelah pengajuan.js).
(function () {
    const inputPinjam = document.getElementById('tglPinjam');
    const inputKembali = document.getElementById('tglKembali');
    const panel = document.getElementById('panelTerkunci');
    const peringatan = document.getElementById('peringatanTanggal');
    const form = document.getElementById('formAjuan');
    if (!inputPinjam || !inputKembali || !form) return;

    let agenda = [];   // { id_agenda, nama_agenda, tanggal_mulai, tanggal_selesai, keterangan }

    const pad = n => String(n).padStart(2, '0');
    const keStr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const tglIndo = s => formatTanggal(String(s).slice(0, 10) + 'T00:00');
    const mulaiA = a => String(a.tanggal_mulai).slice(0, 10);
    const selesaiA = a => String(a.tanggal_selesai).slice(0, 10);
    const rentangA = a => mulaiA(a) === selesaiA(a) ? tglIndo(mulaiA(a)) : `${tglIndo(mulaiA(a))} – ${tglIndo(selesaiA(a))}`;

    // Agenda yang jatuh pada satu tanggal 'YYYY-MM-DD'
    const agendaPada = tgl => agenda.filter(a => mulaiA(a) <= tgl && selesaiA(a) >= tgl);

    // Rumus sama dengan fn_tanggal_terkunci: hanya bagian TANGGAL yang dibandingkan, jam diabaikan
    function agendaBentrok() {
        const pinjam = inputPinjam.value.slice(0, 10);
        const kembali = (inputKembali.value || inputPinjam.value).slice(0, 10);
        if (!pinjam) return [];
        return agenda.filter(a => mulaiA(a) <= kembali && selesaiA(a) >= pinjam);
    }

    function renderPanel() {
        if (!panel) return;
        if (!agenda.length) { panel.hidden = true; return; }
        panel.innerHTML = `
            <b><i class="bi bi-lock-fill"></i> Tanggal terkunci HMTI</b>
            <span>Semua barang tidak bisa dipinjam pada tanggal berikut:</span>
            <ul>${agenda.map(a => `<li><span class="tgl-kunci">${rentangA(a)}</span> ${esc(a.nama_agenda)}</li>`).join('')}</ul>`;
        panel.hidden = false;
    }

    // Peringatan inline; dikembalikan daftar agenda yang bentrok
    function cekRentang() {
        const bentrok = agendaBentrok();
        if (peringatan) {
            peringatan.hidden = !bentrok.length;
            peringatan.innerHTML = bentrok.length
                ? `<i class="bi bi-exclamation-triangle-fill"></i>
                   <span>Rentang yang dipilih menabrak agenda HMTI: ${bentrok.map(a => `<b>${esc(a.nama_agenda)}</b> (${rentangA(a)})`).join(', ')}.
                   Pilih tanggal lain supaya pengajuan bisa dikirim.</span>`
                : '';
        }
        return bentrok;
    }

    inputPinjam.addEventListener('change', cekRentang);
    inputKembali.addEventListener('change', cekRentang);

    // Cegah kirim kalau rentang menabrak agenda. Dipasang di document (fase capture) supaya jalan
    // SEBELUM pendengar submit di pengajuan.js, tanpa mengubah file itu.
    document.addEventListener('submit', e => {
        if (e.target !== form) return;
        let pesan = '';
        if (!inputPinjam.value || !inputKembali.value) {
            pesan = 'Tanggal & jam pinjam dan kembali wajib diisi';
        } else if (cekRentang().length) {
            pesan = 'Tanggal yang dipilih dipakai kegiatan internal HMTI. Pilih rentang yang tidak menabrak tanggal terkunci.';
        }
        if (!pesan) return;
        e.preventDefault();
        e.stopPropagation();
        if (typeof tampilError === 'function') tampilError(pesan);
        else if (typeof toast === 'function') toast(pesan, 'error');
        (peringatan && !peringatan.hidden ? peringatan : inputPinjam).scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, true);

    // ===== flatpickr (kalau berhasil dimuat) =====
    let fpPinjam = null;
    let fpKembali = null;

    if (typeof window.flatpickr === 'function') {
        const ID = {
            weekdays: {
                shorthand: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'],
                longhand: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
            },
            months: {
                shorthand: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
                longhand: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
            },
            firstDayOfWeek: 1,
            rangeSeparator: ' - ',
            time_24hr: true,
        };

        const opsiDasar = {
            enableTime: true,
            time_24hr: true,
            dateFormat: 'Y-m-d\\TH:i',     // nilai sama persis dengan datetime-local, jadi pengajuan.js tidak berubah
            altInput: true,
            altFormat: 'j M Y, H:i',
            locale: ID,
            disableMobile: true,           // picker bawaan HP tidak bisa menandai tanggal terkunci
            minuteIncrement: 5,
            defaultHour: 8,
            disable: [d => agendaPada(keStr(d)).length > 0],
            onDayCreate(_, __, ___, el) {
                const acara = agendaPada(keStr(el.dateObj));
                if (!acara.length) return;
                el.classList.add('hari-agenda');
                el.title = `Terkunci: ${acara.map(a => a.nama_agenda).join(', ')}`;
                el.setAttribute('aria-label', `${el.getAttribute('aria-label') || ''} (terkunci: ${acara.map(a => a.nama_agenda).join(', ')})`);
            },
        };

        fpPinjam = window.flatpickr(inputPinjam, {
            ...opsiDasar,
            minDate: inputPinjam.min || 'today',
            onChange(dipilih) {
                // Kembali minimal sama dengan waktu pinjam (sama dengan aturan .min di pengajuan.js)
                if (fpKembali) fpKembali.set('minDate', dipilih[0] || inputPinjam.min || 'today');
            },
        });
        fpKembali = window.flatpickr(inputKembali, {
            ...opsiDasar,
            minDate: inputKembali.min || 'today',
        });
    }

    // Muat agenda; kalau gagal, form tetap bisa dipakai (server tetap memvalidasi)
    apiGet('/api/agenda').then(data => {
        agenda = Array.isArray(data) ? data : [];
        renderPanel();
        cekRentang();
        if (fpPinjam) fpPinjam.redraw();
        if (fpKembali) fpKembali.redraw();
    }).catch(() => { /* tanpa data agenda: picker biasa, server tetap menolak tanggal terkunci */ });
})();
