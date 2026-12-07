import { S } from "../state.js";
import { C, empty, esc, fmt, kpi, layout, plot } from "../utils.js";

let kunci = "metrik_prevalensi";

export function render(host, rows) {
  const mf = S.data.model_final, ma = S.data.model_awal, m = mf[kunci], m0 = ma[kunci];
  const beda = (a, b) => `model awal ${fmt(b, 4)} (${a - b >= 0 ? "+" : ""}${fmt(a - b, 4)})`;
  const UKUR = [["Accuracy", "akurasi"], ["Sensitivity", "sensitivitas"], ["Specificity", "spesifisitas"], ["Balanced accuracy", "balanced_accuracy"]];
  host.innerHTML = `
    <div class="controls"><div><label class="lbl">Ambang klasifikasi</label><div class="seg" id="v-amb">
      <button data-k="metrik_prevalensi" class="${kunci === "metrik_prevalensi" ? "on" : ""}">Prevalensi (0,3636)</button>
      <button data-k="metrik_05" class="${kunci === "metrik_05" ? "on" : ""}">Standar 0,5</button></div></div></div>
    <div class="grid g5">
      ${kpi("ROC-AUC (LOOCV)", fmt(mf.auc, 4), `CI95 ${fmt(mf.auc_ci[0], 4)} – ${fmt(mf.auc_ci[1], 4)}`, "teal")}
      ${UKUR.map(([l, k]) => kpi(l, fmt(m[k], 4), beda(m[k], m0[k]))).join("")}
    </div>
    <p class="note" style="margin:-6px 0 12px">Seluruh metrik dihitung dari probabilitas LOOCV 154 iterasi pada seluruh data (tidak terpengaruh filter).</p>
    <div class="grid g2"><div class="card"><div id="v-cm" class="chart"></div></div><div class="card"><div id="v-roc" class="chart"></div></div></div>
    <h2 class="sec">Model awal vs model final</h2>
    <div class="grid g32">
      <div class="card"><div class="tbl-wrap" style="max-height:none"><table class="tbl"><thead><tr><th>Ukuran</th><th>Model awal</th><th>Model final</th></tr></thead><tbody>
        <tr><td>Spesifikasi</td><td>Logit MLE, X1–X5</td><td>Firth, X1–X5 + 9 dummy provinsi</td></tr>
        <tr><td>R² McFadden</td><td>${fmt(ma.r2_mcfadden, 4)}</td><td><b>${fmt(mf.r2.mcfadden, 4)}</b></td></tr>
        <tr><td>ROC-AUC LOOCV</td><td>${fmt(ma.auc, 4)}</td><td><b>${fmt(mf.auc, 4)}</b></td></tr>
        ${[...UKUR, ["Indeks Youden", "youden"], ["Presisi", "presisi"]].map(([l, k]) => `<tr><td>${l}</td><td>${fmt(m0[k], 4)}</td><td><b>${fmt(m[k], 4)}</b></td></tr>`).join("")}
        <tr><td>Total salah klasifikasi</td><td>${m0.FP + m0.FN} (FP ${m0.FP}, FN ${m0.FN})</td><td><b>${m.FP + m.FN}</b> (FP ${m.FP}, FN ${m.FN})</td></tr>
      </tbody></table></div></div>
      <div class="card"><div id="v-bar" class="chart"></div></div>
    </div>
    <div class="card" style="margin-bottom:14px"><h3>Uji model final</h3><ul>
      <li>Uji simultan PLR: χ² = ${fmt(mf.uji_simultan.chi2, 4)}, df = 14, p &lt; 0,0001. Blok dummy provinsi χ² = ${fmt(mf.uji_blok_prov.chi2, 4)} (p &lt; 0,0001); blok X1–X5 χ² = ${fmt(mf.uji_blok_x.chi2, 4)} (p = ${fmt(mf.uji_blok_x.p, 4)}).</li>
      <li>Hosmer–Lemeshow: χ² = ${fmt(mf.hosmer_lemeshow.chi2, 4)}, df = 8, p = ${fmt(mf.hosmer_lemeshow.p, 4)}, jadi kalibrasi layak.</li>
      <li>Pseudo R²: McFadden ${fmt(mf.r2.mcfadden, 4)} · Cox–Snell ${fmt(mf.r2.cox_snell, 4)} · Nagelkerke ${fmt(mf.r2.nagelkerke, 4)}.</li></ul></div>
    <h2 class="sec">Sebaran kesalahan klasifikasi per provinsi (ambang prevalensi, mengikuti filter)</h2>
    <div id="v-salah"></div>`;

  plot("v-cm", [{ type: "heatmap", z: [[m.TN, m.FP], [m.FN, m.TP]], x: ["Prediksi Rendah", "Prediksi Tinggi"], y: ["Aktual Rendah", "Aktual Tinggi"],
    colorscale: [[0, "#EEF3FA"], [1, C.Rendah]], showscale: false, xgap: 3, ygap: 3,
    text: [[`TN<br><b>${m.TN}</b>`, `FP<br><b>${m.FP}</b>`], [`FN<br><b>${m.FN}</b>`, `TP<br><b>${m.TP}</b>`]], texttemplate: "%{text}", textfont: { size: 15 },
    hovertemplate: "%{y} · %{x}: %{z}<extra></extra>" }],
  layout({ title: { text: `Confusion matrix model final · ambang ${fmt(m.ambang, 4)}` }, height: 380, yaxis: { autorange: "reversed" } }));

  plot("v-roc", [
    { type: "scatter", mode: "lines", x: [0, 1], y: [0, 1], name: "Acak", line: { color: "#9CA3AF", dash: "dash", width: 1 }, hoverinfo: "skip" },
    { type: "scatter", mode: "lines", x: ma.roc.fpr, y: ma.roc.tpr, name: `Model awal (AUC ${fmt(ma.auc, 4)})`, line: { color: "#9CA3AF", width: 2 } },
    { type: "scatter", mode: "lines", x: mf.roc.fpr, y: mf.roc.tpr, name: `Model final Firth (AUC ${fmt(mf.auc, 4)})`, line: { color: C.navy, width: 2.5 } },
    ...[["Prevalensi", mf.metrik_prevalensi, "circle"], ["0,5", mf.metrik_05, "diamond"]].map(([n, q, s]) => ({
      type: "scatter", mode: "markers", x: [1 - q.spesifisitas], y: [q.sensitivitas], name: `Ambang ${n}`,
      marker: { size: 11, color: C.Tinggi, symbol: s, line: { color: "#fff", width: 1.5 } } })),
  ], layout({ title: { text: "Kurva ROC hasil LOOCV" }, height: 380, xaxis: { title: "1 − Specificity (FPR)", range: [0, 1] }, yaxis: { title: "Sensitivity (TPR)", range: [0, 1.02] },
    legend: { orientation: "v", x: 0.98, xanchor: "right", y: 0.04, yanchor: "bottom", bgcolor: "rgba(255,255,255,.9)" } }));

  const ks = ["akurasi", "sensitivitas", "spesifisitas", "balanced_accuracy"], lb = ["Accuracy", "Sensitivity", "Specificity", "Balanced acc."];
  plot("v-bar", [["Model awal", m0, "#B8C2D1"], ["Model final", m, C.navy]].map(([n, q, c]) => ({
    type: "bar", name: n, x: lb, y: ks.map((k) => q[k]), marker: { color: c }, text: ks.map((k) => fmt(q[k], 3)), textposition: "outside", cliponaxis: false })),
  layout({ title: { text: "Perbandingan kinerja" }, barmode: "group", height: 380, yaxis: { range: [0, 1.05] } }));

  const salah = rows.filter((w) => w.salah), el = document.getElementById("v-salah");
  if (!salah.length) { el.innerHTML = empty("Tidak ada salah klasifikasi pada wilayah terfilter."); }
  else {
    const agg = {};
    for (const w of salah) { agg[w.provinsi] ??= { "Positif palsu": 0, "Negatif palsu": 0 }; agg[w.provinsi][w.jenis_salah]++; }
    const p = Object.entries(agg).map(([k, v]) => ({ k, ...v, t: v["Positif palsu"] + v["Negatif palsu"] })).sort((a, b) => a.t - b.t);
    el.innerHTML = `<div class="grid g32"><div class="card"><div id="v-prov" class="chart"></div></div>
      <div class="card"><div class="tbl-wrap" style="max-height:${Math.max(280, 70 + p.length * 40)}px"><table class="tbl"><thead><tr><th>Provinsi</th><th>Kab/Kota</th><th>Aktual</th><th>Prediksi</th><th class="num">Prob.</th></tr></thead><tbody>
      ${salah.sort((a, b) => a.provinsi.localeCompare(b.provinsi) || a.prob_loocv - b.prob_loocv).map((w) => `<tr><td>${esc(w.provinsi)}</td><td>${esc(w.kabkota)}</td><td><span class="badge ${w.kelompok}">${w.kelompok}</span></td><td>${w.pred_final}</td><td class="num">${fmt(w.prob_loocv, 4)}</td></tr>`).join("")}
      </tbody></table></div></div></div>`;
    plot("v-prov", [
      ...[["Positif palsu", C.Rendah, "aktual Rendah, diprediksi Tinggi"], ["Negatif palsu", C.Tinggi, "aktual Tinggi, diprediksi Rendah"]].map(([k, c, ket]) => ({
        type: "bar", orientation: "h", name: `${k} (${ket})`, y: p.map((d) => d.k), x: p.map((d) => d[k]),
        marker: { color: c, line: { color: "#fff", width: 2 } }, text: p.map((d) => d[k] || ""), textposition: "inside", insidetextfont: { color: "#fff" },
        hovertemplate: `%{y} · ${k}: %{x}<extra></extra>` })),
      { type: "scatter", mode: "text", y: p.map((d) => d.k), x: p.map((d) => d.t), text: p.map((d) => `  Total ${d.t}`), textposition: "middle right", showlegend: false, hoverinfo: "skip" },
    ], layout({ barmode: "stack", height: Math.max(240, 100 + p.length * 38), xaxis: { title: "Jumlah kab/kota", dtick: 1, range: [0, Math.max(...p.map((d) => d.t)) + 2.5] }, bargap: 0.35,
      legend: { orientation: "h", x: 0, xanchor: "left", y: 1.02, yanchor: "bottom", traceorder: "normal" }, margin: { t: 50 } }));
  }

  document.querySelectorAll("#v-amb button").forEach((b) => b.addEventListener("click", () => { kunci = b.dataset.k; render(host, rows); }));
}
