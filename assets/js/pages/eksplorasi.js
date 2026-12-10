import { renderTable } from "../components.js";
import { C, LABEL, PROV_SINGKAT, corr, empty, fmt, layout, mean, plot, quantile, sd } from "../utils.js";

const VARS = ["P1", "P2", "X1", "X2", "X3", "X4_pdrb"];
const UI = { v: "P1", by: "none" };
const nm = (v) => (v === "X4_pdrb" ? "X4" : v);

const asli = (w, v) => (w[`${v}_asli`] !== undefined ? w[`${v}_asli`] : w[v]);
const ada = (rows, v) => rows.map((w) => asli(w, v)).filter((x) => x !== null && x !== undefined);
const WARNA_STATUS = { Kabupaten: C.Kabupaten, Kota: C.Kota };

// Sumber data untuk dicantumkan di bawah setiap visualisasi
const SUMBER_KEMISKINAN = "BPS, <i>Data dan Informasi Kemiskinan Kabupaten/Kota Tahun 2025</i> (Katalog 3205014)";
const SUMBER_PDRB = "BPS, <i>Tinjauan Regional Berdasarkan PDRB Kabupaten/Kota 2021–2025, Buku 1 Pulau Sumatera</i>";
// Histogram: jumlah kelas tetap 13 untuk semua variabel
const SUMBU_X = { P1: "Indeks P1", P2: "Indeks P2", X1: "Persentase (%)", X2: "Persentase (%)", X3: "Persentase (%)", X4_pdrb: "PDRB per kapita (juta Rp)" };
const JUMLAH_KELAS = 13;
const kelasSturges = (a) => {
  const lo = Math.min(...a), hi = Math.max(...a), k = JUMLAH_KELAS;
  const size = (hi - lo) / k || 1;
  return { k, xbins: { start: lo, end: hi, size } };
};
// Hitung frekuensi tiap kelas sendiri (nilai maksimum masuk ke kelas terakhir), lalu gambar sebagai batang menempel
const frek = (a, xb, k) => {
  const n = Array(k).fill(0);
  a.forEach((x) => { n[Math.min(k - 1, Math.floor((x - xb.start) / xb.size))] += 1; });
  const tepi = (i) => xb.start + i * xb.size;
  return { x: n.map((_, i) => tepi(i) + xb.size / 2), y: n, rentang: n.map((_, i) => `${fmt(tepi(i), 2)} – ${fmt(tepi(i + 1), 2)}`) };
};
const batangHist = (a, xb, k, extra = {}) => {
  const f = frek(a, xb, k);
  return { type: "bar", x: f.x, y: f.y, width: xb.size, customdata: f.rentang, ...extra };
};
// Label frekuensi kecil di atas tiap batang (pakai total bila batang bertumpuk)
const labelFrek = (traces, ukuran) => {
  const tot = traces[0].y.map((_, i) => traces.reduce((s, t) => s + t.y[i], 0));
  return { type: "scatter", mode: "text", x: traces[0].x, y: tot, text: tot.map((n) => (n ? String(n) : "")),
    textposition: "top center", textfont: { size: ukuran, color: C.ink }, hoverinfo: "skip", showlegend: false, cliponaxis: false };
};
const atasY = (traces) => Math.max(...traces[0].y.map((_, i) => traces.reduce((s, t) => s + t.y[i], 0))) * 1.14 || 1;
const BATANG = { color: C.navy, line: { color: "rgba(255,255,255,.55)", width: 0.6 } };
const sumber = (v) => `<p class="note src">Sumber: ${v === "X4_pdrb" ? SUMBER_PDRB : v === "semua" ? `${SUMBER_KEMISKINAN}; ${SUMBER_PDRB}` : SUMBER_KEMISKINAN}, diolah Kelompok 5 RB.</p>`;

export function render(host, rows) {
  if (!rows.length) { host.innerHTML = empty(); return; }
  const nNA = rows.reduce((s, w) => s + ["X1", "X2", "X3"].filter((v) => asli(w, v) === null).length, 0);
  host.innerHTML = `
    <p class="intro">Tab ini menggambarkan data <b>apa adanya</b>: sebaran, hubungan antarvariabel, dan data kosong, <b>sebelum</b> imputasi dan sebelum kab/kota dikelompokkan. Pembagian Tinggi–Rendah baru muncul di tab Hasil Clustering.</p>
    <div class="controls">
      <div><label class="lbl" for="e-var">Variabel</label><select id="e-var">${VARS.map((v) => `<option value="${v}" ${v === UI.v ? "selected" : ""}>${LABEL[v]}</option>`).join("")}</select></div>
      <div><label class="lbl">Bandingkan menurut</label><div class="seg" id="e-by">${[["none", "Tanpa pembanding"], ["status", "Status wilayah"], ["prov", "Provinsi"]]
        .map(([k, l]) => `<button data-v="${k}" class="${UI.by === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
    </div>
    <div class="grid g32"><div class="card"><div id="e-hist" class="chart"></div><p class="note" id="e-kelas"></p><div id="e-src-hist"></div></div><div class="card"><div id="e-box" class="chart"></div><p class="note">Kotak = kuartil 1 sampai kuartil 3, garis tengah = median, garis kumis = data terjauh dalam 1,5 × IQR. Titik hanya muncul untuk pencilan (di luar 1,5 × IQR).</p><div id="e-src-box"></div></div></div>
    <h2 class="sec">Distribusi seluruh variabel</h2><p class="note" style="margin:-4px 0 10px">Histogram data asli, masing-masing 13 kelas dengan lebar sama; angka di atas batang = frekuensi. Sumbu y = frekuensi (jumlah kab/kota).</p>
    <div class="grid g3">${VARS.map((v) => `<div class="card"><div id="e-sm-${v}" class="chart" style="min-height:260px"></div>${sumber(v)}</div>`).join("")}</div>
    <div class="grid g2">
      <div class="card"><div id="e-corr" class="chart"></div><p class="note">Korelasi Pearson pada pasangan data yang lengkap (data asli, tanpa imputasi).</p>${sumber("semua")}</div>
      <div class="card"><h3>Statistik deskriptif (data asli)</h3><div class="tbl-wrap" style="max-height:none"><table class="tbl"><thead><tr><th>Var</th><th class="num">n</th><th class="num">NA</th><th class="num">Rata-rata</th><th class="num">SD</th><th class="num">Min</th><th class="num">Median</th><th class="num">Maks</th></tr></thead>
        <tbody>${VARS.map((v) => { const a = ada(rows, v); return `<tr><td>${nm(v)}</td><td class="num">${a.length}</td><td class="num">${rows.length - a.length || "-"}</td><td class="num">${a.length ? fmt(mean(a), 3) : "-"}</td><td class="num">${a.length > 1 ? fmt(sd(a), 3) : "-"}</td><td class="num">${a.length ? fmt(Math.min(...a), 2) : "-"}</td><td class="num">${a.length ? fmt(quantile(a, 0.5), 2) : "-"}</td><td class="num">${a.length ? fmt(Math.max(...a), 2) : "-"}</td></tr>`; }).join("")}</tbody></table></div>
        <p class="note">X4 = PDRB per kapita (juta Rp, satuan asli). ${nNA ? `Ada ${nNA} nilai kosong (NA) pada data terpilih; cara pengisiannya dijelaskan di laporan (Bab III Data Preprocessing).` : "Tidak ada nilai kosong pada data terpilih."}</p>${sumber("semua")}</div>
    </div>
    <h2 class="sec">Tabel kabupaten/kota (data asli)</h2><div class="card" id="e-tabel"></div>${sumber("semua")}`;

  const grup = () => {
    if (UI.by === "status") return ["Kabupaten", "Kota"].map((k) => [k, rows.filter((w) => w.status === k), WARNA_STATUS[k]]);
    if (UI.by === "prov") return [...new Set(rows.map((w) => w.provinsi))].sort().map((k) => [PROV_SINGKAT[k] || k, rows.filter((w) => w.provinsi === k), C.navy]);
    return [["Semua", rows, C.navy]];
  };
  const utama = () => {
    const v = UI.v, a = ada(rows, v), { k, xbins } = kelasSturges(a);
    document.getElementById("e-src-hist").innerHTML = sumber(v);
    document.getElementById("e-src-box").innerHTML = sumber(v);
    const g = UI.by === "status" ? grup() : [["Semua", rows, C.navy]];
    const tr = g.map(([nama, d, c]) => batangHist(ada(d, v), xbins, k, { name: nama,
      marker: { ...BATANG, color: c }, hovertemplate: `${nama}: %{y} kab/kota<br>kelas %{customdata}<extra></extra>` }));
    plot("e-hist", [...tr, labelFrek(tr, 11)],
    layout({ title: { text: `Histogram ${nm(v)}${UI.by === "status" ? " menurut status wilayah" : ""}` }, barmode: "stack", bargap: 0, height: 380, showlegend: UI.by === "status",
      xaxis: { title: { text: LABEL[v] }, ticks: "outside", range: [xbins.start, xbins.start + k * xbins.size] }, yaxis: { title: { text: "Frekuensi (jumlah kab/kota)" }, range: [0, atasY(tr)], tickformat: "d" } }));
    document.getElementById("e-kelas").textContent = `Histogram ${k} kelas dengan lebar sama (${fmt(xbins.size, 2)}), n = ${a.length}. Angka di atas batang = frekuensi kelas. Batang sengaja menempel karena data kontinu.`;
    plot("e-box", grup().map(([k, d, c]) => ({ type: "box", name: k, y: d.map((w) => asli(w, v)).filter((x) => x !== null), text: d.filter((w) => asli(w, v) !== null).map((w) => w.kabkota),
      boxpoints: "outliers", marker: { color: c, size: 6, symbol: "circle-open" }, line: { color: c }, fillcolor: "rgba(19,41,75,.06)",
      hoveron: "boxes+points", hovertemplate: "%{text}: %{y:.2f}<extra></extra>" })),
    layout({ title: { text: `Boxplot ${nm(v)}${UI.by === "prov" ? " per provinsi" : UI.by === "status" ? " per status" : ""} (titik = pencilan)` }, height: 380, showlegend: false,
      yaxis: { title: nm(v) }, xaxis: { tickangle: UI.by === "prov" ? -35 : 0 }, margin: { b: UI.by === "prov" ? 90 : 44 } }));
  };
  utama();
  VARS.forEach((v) => { const a = ada(rows, v), { k, xbins } = kelasSturges(a);
    const tr = [batangHist(a, xbins, k, { marker: BATANG, hovertemplate: "kelas %{customdata}: %{y} kab/kota<extra></extra>" })];
    plot(`e-sm-${v}`, [...tr, labelFrek(tr, 9)],
    layout({ title: { text: LABEL[v], font: { size: 12 } }, height: 260, showlegend: false, bargap: 0, margin: { l: 54, r: 10, t: 32, b: 48 },
      xaxis: { title: { text: SUMBU_X[v], font: { size: 11 } }, ticks: "outside", range: [xbins.start, xbins.start + k * xbins.size] },
      yaxis: { title: { text: "Frekuensi", font: { size: 11 } }, range: [0, atasY(tr)], tickformat: "d" } })); });

  const cols = ["P1", "P2", "X1", "X2", "X3", "X4_pdrb", "X5"], lab = ["P1", "P2", "X1", "X2", "X3", "X4", "X5"];
  const z = corr(rows.map((w) => ({ ...w, X1: w.X1_asli, X2: w.X2_asli, X3: w.X3_asli })), cols);
  plot("e-corr", [{ type: "heatmap", z, x: lab, y: lab, zmin: -1, zmax: 1, xgap: 2, ygap: 2,
    colorscale: [[0, C.Rendah], [0.5, "#F1F3F5"], [1, "#D9622B"]], text: z.map((r) => r.map((v) => (v === null ? "" : fmt(v, 2)))),
    texttemplate: "%{text}", textfont: { color: C.ink }, hovertemplate: "%{y} vs %{x}: r = %{z:.3f}<extra></extra>" }],
  layout({ title: { text: `Heatmap korelasi Pearson (${rows.length} kab/kota)` }, height: 430, yaxis: { autorange: "reversed" } }));

  renderTable(document.getElementById("e-tabel"), rows, { id: "eksplorasi", nama: "sumatera_2025_data_asli.csv",
    kolom: [["provinsi", "Provinsi"], ["kabkota", "Kabupaten/Kota"], ["status", "Status"], ["P1", "P1", 2], ["P2", "P2", 2],
      ["X1", "X1", 2], ["X2", "X2", 2], ["X3", "X3", 2], ["X4_pdrb", "X4 (PDRB/kapita)", 2]],
    nilai: (w, k) => (["X1", "X2", "X3"].includes(k) ? asli(w, k) : w[k]) });

  document.getElementById("e-var").addEventListener("change", (e) => { UI.v = e.target.value; utama(); });
  document.querySelectorAll("#e-by button").forEach((b) => b.addEventListener("click", () => {
    UI.by = b.dataset.v; document.querySelectorAll("#e-by button").forEach((x) => x.classList.toggle("on", x === b)); utama(); }));
}
