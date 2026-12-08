// Titik masuk: muat data, pasang filter, dan routing hash antarhalaman.
// Setiap tab punya daftar filter sendiri; filter yang tidak relevan disembunyikan dan tidak dipakai.
import { comboBox, multiSelect } from "./components.js";
import { S, filtered, load, onChange, setFilter, setPilih, terpilih } from "./state.js";
import * as clustering from "./pages/clustering.js";
import * as eksplorasi from "./pages/eksplorasi.js";
import * as evaluasi from "./pages/evaluasi.js";
import * as overview from "./pages/overview.js";
import * as prapemrosesan from "./pages/prapemrosesan.js";
import * as prediksi from "./pages/prediksi.js";

// [modul, subjudul, filter yang dipakai, keterangan cakupan filter]
const PAGES = {
  overview: [overview, "Overview · ringkasan kondisi dan hasil utama", ["prov", "status", "cari"], "Filter mengubah KPI, grafik, dan insight."],
  eksplorasi: [eksplorasi, "Eksplorasi Data · karakteristik data sebelum clustering", ["prov", "status"], "Data asli sebelum imputasi; belum ada pembagian kelompok."],
  prapemrosesan: [prapemrosesan, "Prapemrosesan · imputasi, transformasi, standardisasi, dummy", [], ""],
  clustering: [clustering, "Hasil Clustering · AHC Ward, K = 2", ["prov", "status", "kel", "cari"], "Filter mengubah KPI, ringkasan kelompok, scatter, dan daftar anggota. Struktur dendrogram tetap 154 kab/kota."],
  prediksi: [prediksi, "Prediksi Model · regresi logistik Firth", [], ""],
  evaluasi: [evaluasi, "Evaluasi Model · LOOCV 154 iterasi", ["prov"], "Metrik model selalu dari 154 kab/kota; filter provinsi hanya untuk daftar salah klasifikasi."],
};
const host = document.getElementById("page");
const current = () => (PAGES[location.hash.slice(1)] ? location.hash.slice(1) : "overview");
let combo;

function aturFilterbar(key) {
  const f = PAGES[key][2];
  S.aktif = f;
  const bar = document.getElementById("filterbar");
  bar.hidden = !f.length;
  ["prov", "status", "kel", "cari"].forEach((k) => (document.getElementById(`f-${k}`).hidden = !f.includes(k)));
  document.getElementById("f-hint").textContent = PAGES[key][3];
  bar.style.setProperty("--n", f.length);
}

function draw() {
  const key = current();
  aturFilterbar(key);
  const rows = filtered();
  // Kab/kota yang disorot dilepas bila tidak lagi termasuk filter tab ini.
  if (S.pilih !== null && PAGES[key][2].includes("cari") && !rows.some((w) => w.id === S.pilih)) S.pilih = null;
  document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.page === key));
  document.getElementById("page-sub").textContent = PAGES[key][1];
  document.getElementById("f-count").textContent = `${rows.length} dari ${S.all.length} kab/kota`;
  if (combo) combo.set(terpilih());
  host.querySelectorAll(".js-plotly-plot").forEach((el) => Plotly.purge(el));
  PAGES[key][0].render(host, rows);
}

function waitPlotly() {
  return new Promise((res) => { const t = () => (window.Plotly ? res() : setTimeout(t, 30)); t(); });
}

async function init() {
  try { await Promise.all([load(), waitPlotly()]); }
  catch (e) { host.innerHTML = `<div class="card empty">Gagal memuat data (${e.message}). Jalankan lewat server web, bukan dibuka langsung sebagai file.</div>`; return; }

  const provs = [...new Set(S.all.map((w) => w.provinsi))].sort();
  const ms = {
    prov: multiSelect(document.getElementById("f-prov"), "Provinsi", provs, "Semua provinsi", (v) => setFilter("prov", v)),
    status: multiSelect(document.getElementById("f-status"), "Status wilayah", ["Kabupaten", "Kota"], "Kabupaten & Kota", (v) => setFilter("status", v)),
    kel: multiSelect(document.getElementById("f-kel"), "Kelompok hasil clustering", ["Rendah", "Tinggi"], "Rendah & Tinggi", (v) => setFilter("kel", v)),
  };
  // Dipakai halaman (mis. klik batang provinsi) agar tampilan filter ikut berubah.
  window.__setFilterUI = (k, v) => { ms[k].set(v); setFilter(k, v); };
  combo = comboBox(document.getElementById("f-cari"), filtered, (id) => setPilih(id));

  document.getElementById("f-reset").addEventListener("click", () => {
    Object.values(ms).forEach((m) => m.reset());
    S.f = { prov: [], status: [], kel: [] }; S.pilih = null; draw();
  });

  onChange(draw);
  window.addEventListener("hashchange", () => { document.body.classList.remove("nav-open"); draw(); window.scrollTo(0, 0); });
  document.getElementById("hamburger").addEventListener("click", () => document.body.classList.toggle("nav-open"));
  document.getElementById("scrim").addEventListener("click", () => document.body.classList.remove("nav-open"));
  draw();
}
init();
