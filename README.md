# Proyek 2 — Aplikasi Navigasi Multi Lokasi

Aplikasi (mirip fitur multi tujuan Grab/Gojek): pengguna memilih satu **titik jemput** dan beberapa **titik antar** di peta, lalu aplikasi menampilkan rute, urutan kunjungan, jarak tiap ruas, dan jarak total.

![Simulasi](demo.gif)

Tersedia dua versi dengan logika yang sama:

| Versi | Folder | Menjalankan |
|---|---|---|
| **Python** (Streamlit + Folium) | `python/` | `pip install -r requirements.txt` lalu `streamlit run app.py` |
| Web murni (HTML/CSS/JS + Leaflet) | root | `python3 -m http.server`, buka `http://localhost:8000` |

## Cara Pakai

1. Klik peta → **titik jemput** (biru tua, label `J`).
2. Klik peta lagi → **titik antar** (biru, label `1, 2, 3, …` sesuai urutan klik).
3. Pilih:
   - **Sesuai Urutan** – tujuan dikunjungi sesuai urutan klik.
   - **Otomatis (Greedy)** – urutan klik diabaikan; selalu ke tujuan terdekat dari posisi saat ini.
   - **Bandingkan** – menjalankan keduanya (biru tua = urutan, biru muda = greedy) dan menunjukkan selisih jarak.
4. **Ulang** untuk mengosongkan peta.

## Struktur Kode (versi Python)

```
python/
  routing.py          # logika: haversine, matriks jarak, urutan sesuai klik, greedy, ambil rute
  app.py              # antarmuka Streamlit + peta Folium
  requirements.txt
  .streamlit/config.toml   # tema putih-biru
```

### `routing.py`
- **`haversine(a, b)`** – jarak garis lurus dua koordinat (km). Cadangan bila OSRM tidak bisa diakses.
- **`distance_matrix(points)`** – satu panggilan OSRM *table* → matriks jarak jalan `dist[i][j]`.
- **`order_sequential(n)`** – urutan = urutan klik `[1, 2, ..., n-1]`.
- **`order_greedy(dist)`** – *nearest neighbour*: mulai dari titik jemput; dari posisi saat ini pilih tujuan belum dikunjungi dengan jarak terkecil; pindah ke sana; ulangi sampai habis.
- **`build_route(points, order)`** – minta OSRM *route* untuk urutan itu → jarak tiap ruas, total, dan garis rute.

### `app.py`
- `st.session_state` menyimpan titik, hasil, dan posisi/zoom peta.
- Klik pada peta (`st_folium` → `last_clicked`) menambah titik.
- Tombol memanggil `run(mode)` yang memakai fungsi di `routing.py`, hasilnya digambar sebagai `PolyLine` dan tabel.

## Analisis Algoritma

- Greedy: tiap langkah memindai sisa tujuan → **O(n²)** waktu. Sesuai Urutan: O(n).
- Greedy **tidak menjamin rute terpendek** (masalah *Traveling Salesman*, NP-hard): pilihan terdekat di awal bisa memaksa lompatan jauh di akhir. Tombol **Bandingkan** memperlihatkan kasus ini.

## Stack
Python, Streamlit, Folium (Leaflet), tile OpenStreetMap, OSRM public API (jarak jalan; cadangan Haversine).
