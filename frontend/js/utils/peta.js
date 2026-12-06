// Peta lokasi (Leaflet + tile OpenStreetMap, tanpa API key). Leaflet dimuat lewat CDN di halaman.
// Dipakai Form Pengajuan (pilih titik) dan Detail Peminjaman (peta kecil, tidak bisa digeser).

// Pusat awal: Kampus Polinema, Jl. Soekarno Hatta No. 9, Malang (perkiraan)
const PETA_PUSAT = [-7.9467, 112.6155];
const PETA_ZOOM = 17;

// Atribusi wajib sesuai kebijakan tile OpenStreetMap
const ATRIBUSI_OSM = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

const petaSiap = () => typeof L !== 'undefined';

function lapisanOsm() {
    return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: ATRIBUSI_OSM,
    });
}

// Peta pemilih lokasi. Klik peta = pindahkan pin ke situ; pin juga bisa digeser.
// saatBerubah({ lat, lng }) dipanggil setiap titik berubah. Hasil: { ambil() } -> {lat, lng} atau null.
// Kalau Leaflet gagal dimuat (CDN diblokir), wadah diisi pesan dan ambil() selalu null.
function petaPilihLokasi(wadah, saatBerubah) {
    if (!petaSiap()) {
        wadah.innerHTML = '<p class="peta-gagal">Peta tidak dapat dimuat. Periksa koneksi internet lalu muat ulang halaman.</p>';
        return { ambil: () => null };
    }
    const peta = L.map(wadah, { scrollWheelZoom: false }).setView(PETA_PUSAT, PETA_ZOOM);
    lapisanOsm().addTo(peta);

    let pin = null;
    const pasang = latlng => {
        if (!pin) {
            pin = L.marker(latlng, { draggable: true, keyboard: true, title: 'Lokasi penggunaan' }).addTo(peta);
            pin.on('dragend', () => saatBerubah(bulatkan(pin.getLatLng())));
        } else {
            pin.setLatLng(latlng);
        }
        saatBerubah(bulatkan(pin.getLatLng()));
    };
    peta.on('click', e => pasang(e.latlng));

    return { ambil: () => (pin ? bulatkan(pin.getLatLng()) : null) };
}

// Peta kecil satu pin, tidak bisa digeser/di-zoom (Detail Peminjaman)
function petaStatis(wadah, lat, lng, judul) {
    if (!petaSiap()) {
        wadah.innerHTML = '<p class="peta-gagal">Peta tidak dapat dimuat.</p>';
        return;
    }
    const peta = L.map(wadah, {
        dragging: false, touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false,
        boxZoom: false, keyboard: false, zoomControl: false,
    }).setView([lat, lng], 16);
    lapisanOsm().addTo(peta);
    L.marker([lat, lng], { title: judul, keyboard: false }).addTo(peta);
}

// 6 desimal, sama dengan kolom NUMERIC(9,6) di database
function bulatkan(latlng) {
    return { lat: Number(latlng.lat.toFixed(6)), lng: Number(latlng.lng.toFixed(6)) };
}
