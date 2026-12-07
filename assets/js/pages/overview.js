import { S } from "../state.js";
import { C, countBy, empty, esc, fmt, kpi, layout, plot } from "../utils.js";

export function render(host, rows) {
  const n = rows.length, nr = rows.filter((w) => w.kelompok === "Rendah").length, nt = n - nr;
  const st = countBy(rows, "status"), prov = new Set(rows.map((w) => w.provinsi)).size;
  host.innerHTML = `
    <div class="grid g4">
      ${kpi("Kab/kota dianalisis", n, `${st.Kabupaten || 0} kabupaten · ${st.Kota || 0} kota`)}
      ${kpi("Kelompok Rendah", nr, `${n ? fmt(nr / n * 100, 1) : 0}% dari wilayah terpilih`, "rendah")}
      ${kpi("Kelompok Tinggi", nt, `${n ? fmt(nt / n * 100, 1) : 0}% dari wilayah terpilih`, "tinggi")}
      ${kpi("Provinsi tercakup", prov, `dari ${S.data.meta.n_provinsi} provinsi Sumatera`, "teal")}
    </div>
    ${n ? `<div class="grid g2"><div class="card"><div id="ov-kel" class="chart"></div></div><div class="card"><div id="ov-status" class="chart"></div></div></div>
    <div class="card" style="margin-bottom:14px"><div id="ov-prov" class="chart"></div></div>
    <div class="card" id="ov-insight"></div>` : empty()}`;
  if (!n) return;

  const kel = ["Rendah", "Tinggi"], v = kel.map((k) => rows.filter((w) => w.kelompok === k).length);
  plot("ov-kel", [{ type: "bar", x: kel, y: v, marker: { color: kel.map((k) => C[k]) }, width: 0.5,
    text: v.map((x) => `${x} (${fmt(x / n * 100, 1)}%)`), textposition: "outside", cliponaxis: false,
    hovertemplate: "%{x}: %{y} kab/kota<extra></extra>" }],
  layout({ title: { text: "Jumlah wilayah per kelompok kemiskinan" }, height: 340, showlegend: false,
    yaxis: { title: "Jumlah kab/kota", range: [0, Math.max(...v) * 1.2] } }));

  plot("ov-status", kel.map((k) => {
    const y = ["Kabupaten", "Kota"].map((s) => rows.filter((w) => w.kelompok === k && w.status === s).length);
    return { type: "bar", name: k, x: ["Kabupaten", "Kota"], y, marker: { color: C[k], line: { color: "#fff", width: 2 } },
      text: y.map((x) => x || ""), textposition: "inside", textangle: 0, insidetextanchor: "middle",
      hovertemplate: `${k} · %{x}: %{y}<extra></extra>` };
  }), layout({ title: { text: "Komposisi kabupaten dan kota" }, barmode: "stack", height: 340, yaxis: { title: "Jumlah kab/kota" } }));

  const agg = {};
  for (const w of rows) { agg[w.provinsi] ??= { n: 0, t: 0 }; agg[w.provinsi].n++; agg[w.provinsi].t += w.Y; }
  const p = Object.entries(agg).map(([k, a]) => ({ k, ...a, pc: a.t / a.n * 100 })).sort((a, b) => a.pc - b.pc);
  plot("ov-prov", [{ type: "bar", orientation: "h", y: p.map((d) => d.k), x: p.map((d) => d.pc), marker: { color: C.Tinggi },
    text: p.map((d) => `${fmt(d.pc, 1)}% (${d.t}/${d.n})`), textposition: "outside", cliponaxis: false,
    hovertemplate: "%{y}: %{x:.1f}% Tinggi<extra></extra>" }],
  layout({ title: { text: "Proporsi kelompok Tinggi per provinsi" }, height: Math.max(220, 60 + p.length * 32), showlegend: false,
    xaxis: { title: "% kab/kota kelompok Tinggi", range: [0, 112] } }));

  const mf = S.data.model_final, ma = S.data.model_awal;
  const ek = [...rows].sort((a, b) => b.P1 - a.P1)[0];
  document.getElementById("ov-insight").innerHTML = `<h3>Insight utama</h3><ul>
    <li>AHC Ward memisahkan 154 kab/kota menjadi <b>98 Rendah</b> dan <b>56 Tinggi</b> (silhouette 0,5897, tertinggi di antara K = 2 sampai 7). Rata-rata P1 kelompok Tinggi 1,97, sekitar 2,5 kali kelompok Rendah (0,77).</li>
    <li>Batas kedua kelompok paling tegas pada P2: maksimum Rendah 0,29 dan minimum Tinggi 0,30. Rentang P1 justru tumpang tindih (1,06 sampai 1,36), jadi keparahan lebih menentukan daripada kedalaman.</li>
    <li>Ketimpangan antarprovinsi tajam: Aceh 19 dari 23 dan Bengkulu 8 dari 10 masuk Tinggi, sementara Kepulauan Riau tidak punya satu pun.</li>
    <li>Regresi logistik Firth dengan kontrol provinsi menaikkan AUC LOOCV dari ${fmt(ma.auc, 4)} menjadi <b>${fmt(mf.auc, 4)}</b>. Di antara X1 sampai X5, hanya X1 (pendidikan &lt; SMA) yang signifikan: odds naik sekitar 5,7% per 1 poin persen.</li>
    <li>Pada data terfilter, P1 tertinggi ada di <b>${esc(ek.kabkota)}</b> (${esc(ek.provinsi)}) dengan P1 ${fmt(ek.P1)} dan P2 ${fmt(ek.P2)}.</li></ul>`;
}
