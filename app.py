"""Antarmuka Streamlit. Jalankan: streamlit run app.py"""
import folium
import streamlit as st
from streamlit_folium import st_folium

import routing

st.set_page_config(page_title="Navigasi Multi Tujuan", layout="wide")

DEFAULT_CENTER = [-7.2819, 112.7948]  # ITS Surabaya
COLORS = {"order": "#991b1b", "greedy": "#ef4444"}

s = st.session_state
s.setdefault("points", [])      # points[0] = titik jemput, sisanya titik antar
s.setdefault("last_click", None)
s.setdefault("results", [])


def make_result(label, color, order, dist_points):
    legs, total, line = routing.build_route(dist_points, order)
    return {"label": label, "color": color, "order": order,
            "legs": legs, "total": total, "line": line}


def run(mode):
    pts = s.points
    if mode == "order":
        s.results = [make_result("Sesuai Urutan", COLORS["order"],
                                 routing.order_sequential(len(pts)), pts)]
    elif mode == "greedy":
        dist = routing.distance_matrix(pts)
        s.results = [make_result("Otomatis (Greedy)", COLORS["greedy"],
                                 routing.order_greedy(dist), pts)]
    else:  # bandingkan
        dist = routing.distance_matrix(pts)
        s.results = [
            make_result("Sesuai Urutan", COLORS["order"], routing.order_sequential(len(pts)), pts),
            make_result("Otomatis (Greedy)", COLORS["greedy"], routing.order_greedy(dist), pts),
        ]


def reset():
    s.points, s.results = [], []


st.title("Navigasi Multi Tujuan")
map_col, panel_col = st.columns([2, 1])

# ---------- Panel kanan ----------
with panel_col:
    st.markdown("1. Klik peta → **titik jemput** (biru tua)\n"
                "2. Klik lagi → **titik antar** (biru, urut sesuai klik)\n"
                "3. Pilih cara menjalankan rute")
    n = len(s.points)
    if n == 0:
        st.info("Klik sebuah tempat untuk menjadikannya titik jemput.")
    elif n == 1:
        st.info("Sekarang klik titik antar (minimal satu).")
    else:
        st.info(f"{n - 1} titik antar dipilih. Klik lagi untuk menambah.")

    ready = n >= 2
    b1, b2 = st.columns(2)
    b1.button("Sesuai Urutan", disabled=not ready, on_click=run, args=("order",), use_container_width=True)
    b2.button("Otomatis (Greedy)", disabled=not ready, on_click=run, args=("greedy",), use_container_width=True)
    b3, b4 = st.columns(2)
    b3.button("Bandingkan", disabled=not ready, on_click=run, args=("compare",), use_container_width=True)
    b4.button("Ulang", on_click=reset, use_container_width=True)

    if len(s.results) == 2:
        diff = s.results[0]["total"] - s.results[1]["total"]
        if abs(diff) < 0.005:
            st.success("Kedua cara sama panjang.")
        elif diff > 0:
            st.success(f"Greedy lebih pendek {diff:.2f} km.")
        else:
            st.warning(f"Sesuai Urutan lebih pendek {-diff:.2f} km (greedy tidak selalu optimal).")

    for res in s.results:
        names = ["Jemput"] + [f"Antar {i}" for i in res["order"]]
        st.subheader(res["label"])
        st.caption("Urutan kunjungan: " + " → ".join(map(str, res["order"])))
        rows = [{"Ruas": f"{names[i]} → {names[i + 1]}", "Jarak": f"{km:.2f} km"}
                for i, km in enumerate(res["legs"])]
        rows.append({"Ruas": "TOTAL", "Jarak": f"{res['total']:.2f} km"})
        st.table(rows)

# ---------- Peta kiri ----------
with map_col:
    # Peta dasar SELALU sama (tidak bergantung pada titik), supaya komponen peta
    # tidak di-reset dan posisi/zoom pilihan pengguna tetap terjaga.
    m = folium.Map(location=DEFAULT_CENTER, zoom_start=14, tiles="OpenStreetMap")

    # Marker dan garis rute dimasukkan lewat FeatureGroup yang terpisah dari peta dasar.
    fg = folium.FeatureGroup(name="rute")
    for res in s.results:
        folium.PolyLine(res["line"], color=res["color"], weight=5, opacity=0.8).add_to(fg)

    for i, (lat, lng) in enumerate(s.points):
        bg = "#1e3a8a" if i == 0 else "#3b82f6"
        label = "J" if i == 0 else i
        html = (f'<div style="width:28px;height:28px;border-radius:50%;background:{bg};color:#fff;'
                f'border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4);display:flex;'
                f'align-items:center;justify-content:center;font:700 13px sans-serif">{label}</div>')
        folium.Marker((lat, lng), icon=folium.DivIcon(html=html, icon_size=(28, 28),
                                                      icon_anchor=(14, 14))).add_to(fg)

    out = st_folium(m, feature_group_to_add=fg, height=600, use_container_width=True,
                    key="map", returned_objects=["last_clicked"])

    # klik baru -> tambah titik
    click = out.get("last_clicked")
    if click and click != s.last_click:
        s.last_click = click
        s.points.append((click["lat"], click["lng"]))
        s.results = []
        st.rerun()
