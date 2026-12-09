




# Proyek 2 — Aplikasi Navigasi Multi Tujuan

Aplikasi navigasi multi tujuan: pengguna dapat memilih satu **titik jemput** dan beberapa **titik antar** di peta, lalu aplikasi menampilkan rute, urutan kunjungan, jarak tiap ruas, dan jarak total

![Simulasi](demo.gif)

## Struktur Repo

```
README.md
app.js       # logika: peta, algoritma urutan, routing, tampilan hasil
index.html   # kerangka halaman (peta + panel)
style.css    # desain tampilan
```

## Cara Pakai

1. Klik peta untuk mengatur **titik jemput** (biru, label J)
2. Klik peta lagi untuk mengatur **titik antar** (kuning, label 1, 2, 3 dst sesuai urutan)
3. Pilih:
   - **Sesuai Urutan** – tujuan dikunjungi sesuai urutan titik
   - **Otomatis (Greedy)** – urutan titik diabaikan; selalu ke tujuan terdekat dari titik jemput, lalu mengulanginya dari titik tersebut sampai semua tujuan dikunjungi
   - **Bandingkan** – menjalankan keduanya (merah = urut, merah tua = greedy) dan menunjukkan selisih jarak
4. **Ulang** untuk mereset peta

## Penjelasan Kode (app.js)

- **haversine(a, b)** – jarak garis lurus dua koordinat (km). Cadangan bila OSRM tidak bisa diakses.
- **distanceMatrix()** – satu panggilan OSRM *table* → matriks jarak jalan dist[i][j].
- **orderSequential()** – urutan = urutan klik [1, 2, ..., n].
- **orderGreedy(dist)** – *nearest neighbour*: mulai dari titik jemput; dari posisi saat ini pilih tujuan belum dikunjungi dengan jarak terkecil; pindah ke sana; ulangi sampai habis.
- **buildRoute(order)** – minta OSRM *route* untuk urutan itu → jarak tiap ruas, total, dan garis rute.
- **run(mode) / compare()** – menggabungkan semuanya lalu menggambar garis di peta dan tabel hasil.
- 
## Penjelasan Algoritma

- Greedy: tiap langkah memindai sisa tujuan → **O(n²)** waktu. Sesuai Urutan: O(n).
- Greedy **tidak menjamin rute terpendek** (masalah *Traveling Salesman*, NP-hard): pilihan terdekat di awal bisa memaksa lompatan jauh di akhir. Tombol **Bandingkan** memperlihatkan kasus ini.

## Stack
HTML, CSS, JavaScript, [Leaflet](https://leafletjs.com/), OpenStreetMap, [OSRM](https://project-osrm.org/) public API (jarak jalan; cadangan Haversine).
