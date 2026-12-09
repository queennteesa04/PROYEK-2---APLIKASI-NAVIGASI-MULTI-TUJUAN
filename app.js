// ---------- Peta ----------
const map = L.map('map').setView([-7.2819, 112.7948], 14); // ITS Surabaya
// Tile peta terang dari Esri (gratis, tanpa API key) + layer label jalan/nama tempat.
// Data peta bersumber dari OpenStreetMap dan kontributor lain.
const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/';
const tileOpt = { maxNativeZoom: 16, maxZoom: 19,
  attribution: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, OpenStreetMap contributors' };
L.tileLayer(esri + 'World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', tileOpt).addTo(map);
L.tileLayer(esri + 'World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}', tileOpt).addTo(map);

// ---------- State ----------
let points = [];            // points[0] = titik jemput, sisanya titik antar (urutan klik)
let markers = [];
let routeLayers = [];

const $ = id => document.getElementById(id);
const COLORS = { order: '#e30a0a', greedy: '#990b06' };

// ---------- Jarak ----------
// Haversine: jarak garis lurus dua koordinat (km). Dipakai sebagai cadangan.
function haversine(a, b) {
  const R = 6371, rad = d => d * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
            Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const coordStr = pts => pts.map(p => p.lng + ',' + p.lat).join(';');

// Matriks jarak jalan (km) dari OSRM; jika gagal pakai haversine.
async function distanceMatrix() {
  try {
    const r = await fetch('https://router.project-osrm.org/table/v1/driving/' +
                          coordStr(points) + '?annotations=distance');
    const j = await r.json();
    if (j.code !== 'Ok') throw new Error();
    return j.distances.map(row => row.map(m => m / 1000));
  } catch {
    return points.map(a => points.map(b => haversine(a, b)));
  }
}

// ---------- Algoritma urutan ----------
// Cara 1: sesuai urutan klik -> [1, 2, 3, ...]
function orderSequential() {
  return points.slice(1).map((_, i) => i + 1);
}

// Cara 2: Greedy nearest neighbour. O(n^2)
function orderGreedy(dist) {
  const remaining = new Set(points.slice(1).map((_, i) => i + 1));
  const order = [];
  let current = 0;
  while (remaining.size) {
    let best = null;
    for (const j of remaining) {
      if (best === null || dist[current][j] < dist[current][best]) best = j;
    }
    order.push(best);
    remaining.delete(best);
    current = best;
  }
  return order;
}

// ---------- Ambil rute untuk urutan tertentu ----------
// Mengembalikan { legs:[km...], total, line:[[lat,lng]...] }
async function buildRoute(order) {
  const seq = [0, ...order].map(i => points[i]);
  try {
    const r = await fetch('https://router.project-osrm.org/route/v1/driving/' +
                          coordStr(seq) + '?overview=full&geometries=geojson');
    const j = await r.json();
    if (j.code !== 'Ok') throw new Error();
    const route = j.routes[0];
    return {
      legs: route.legs.map(l => l.distance / 1000),
      total: route.distance / 1000,
      line: route.geometry.coordinates.map(([lng, lat]) => [lat, lng])
    };
  } catch {
    const legs = seq.slice(1).map((p, i) => haversine(seq[i], p));
    return { legs, total: legs.reduce((a, b) => a + b, 0),
             line: seq.map(p => [p.lat, p.lng]) };
  }
}

// ---------- Tampilan ----------
function clearRoutes() {
  routeLayers.forEach(l => map.removeLayer(l));
  routeLayers = [];
  $('result').innerHTML = '';
}

function drawRoute(res, color) {
  const line = L.polyline(res.line, { color, weight: 5, opacity: .8 }).addTo(map);
  routeLayers.push(line);
  return line;
}

function resultTable(title, order, res) {
  const names = ['Jemput', ...order.map(i => 'Antar ' + i)];
  let rows = '';
  res.legs.forEach((km, i) => {
    rows += `<tr><td>${i + 1}</td><td>${names[i]} → ${names[i + 1]}</td><td>${km.toFixed(2)} km</td></tr>`;
  });
  return `<h2>${title}</h2>
    <div>Urutan kunjungan: ${order.join(' → ')}</div>
    <table><tr><th>#</th><th>Ruas</th><th>Jarak</th></tr>${rows}
    <tr class="total"><td></td><td>Total</td><td>${res.total.toFixed(2)} km</td></tr></table>`;
}

async function run(mode) {
  clearRoutes();
  setBusy(true);
  const dist = (mode === 'order') ? null : await distanceMatrix();
  const order = mode === 'order' ? orderSequential() : orderGreedy(dist);
  const res = await buildRoute(order);
  const line = drawRoute(res, COLORS[mode]);
  map.fitBounds(line.getBounds(), { padding: [40, 40] });
  $('result').innerHTML = resultTable(
    mode === 'order' ? 'Sesuai Urutan' : 'Otomatis (Greedy)', order, res);
  setBusy(false);
}

async function compare() {
  clearRoutes();
  setBusy(true);
  const dist = await distanceMatrix();
  const oA = orderSequential(), oB = orderGreedy(dist);
  const [rA, rB] = await Promise.all([buildRoute(oA), buildRoute(oB)]);
  const lA = drawRoute(rA, COLORS.order), lB = drawRoute(rB, COLORS.greedy);
  map.fitBounds(L.featureGroup([lA, lB]).getBounds(), { padding: [40, 40] });
  const diff = rA.total - rB.total;
  const verdict = Math.abs(diff) < 0.005 ? 'Kedua cara sama panjang.'
    : diff > 0 ? `Greedy lebih pendek ${diff.toFixed(2)} km.`
               : `Sesuai Urutan lebih pendek ${(-diff).toFixed(2)} km (greedy tidak selalu optimal).`;
  $('result').innerHTML =
    `<p><b style="color:${COLORS.order}">■ Sesuai Urutan</b>: ${rA.total.toFixed(2)} km<br>
        <b style="color:${COLORS.greedy}">■ Greedy</b>: ${rB.total.toFixed(2)} km<br>${verdict}</p>` +
    resultTable('Sesuai Urutan', oA, rA) + resultTable('Otomatis (Greedy)', oB, rB);
  setBusy(false);
}

function setBusy(busy) {
  const ready = points.length >= 2 && !busy;
  ['btnOrder', 'btnGreedy', 'btnCompare'].forEach(id => $(id).disabled = !ready);
}

function updateStatus() {
  $('status').textContent =
    points.length === 0 ? 'Klik sebuah tempat untuk menjadikannya titik jemput.'
    : points.length === 1 ? 'Sekarang klik titik antar (minimal satu).'
    : `${points.length - 1} titik antar dipilih. Klik lagi untuk menambah, atau jalankan rute.`;
  setBusy(false);
}

// ---------- Interaksi ----------
map.on('click', e => {
  const isStart = points.length === 0;
  const label = isStart ? 'J' : points.length;
  points.push(e.latlng);
  const icon = L.divIcon({
    className: '', iconSize: [28, 28], iconAnchor: [14, 14],
    html: `<div class="pin ${isStart ? 'start' : ''}">${label}</div>`
  });
  markers.push(L.marker(e.latlng, { icon }).addTo(map));
  clearRoutes();
  updateStatus();
});

$('btnOrder').onclick = () => run('order');
$('btnGreedy').onclick = () => run('greedy');
$('btnCompare').onclick = compare;
$('btnReset').onclick = () => {
  markers.forEach(m => map.removeLayer(m));
  markers = []; points = [];
  clearRoutes(); updateStatus();
};

updateStatus();
