import { S } from "../state.js";
import { C, empty, esc, fmt, kpi, layout, plot } from "../utils.js";

let kunci = "metrik_prevalensi";
const pv = (p) => (p < 0.0001 ? "p &lt; 0,0001" : `p = ${fmt(p, 4)}`);

export function render(host, rows) {
  const mf = S.data.model_final, ma = S.data.model_awal, m = mf[kunci], m0 = ma[kunci];
  const mp = mf.metrik_prevalensi, m5 = mf.metrik_05, amb = S.data.meta.ambang_prevalensi;
  const nT = S.all.filter((w) => w.Y === 1).length, n = S.all.length;
  const beda = (a, b) => `model awal ${fmt(b, 4)} (${a - b >= 0 ? "+" : ""}${fmt(a - b, 4)})`;
  const UKUR = [["Akurasi", "akurasi", "proporsi tebakan yang benar"], ["Sensitivitas", "sensitivitas", "wilayah Tinggi yang tertangkap"],
    ["Spesifisitas", "spesifisitas", "wilayah Rendah yang tertebak Rendah"], ["Balanced accuracy", "balanced_accuracy", "rata-rata sensitivitas & spesifisitas"]];
  const sig = mf.koefisien.filter((r) => r.variabel !== "const" && r.p_PLR < 0.05).map((r) => r.variabel);
  const uji = [
    ["Uji simultan PLR", "Apakah seluruh prediktor (X1–X5 dan 9 dummy provinsi) <i>bersama-sama</i> memperbaiki model dibanding model tanpa prediktor?",
      `χ² = ${fmt(mf.uji_simultan.chi2, 4)}; df = ${mf.uji_simultan.df}; ${pv(mf.uji_simultan.p)}`, "Signifikan: model secara keseluruhan bermakna."],
    ["Uji blok dummy provinsi", "Setelah X1–X5 ada di model, apakah faktor provinsi (9 dummy diuji sekaligus) masih menambah daya jelas?",
      `χ² = ${fmt(mf.uji_blok_prov.chi2, 4)}; df = ${mf.uji_blok_prov.df}; ${pv(mf.uji_blok_prov.p)}`, "Signifikan: provinsi adalah penyumbang terbesar daya jelas model."],
    ["Uji blok X1–X5", "Setelah provinsi dikontrol, apakah kelima variabel sosial-ekonomi bersama-sama masih berpengaruh?",
      `χ² = ${fmt(mf.uji_blok_x.chi2, 4)}; df = ${mf.uji_blok_x.df}; ${pv(mf.uji_blok_x.p)}`, "Signifikan: X1–X5 tetap berguna, terutama karena X1."],
    ["Hosmer–Lemeshow", "Apakah peluang yang diprediksi model sesuai dengan kejadian sebenarnya (kalibrasi)?",
      `χ² = ${fmt(mf.hosmer_lemeshow.chi2, 4)}; df = ${mf.hosmer_lemeshow.df}; ${pv(mf.hosmer_lemeshow.p)}`, "Tidak signifikan, dan ini yang diharapkan: tidak ada bukti model tidak sesuai."],
    ["Uji parsial PLR (per variabel)", "Variabel mana yang berpengaruh bila diuji satu per satu?",
      `${sig.length} dari 14 signifikan: ${sig.join(", ")}`, `Rincian odds ratio, CI, dan p ada di tabel <a href="#prediksi">Prediksi Model</a>; tidak diulang di sini.`],
  ];

  host.innerHTML = `
    <div class="controls"><div><label class="lbl">Ambang klasifikasi</label><div class="seg" id="v-amb">
      <button data-k="metrik_prevalensi" class="${kunci === "metrik_prevalensi" ? "on" : ""}">Prevalensi (${fmt(amb, 4)})</button>
      <button data-k="metrik_05" class="${kunci === "metrik_05" ? "on" : ""}">Standar 0,5</button></div></div></div>
    <div class="explain"><b>Dasar penentuan ambang.</b> Model menghasilkan peluang 0–1; ambang menentukan mulai peluang berapa sebuah wilayah ditebak <i>Tinggi</i>.
      <ul><li><b>Ambang prevalensi ${fmt(amb, 4)}</b> = proporsi kab/kota Tinggi pada data (${nT} dari ${n}). Karena hanya sekitar 36% wilayah yang Tinggi, ambang 0,5 membuat model cenderung menebak Rendah. Dengan ambang prevalensi, wilayah Tinggi yang tertangkap naik dari ${m5.TP} menjadi ${mp.TP} dari ${nT} (sensitivitas ${fmt(m5.sensitivitas, 4)} → ${fmt(mp.sensitivitas, 4)}), dengan imbalan spesifisitas turun ${fmt(m5.spesifisitas, 4)} → ${fmt(mp.spesifisitas, 4)}.</li>
      <li>Ambang ini ditetapkan dari komposisi data, <i>bukan</i> dicari agar hasil evaluasi terlihat paling baik, sehingga tidak menimbulkan bias optimistis. Balanced accuracy kedua ambang hampir sama (${fmt(mp.balanced_accuracy, 4)} vs ${fmt(m5.balanced_accuracy, 4)}); ambang prevalensi dipakai sebagai utama karena lebih seimbang dalam menangkap wilayah Tinggi.</li></ul></div>
    <div class="grid g5">
      ${kpi("ROC-AUC (LOOCV)", fmt(mf.auc, 4), `CI 95% ${fmt(mf.auc_ci[0], 4)} – ${fmt(mf.auc_ci[1], 4)}`, "teal")}
      ${UKUR.map(([l, k, ket]) => kpi(l, fmt(m[k], 4), `${ket}; ${beda(m[k], m0[k])}`)).join("")}
    </div>
    <p class="note" style="margin:-6px 0 12px">Seluruh metrik dihitung dari peluang LOOCV 154 iterasi pada seluruh data, sehingga tidak berubah oleh filter. ROC-AUC tidak bergantung pada ambang: 0,5 = menebak acak, 1 = sempurna.</p>
    <div class="grid g2"><div class="card"><div id="v-cm" class="chart"></div></div><div class="card"><div id="v-roc" class="chart"></div></div></div>

    <h2 class="sec">Uji model final</h2>
    <div class="card" style="margin-bottom:14px"><div class="tbl-wrap" style="max-height:none"><table class="tbl"><thead><tr><th>Uji</th><th>Pertanyaan yang dijawab</th><th>Hasil</th><th>Kesimpulan (α = 0,05)</th></tr></thead><tbody>
      ${uji.map(([a, b, c, d]) => `<tr><td><b>${a}</b></td><td class="wrap">${b}</td><td>${c}</td><td class="wrap">${d}</td></tr>`).join("")}
    </tbody></table></div>
    <p class="note">Uji simultan dan uji blok memakai penalized likelihood ratio (PLR), yaitu membandingkan model lengkap dengan model yang koefisien terkaitnya dikunci = 0. Signifikan berarti p &lt; 0,05. Pada Hosmer–Lemeshow kebalikannya: p &gt; 0,05 berarti model sesuai.</p></div>

    <h2 class="sec">Model awal vs model final</h2>
    <div class="grid g32">
      <div class="card"><div class="tbl-wrap" style="max-height:none"><table class="tbl"><thead><tr><th>Ukuran</th><th>Model awal</th><th>Model final</th></tr></thead><tbody>
        <tr><td>Spesifikasi</td><td>Logit biasa, X1–X5</td><td>Firth, X1–X5 + 9 dummy provinsi</td></tr>
        <tr><td>Pseudo R² McFadden</td><td>${fmt(ma.r2_mcfadden, 4)}</td><td><b>${fmt(mf.r2.mcfadden, 4)}</b></td></tr>
        <tr><td>ROC-AUC LOOCV</td><td>${fmt(ma.auc, 4)}</td><td><b>${fmt(mf.auc, 4)}</b></td></tr>
        ${[...UKUR, ["Indeks Youden", "youden"], ["Presisi", "presisi"]].map(([l, k]) => `<tr><td>${l}</td><td>${fmt(m0[k], 4)}</td><td><b>${fmt(m[k], 4)}</b></td></tr>`).join("")}
        <tr><td>Total salah klasifikasi</td><td>${m0.FP + m0.FN} (FP ${m0.FP}, FN ${m0.FN})</td><td><b>${m.FP + m.FN}</b> (FP ${m.FP}, FN ${m.FN})</td></tr>
      </tbody></table></div>
      <p class="note"><b>Mengapa hanya satu pseudo R²?</b> McFadden, Cox–Snell, dan Nagelkerke mengukur hal yang sama (seberapa jauh model lebih baik dari model tanpa prediktor) dengan skala berbeda, jadi cukup satu. McFadden dipilih karena tersedia untuk model awal dan model final sehingga bisa dibandingkan langsung; nilai 0,2–0,4 umumnya dianggap baik. Sebagai referensi, Cox–Snell ${fmt(mf.r2.cox_snell, 4)} dan Nagelkerke ${fmt(mf.r2.nagelkerke, 4)}.</p></div>
      <div class="card"><div id="v-bar" class="chart"></div></div>
    </div>
    <h2 class="sec">Sebaran salah klasifikasi per provinsi (ambang ${kunci === "metrik_05" ? "0,5" : "prevalensi"}, mengikuti filter provinsi)</h2>
    <div id="v-salah"></div>`;

  plot("v-cm", [{ type: "heatmap", z: [[m.TN, m.FP], [m.FN, m.TP]], x: ["Prediksi Rendah", "Prediksi Tinggi"], y: ["Aktual Rendah", "Aktual Tinggi"],
    colorscale: [[0, "#EEF3FA"], [1, "#8FB3DE"]], showscale: false, xgap: 3, ygap: 3,
    text: [[`TN (benar Rendah)<br><b>${m.TN}</b>`, `FP (positif palsu)<br><b>${m.FP}</b>`], [`FN (negatif palsu)<br><b>${m.FN}</b>`, `TP (benar Tinggi)<br><b>${m.TP}</b>`]],
    texttemplate: "%{text}", textfont: { size: 14, color: C.ink }, hovertemplate: "%{y} · %{x}: %{z}<extra></extra>" }],
  layout({ title: { text: `Confusion matrix model final · ambang ${fmt(m.ambang, 4)}` }, height: 380, yaxis: { autorange: "reversed" } }));

  plot("v-roc", [
    { type: "scatter", mode: "lines", x: [0, 1], y: [0, 1], name: "Acak", line: { color: "#9CA3AF", dash: "dash", width: 1 }, hoverinfo: "skip" },
    { type: "scatter", mode: "lines", x: ma.roc.fpr, y: ma.roc.tpr, name: `Model awal (AUC ${fmt(ma.auc, 4)})`, line: { color: "#9CA3AF", width: 2 } },
    { type: "scatter", mode: "lines", x: mf.roc.fpr, y: mf.roc.tpr, name: `Model final Firth (AUC ${fmt(mf.auc, 4)})`, line: { color: C.navy, width: 2.5 } },
    ...[["prevalensi", mf.metrik_prevalensi, "circle"], ["0,5", mf.metrik_05, "diamond"]].map(([nm, q, s]) => ({
      type: "scatter", mode: "markers", x: [1 - q.spesifisitas], y: [q.sensitivitas], name: `Ambang ${nm}`,
      marker: { size: 11, color: C.Tinggi, symbol: s, line: { color: "#fff", width: 1.5 } } })),
  ], layout({ title: { text: "Kurva ROC hasil LOOCV" }, height: 380, xaxis: { title: "1 − Spesifisitas (FPR)", range: [0, 1] }, yaxis: { title: "Sensitivitas (TPR)", range: [0, 1.02] },
    legend: { orientation: "v", x: 0.98, xanchor: "right", y: 0.04, yanchor: "bottom", bgcolor: "rgba(255,255,255,.9)" } }));

  const ks = ["akurasi", "sensitivitas", "spesifisitas", "balanced_accuracy"], lb = ["Akurasi", "Sensitivitas", "Spesifisitas", "Balanced acc."];
  plot("v-bar", [["Model awal", m0, "#B8C2D1"], ["Model final", m, C.navy]].map(([nm, q, c]) => ({
    type: "bar", name: nm, x: lb, y: ks.map((k) => q[k]), marker: { color: c }, text: ks.map((k) => fmt(q[k], 3)), textposition: "outside", cliponaxis: false, textfont: { color: C.ink } })),
  layout({ title: { text: "Perbandingan kinerja" }, barmode: "group", height: 380, yaxis: { range: [0, 1.05] },
    legend: { orientation: "h", x: 0, xanchor: "left", y: 1.0, yanchor: "bottom" }, margin: { t: 64 } }));

  const predKey = kunci === "metrik_05" ? "pred_final_05" : "pred_final";
  const salah = rows.filter((w) => w[predKey] !== w.kelompok).map((w) => ({ ...w, jenis: w.kelompok === "Rendah" ? "Positif palsu" : "Negatif palsu" }));
  const el = document.getElementById("v-salah");
  if (!salah.length) { el.innerHTML = empty("Tidak ada salah klasifikasi pada provinsi terpilih."); }
  else {
    const agg = {};
    for (const w of salah) { agg[w.provinsi] ??= { "Positif palsu": 0, "Negatif palsu": 0 }; agg[w.provinsi][w.jenis]++; }
    const p = Object.entries(agg).map(([k, v]) => ({ k, ...v, t: v["Positif palsu"] + v["Negatif palsu"] })).sort((a, b) => a.t - b.t);
    el.innerHTML = `<div class="grid g2"><div class="card"><div id="v-prov" class="chart"></div></div>
      <div class="card"><div class="tbl-wrap" style="max-height:${Math.max(280, 70 + p.length * 40)}px"><table class="tbl"><thead><tr><th>Provinsi</th><th>Kab/Kota</th><th>Hasil clustering</th><th>Prediksi</th><th class="num">Peluang Tinggi</th></tr></thead><tbody>
      ${salah.sort((a, b) => a.provinsi.localeCompare(b.provinsi) || a.prob_loocv - b.prob_loocv).map((w) => `<tr><td>${esc(w.provinsi)}</td><td>${esc(w.kabkota)}</td><td><span class="badge ${w.kelompok}">${w.kelompok}</span></td><td>${w[predKey]}</td><td class="num">${fmt(w.prob_loocv * 100, 1)}%</td></tr>`).join("")}
      </tbody></table></div></div></div>`;
    plot("v-prov", [
      ...[["Positif palsu", C.Rendah, "hasil clustering Rendah, diprediksi Tinggi"], ["Negatif palsu", C.Tinggi, "hasil clustering Tinggi, diprediksi Rendah"]].map(([k, c, ket]) => ({
        type: "bar", orientation: "h", name: `${k} (${ket})`, y: p.map((d) => d.k), x: p.map((d) => d[k]),
        marker: { color: c, line: { color: "#fff", width: 2 } }, text: p.map((d) => d[k] || ""), textposition: "inside", insidetextfont: { color: "#fff" },
        hovertemplate: `%{y} · ${k}: %{x}<extra></extra>` })),
      { type: "scatter", mode: "text", y: p.map((d) => d.k), x: p.map((d) => d.t), text: p.map((d) => `  Total ${d.t}`), textposition: "middle right", textfont: { color: C.ink }, showlegend: false, hoverinfo: "skip" },
    ], layout({ barmode: "stack", height: Math.max(240, 100 + p.length * 38), xaxis: { title: "Jumlah kab/kota", dtick: 1, range: [0, Math.max(...p.map((d) => d.t)) + 2.5] }, bargap: 0.35,
      legend: { orientation: "h", x: 0, xanchor: "left", y: 1.02, yanchor: "bottom", traceorder: "normal" }, margin: { t: 50 } }));
  }

  document.querySelectorAll("#v-amb button").forEach((b) => b.addEventListener("click", () => { kunci = b.dataset.k; render(host, rows); }));
}
