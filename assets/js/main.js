// Titik masuk: muat data, pasang filter global, dan routing hash antarhalaman.
import { multiSelect } from "./components.js";
import { S, filtered, load, onChange, setFilter } from "./state.js";
import * as clustering from "./pages/clustering.js";
import * as eksplorasi from "./pages/eksplorasi.js";
import * as evaluasi from "./pages/evaluasi.js";
import * as overview from "./pages/overview.js";
import * as prediksi from "./pages/prediksi.js";

const PAGES = {
  overview: [overview, "Overview · ringkasan kondisi kemiskinan"],
  eksplorasi: [eksplorasi, "Eksplorasi Data · statistik deskriptif dan distribusi"],
  clustering: [clustering, "Hasil Clustering · AHC Ward, K = 2"],
  prediksi: [prediksi, "Prediksi Model · regresi logistik Firth"],
  evaluasi: [evaluasi, "Evaluasi Model · LOOCV 154 iterasi"],
};
const host = document.getElementById("page");
const current = () => (PAGES[location.hash.slice(1)] ? location.hash.slice(1) : "overview");

function draw() {
  const key = current(), rows = filtered();
  document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.page === key));
  document.getElementById("page-sub").textContent = PAGES[key][1];
  document.getElementById("f-count").textContent = `${rows.length} dari ${S.all.length} kab/kota`;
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
  const ms = [
    multiSelect(document.getElementById("f-prov"), "Provinsi", provs, "Semua provinsi", (v) => setFilter("prov", v)),
    multiSelect(document.getElementById("f-status"), "Status wilayah", ["Kabupaten", "Kota"], "Kabupaten & Kota", (v) => setFilter("status", v)),
    multiSelect(document.getElementById("f-kel"), "Kelompok kemiskinan", ["Rendah", "Tinggi"], "Rendah & Tinggi", (v) => setFilter("kel", v)),
  ];
  const cari = document.getElementById("f-cari");
  let tm; cari.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(() => setFilter("cari", cari.value), 200); });
  document.getElementById("f-reset").addEventListener("click", () => {
    ms.forEach((m) => m.reset()); cari.value = ""; S.f = { prov: [], status: [], kel: [], cari: "" }; draw();
  });

  onChange(draw);
  window.addEventListener("hashchange", () => { document.body.classList.remove("nav-open"); draw(); window.scrollTo(0, 0); });
  document.getElementById("hamburger").addEventListener("click", () => document.body.classList.toggle("nav-open"));
  document.getElementById("scrim").addEventListener("click", () => document.body.classList.remove("nav-open"));
  draw();
}
init();
