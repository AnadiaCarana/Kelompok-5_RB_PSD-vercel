import { renderTable } from "../components.js";
import { C, LABEL, corr, empty, fmt, layout, mean, plot, quantile, sd } from "../utils.js";

const VARS = ["P1", "P2", "X1", "X2", "X3", "X4_pdrb"];
const UI = { v: "P1", pisah: true, kor: "asli" };

function hist(rows, v, nb) {
  const all = rows.map((w) => w[v]), lo = Math.min(...all), hi = Math.max(...all);
  const size = (hi - lo) / nb || 1;
  const xbins = { start: lo, end: hi + size * 1e-6, size };
  return ["Rendah", "Tinggi"].map((k) => ({
    type: "histogram", name: k, x: rows.filter((w) => w.kelompok === k).map((w) => w[v]), xbins, autobinx: false,
    marker: { color: C[k], line: { color: "#fff", width: 1 } }, hovertemplate: `${k}: %{y} kab/kota<br>%{x}<extra></extra>`,
  }));
}

export function render(host, rows) {
  if (!rows.length) { host.innerHTML = empty(); return; }
  host.innerHTML = `
    <div class="controls">
      <div><label class="lbl" for="e-var">Variabel</label><select id="e-var">${VARS.map((v) => `<option value="${v}" ${v === UI.v ? "selected" : ""}>${LABEL[v]}</option>`).join("")}</select></div>
      <div><label class="lbl">Pisahkan menurut</label><div class="seg" id="e-pisah"><button data-v="1" class="${UI.pisah ? "on" : ""}">Kelompok</button><button data-v="0" class="${UI.pisah ? "" : "on"}">Tanpa pemisah</button></div></div>
    </div>
    <div class="grid g32"><div class="card"><div id="e-hist" class="chart"></div></div><div class="card"><div id="e-box" class="chart"></div></div></div>
    <h2 class="sec">Distribusi seluruh variabel</h2>
    <div class="legend-inline" style="margin:-4px 0 10px"><span><i style="background:var(--rendah)"></i>Rendah</span><span><i style="background:var(--tinggi)"></i>Tinggi</span><span>(ditumpuk)</span></div>
    <div class="grid g3">${VARS.map((v) => `<div class="card"><div id="e-sm-${v}" class="chart" style="min-height:230px"></div></div>`).join("")}</div>
    <div class="grid g32">
      <div class="card"><div class="controls" style="margin-bottom:4px"><div><label class="lbl">Data korelasi</label><div class="seg" id="e-kor">
        <button data-v="asli" class="${UI.kor === "asli" ? "on" : ""}">Sebelum imputasi (seperti laporan)</button><button data-v="imp" class="${UI.kor === "imp" ? "on" : ""}">Setelah imputasi</button></div></div></div>
        <div id="e-corr" class="chart"></div></div>
      <div class="card"><h3>Statistik deskriptif</h3><div class="tbl-wrap" style="max-height:none"><table class="tbl"><thead><tr><th>Var</th><th class="num">n</th><th class="num">Rata-rata</th><th class="num">SD</th><th class="num">Min</th><th class="num">Median</th><th class="num">Maks</th></tr></thead>
        <tbody>${VARS.map((v) => { const a = rows.map((w) => w[v]); return `<tr><td>${v === "X4_pdrb" ? "X4" : v}</td><td class="num">${a.length}</td><td class="num">${fmt(mean(a), 3)}</td><td class="num">${a.length > 1 ? fmt(sd(a), 3) : "-"}</td><td class="num">${fmt(Math.min(...a), 2)}</td><td class="num">${fmt(quantile(a, 0.5), 2)}</td><td class="num">${fmt(Math.max(...a), 2)}</td></tr>`; }).join("")}</tbody></table></div>
        <p class="note">X4 dalam satuan asli (juta Rp); model regresi memakai ln(X4). X1, X2, X3 sudah diimputasi untuk 12 kab/kota (Tahap B2 notebook).</p></div>
    </div>
    <h2 class="sec">Tabel kabupaten/kota</h2><div class="card" id="e-tabel"></div>`;

  const utama = () => {
    const v = UI.v;
    const tr = UI.pisah ? hist(rows, v, 20) : [{ type: "histogram", x: rows.map((w) => w[v]), nbinsx: 20, name: v, marker: { color: C.Kabupaten, line: { color: "#fff", width: 1 } } }];
    plot("e-hist", tr, layout({ title: { text: `Histogram ${v === "X4_pdrb" ? "X4" : v}` }, barmode: "stack", height: 360, showlegend: UI.pisah,
      xaxis: { title: LABEL[v] }, yaxis: { title: "Jumlah kab/kota" } }));
    plot("e-box", ["Rendah", "Tinggi"].map((k) => { const d = rows.filter((w) => w.kelompok === k); return {
      type: "box", name: k, y: d.map((w) => w[v]), text: d.map((w) => w.kabkota), boxpoints: "all", jitter: 0.4, pointpos: 0,
      marker: { color: C[k], size: 5 }, hovertemplate: "%{text}: %{y:.2f}<extra></extra>" }; }),
    layout({ title: { text: `Boxplot ${v === "X4_pdrb" ? "X4" : v} per kelompok` }, height: 360, showlegend: false, yaxis: { title: v === "X4_pdrb" ? "X4" : v } }));
  };
  const korelasi = () => {
    const cols = ["P1", "P2", "X1", "X2", "X3", "X4_pdrb", "X5"];
    const d = UI.kor === "asli" ? rows.map((w) => ({ ...w, X1: w.X1_asli, X2: w.X2_asli, X3: w.X3_asli })) : rows;
    const z = corr(d, cols), lab = ["P1", "P2", "X1", "X2", "X3", "X4", "X5"];
    plot("e-corr", [{ type: "heatmap", z, x: lab, y: lab, zmin: -1, zmax: 1, xgap: 2, ygap: 2,
      colorscale: [[0, C.Rendah], [0.5, "#F1F3F5"], [1, "#D9622B"]], text: z.map((r) => r.map((v) => (v === null ? "" : fmt(v, 2)))),
      texttemplate: "%{text}", hovertemplate: "%{y} vs %{x}: r = %{z:.3f}<extra></extra>" }],
    layout({ title: { text: `Heatmap korelasi Pearson (${rows.length} kab/kota)` }, height: 430, yaxis: { autorange: "reversed" }, xaxis: { side: "bottom" } }));
  };
  utama(); korelasi();
  VARS.forEach((v) => plot(`e-sm-${v}`, hist(rows, v, 15).map((t) => ({ ...t, showlegend: false })),
    layout({ title: { text: LABEL[v], font: { size: 12 } }, barmode: "stack", height: 230, margin: { l: 40, r: 10, t: 32, b: 30 } })));
  renderTable(document.getElementById("e-tabel"), rows);

  document.getElementById("e-var").addEventListener("change", (e) => { UI.v = e.target.value; utama(); });
  document.querySelectorAll("#e-pisah button").forEach((b) => b.addEventListener("click", () => {
    UI.pisah = b.dataset.v === "1"; document.querySelectorAll("#e-pisah button").forEach((x) => x.classList.toggle("on", x === b)); utama(); }));
  document.querySelectorAll("#e-kor button").forEach((b) => b.addEventListener("click", () => {
    UI.kor = b.dataset.v; document.querySelectorAll("#e-kor button").forEach((x) => x.classList.toggle("on", x === b)); korelasi(); }));
}
