import { S } from "../state.js";
import { C, esc, fmt, kpi, layout, mean, plot } from "../utils.js";

let tab = "Rendah";

export function render(host, rows) {
  const cl = S.data.clustering, all = S.all;
  const prof = (k) => {
    const d = all.filter((w) => w.kelompok === k), P1 = d.map((w) => w.P1), P2 = d.map((w) => w.P2);
    const pd = d.map((w) => w.X4_pdrb).sort((a, b) => a - b);
    return { n: d.length, p1: mean(P1), p1a: Math.min(...P1), p1b: Math.max(...P1), p2: mean(P2), p2a: Math.min(...P2), p2b: Math.max(...P2),
      x1: mean(d.map((w) => w.X1)), x2: mean(d.map((w) => w.X2)), pdrb: (pd[(pd.length - 1) >> 1] + pd[pd.length >> 1]) / 2, kota: d.filter((w) => w.X5).length };
  };
  const R = prof("Rendah"), T = prof("Tinggi");
  const ket = { Rendah: "Padat pada P1 di bawah ±1,4 dan P2 di bawah 0,30. Termasuk Kota Batam dan seluruh Kepulauan Riau.",
    Tinggi: "Menyebar lebar sampai P1 4,00 dan P2 1,15 (Nias Utara). Aceh menyumbang 19 anggota, disusul Sumatera Utara 10 dan Bengkulu 8." };
  const kartu = (k, p) => `<div class="card"><h3><span class="badge ${k}">${k}</span> &nbsp;${p.n} kab/kota</h3><ul>
    <li>P1 rata-rata <b>${fmt(p.p1, 4)}</b> (rentang ${fmt(p.p1a)} sampai ${fmt(p.p1b)})</li>
    <li>P2 rata-rata <b>${fmt(p.p2, 4)}</b> (rentang ${fmt(p.p2a)} sampai ${fmt(p.p2b)})</li>
    <li>Rata-rata X1 ${fmt(p.x1, 1)}% · X2 ${fmt(p.x2, 1)}% · median PDRB/kapita ${fmt(p.pdrb, 1)} juta Rp · ${p.kota} kota</li><li>${ket[k]}</li></ul></div>`;

  host.innerHTML = `
    <p class="intro">Pengelompokan memakai <b>Agglomerative Hierarchical Clustering metode Ward</b> pada P1 dan P2 yang distandardisasi Z-score, dipotong pada <b>K = 2</b>. Label Tinggi diberikan ke cluster dengan rata-rata P1 + P2 terbesar.</p>
    <div class="grid g4">
      ${kpi("Kelompok Rendah", `${R.n} wilayah`, `${fmt(R.n / all.length * 100, 2)}% dari ${all.length} kab/kota`, "rendah")}
      ${kpi("Kelompok Tinggi", `${T.n} wilayah`, `${fmt(T.n / all.length * 100, 2)}% dari ${all.length} kab/kota`, "tinggi")}
      ${kpi("Silhouette K = 2", fmt(cl.silhouette[0].silhouette, 4), "tertinggi untuk K = 2 sampai 7")}
      ${kpi("Jarak Ward 2→1", fmt(cl.jarak_merge_terakhir[0]), `vs ${fmt(cl.jarak_merge_terakhir[1])} pada 3→2`, "teal")}
    </div>
    <div class="grid g32"><div class="card"><div id="c-scat" class="chart"></div></div><div class="card"><div id="c-sil" class="chart"></div></div></div>
    <div class="grid g2">${kartu("Rendah", R)}${kartu("Tinggi", T)}</div>
    <h2 class="sec">Daftar anggota kelompok (mengikuti filter)</h2>
    <div class="card"><div class="tabs seg" id="c-tabs">${["Rendah", "Tinggi"].map((k) => `<button data-k="${k}" class="${k === tab ? "on" : ""}">${k} (${rows.filter((w) => w.kelompok === k).length})</button>`).join("")}</div>
      <div id="c-list"></div></div>`;

  plot("c-scat", ["Rendah", "Tinggi"].map((k) => { const d = rows.filter((w) => w.kelompok === k); return {
    type: "scatter", mode: "markers", name: `${k} (${d.length})`, x: d.map((w) => w.P1), y: d.map((w) => w.P2),
    text: d.map((w) => `<b>${esc(w.kabkota)}</b><br>${esc(w.provinsi)}`), marker: { color: C[k], size: 9, line: { color: "#fff", width: 1.5 } },
    hovertemplate: "%{text}<br>P1 %{x:.2f} · P2 %{y:.2f}<extra></extra>" }; }),
  layout({ title: { text: "Scatter P1 vs P2 hasil AHC Ward" }, height: 440, xaxis: { title: "P1 · Indeks Kedalaman Kemiskinan" }, yaxis: { title: "P2 · Indeks Keparahan Kemiskinan" },
    shapes: [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: 0.295, y1: 0.295, line: { color: "#9CA3AF", dash: "dot", width: 1.5 } }],
    annotations: [{ xref: "paper", x: 1, y: 0.295, yanchor: "bottom", xanchor: "right", text: "batas P2 ≈ 0,29 | 0,30", showarrow: false, font: { color: C.muted, size: 11 } }] }));

  const s = cl.silhouette;
  plot("c-sil", [{ type: "scatter", mode: "lines+markers+text", x: s.map((r) => r.K), y: s.map((r) => r.silhouette),
    text: s.map((r) => fmt(r.silhouette, 3)), textposition: "top center", line: { color: C.navy, width: 2 }, marker: { color: C.navy, size: 9 },
    customdata: s.map((r) => r.ukuran.join(", ")), hovertemplate: "K = %{x}: %{y:.4f}<br>ukuran [%{customdata}]<extra></extra>" }],
  layout({ title: { text: "Evaluasi jumlah cluster (silhouette)" }, height: 440, showlegend: false, xaxis: { title: "Jumlah cluster (K)", dtick: 1 }, yaxis: { title: "Silhouette", range: [0.4, 0.63] } }));

  const daftar = () => {
    const d = rows.filter((w) => w.kelompok === tab).sort((a, b) => a.provinsi.localeCompare(b.provinsi) || a.P1 - b.P1);
    document.getElementById("c-list").innerHTML = `<div class="tbl-wrap" style="max-height:380px"><table class="tbl"><thead><tr><th>Provinsi</th><th>Kabupaten/Kota</th><th>Status</th><th class="num">P1</th><th class="num">P2</th></tr></thead><tbody>
      ${d.map((w) => `<tr><td>${esc(w.provinsi)}</td><td>${esc(w.kabkota)}</td><td>${w.status}</td><td class="num">${fmt(w.P1)}</td><td class="num">${fmt(w.P2)}</td></tr>`).join("") || `<tr><td colspan="5" class="empty">Tidak ada anggota pada filter ini</td></tr>`}</tbody></table></div>`;
  };
  daftar();
  document.querySelectorAll("#c-tabs button").forEach((b) => b.addEventListener("click", () => {
    tab = b.dataset.k; document.querySelectorAll("#c-tabs button").forEach((x) => x.classList.toggle("on", x === b)); daftar(); }));
}
