import { S } from "../state.js";
import { C, esc, fmt, kpi, layout, plot } from "../utils.js";

const NAMA = { X1: "X1 · Pendidikan < SMA", X2: "X2 · Bekerja di pertanian", X3: "X3 · Tidak bekerja",
  X4: "X4 · ln PDRB per kapita", X5: "X5 · Status kota", Provinsi: "Efek provinsi" };
const UI = { prov: null, id: null };

export function render(host, rows) {
  const sumber = rows.length ? rows : S.all;
  const provs = [...new Set(sumber.map((w) => w.provinsi))].sort();
  if (!provs.includes(UI.prov)) UI.prov = provs[0];
  const daftar = sumber.filter((w) => w.provinsi === UI.prov).sort((a, b) => a.kabkota.localeCompare(b.kabkota));
  if (!daftar.some((w) => w.id === UI.id)) UI.id = daftar[0].id;
  const w = S.all.find((x) => x.id === UI.id), mf = S.data.model_final, amb = S.data.meta.ambang_prevalensi;
  const kls = (k) => (k === "Tinggi" ? "tinggi" : "rendah"), cocok = w.pred_final === w.kelompok;
  const imp = new Set(w.imputasi), tanda = (v) => (imp.has(v) ? " *" : "");

  host.innerHTML = `
    <div class="controls">
      <div><label class="lbl" for="p-prov">Provinsi</label><select id="p-prov">${provs.map((p) => `<option ${p === UI.prov ? "selected" : ""}>${esc(p)}</option>`).join("")}</select></div>
      <div style="min-width:260px"><label class="lbl" for="p-kab">Kabupaten/Kota</label><select id="p-kab">${daftar.map((d) => `<option value="${d.id}" ${d.id === UI.id ? "selected" : ""}>${esc(d.kabkota)}</option>`).join("")}</select></div>
    </div>
    <div class="grid g4">
      ${kpi("Probabilitas Tinggi (LOOCV)", fmt(w.prob_loocv * 100, 1) + "%", `ambang prevalensi ${fmt(amb, 4)}`, kls(w.pred_final))}
      ${kpi("Klasifikasi model", w.pred_final, `pada ambang 0,5: ${w.pred_final_05}`, kls(w.pred_final))}
      ${kpi("Kelompok aktual (AHC)", w.kelompok, `P1 ${fmt(w.P1)} · P2 ${fmt(w.P2)}`, kls(w.kelompok))}
      ${kpi("Kecocokan", cocok ? "Tepat" : "Meleset", cocok ? "prediksi = status AHC" : w.kelompok === "Rendah" ? "positif palsu" : "negatif palsu", cocok ? "teal" : "")}
    </div>
    <div class="grid g23">
      <div>
        <div class="card"><h3>Karakteristik ${esc(w.kabkota)}</h3><ul>
          <li>Provinsi ${esc(w.provinsi)} · ${w.status}</li>
          <li>X1 pendidikan &lt; SMA: <b>${fmt(w.X1)}%</b>${tanda("X1")}</li>
          <li>X2 bekerja di pertanian: <b>${fmt(w.X2)}%</b>${tanda("X2")}</li>
          <li>X3 tidak bekerja: <b>${fmt(w.X3)}%</b>${tanda("X3")}</li>
          <li>X4 PDRB per kapita: <b>${fmt(w.X4_pdrb)} juta Rp</b> (ln = ${fmt(w.X4_ln, 3)})</li>
          <li>Probabilitas model awal (tanpa provinsi): ${fmt(w.prob_loocv_awal * 100, 1)}% → ${w.pred_awal}</li></ul>
          ${imp.size ? '<p class="note">* nilai hasil imputasi</p>' : ""}</div>
        <div class="card"><div id="p-gauge" class="chart" style="min-height:230px"></div></div>
      </div>
      <div class="card"><div id="p-kontrib" class="chart"></div>
        <p class="note">Kontribusi X = B × (nilai wilayah − rata-rata 154 kab/kota), dari koefisien Firth pada seluruh data. Efek provinsi = koefisien dummy relatif terhadap ${S.data.meta.provinsi_acuan}. Probabilitas yang ditampilkan berasal dari LOOCV, yaitu model yang dilatih tanpa wilayah ini.</p></div>
    </div>
    <h2 class="sec">Prediktor model final: regresi logistik Firth</h2>
    <p class="intro">Model memakai <b>X1</b> (% penduduk miskin usia 15+ berpendidikan &lt; SMA), <b>X2</b> (% bekerja di sektor pertanian), <b>X3</b> (% tidak bekerja), <b>X4</b> (ln PDRB per kapita), <b>X5</b> (status kota), dan <b>9 dummy provinsi</b> dengan acuan ${S.data.meta.provinsi_acuan}. Firth dipakai karena Kepulauan Riau tidak punya anggota Tinggi (pemisahan sempurna), sehingga MLE biasa tidak konvergen.</p>
    <div class="grid g2"><div class="card"><div id="p-or" class="chart"></div></div>
      <div class="card"><div class="tbl-wrap" style="max-height:460px"><table class="tbl"><thead><tr><th>Variabel</th><th class="num">B</th><th class="num">Exp(B)</th><th class="num">CI 95%</th><th class="num">p (PLR)</th><th>Arah</th></tr></thead><tbody>
      ${mf.koefisien.filter((r) => r.variabel !== "const").map((r) => `<tr><td>${r.variabel}</td><td class="num">${fmt(r.B, 4)}</td><td class="num">${fmt(r.ExpB, 4)}</td><td class="num">${fmt(r.CI_bawah, 3)} – ${fmt(r.CI_atas, 3)}</td><td class="num">${r.p_PLR < 0.0001 ? "&lt; 0,0001" : fmt(r.p_PLR, 4)}</td><td>${r.B > 0 ? "↑" : "↓"} Tinggi${r.p_PLR < 0.05 ? " <b>(sig.)</b>" : ""}</td></tr>`).join("")}
      </tbody></table></div></div></div>`;

  plot("p-gauge", [{ type: "indicator", mode: "gauge+number", value: w.prob_loocv * 100, number: { suffix: "%", valueformat: ".1f" },
    gauge: { axis: { range: [0, 100] }, bar: { color: C[w.pred_final], thickness: 0.3 },
      threshold: { line: { color: C.navy, width: 3 }, value: amb * 100 },
      steps: [{ range: [0, amb * 100], color: "#EAF1FA" }, { range: [amb * 100, 100], color: "#FDF0E6" }] } }],
  layout({ title: { text: "Peluang masuk kelompok Tinggi" }, height: 230, margin: { t: 50, b: 10, l: 30, r: 30 } }));

  const k = w.kontribusi, urut = Object.keys(k).sort((a, b) => k[a] - k[b]);
  const lim = Math.max(...Object.values(k).map(Math.abs)) * 1.3 + 0.1;
  plot("p-kontrib", [{ type: "bar", orientation: "h", y: urut.map((v) => NAMA[v]), x: urut.map((v) => k[v]),
    marker: { color: urut.map((v) => (k[v] > 0 ? C.Tinggi : C.Rendah)) }, text: urut.map((v) => (k[v] > 0 ? "+" : "") + fmt(k[v])),
    textposition: "outside", cliponaxis: false, hovertemplate: "%{y}: %{x:+.3f} log-odds<extra></extra>" }],
  layout({ title: { text: `Kontribusi variabel untuk ${esc(w.kabkota)}` }, height: 360, showlegend: false,
    xaxis: { title: "Kontribusi log-odds (oranye ↑ peluang Tinggi, biru ↓)", range: [-lim, lim], zeroline: true, zerolinecolor: "#9CA3AF" } }));

  const rs = mf.koefisien.filter((r) => r.variabel !== "const");
  const warna = (r) => (r.p_PLR < 0.05 ? (r.ExpB > 1 ? C.Tinggi : C.Rendah) : "#9CA3AF");
  plot("p-or", [
    ...rs.map((r) => ({ type: "scatter", mode: "lines", x: [r.CI_bawah, r.CI_atas], y: [r.variabel, r.variabel], line: { color: warna(r), width: 2 }, hoverinfo: "skip", showlegend: false })),
    { type: "scatter", mode: "markers", x: rs.map((r) => r.ExpB), y: rs.map((r) => r.variabel), showlegend: false,
      marker: { size: 10, color: rs.map(warna), line: { color: "#fff", width: 1.5 } },
      customdata: rs.map((r) => [r.CI_bawah, r.CI_atas, r.p_PLR]),
      hovertemplate: "%{y}<br>Exp(B) %{x:.4f}<br>CI 95% %{customdata[0]:.4f} – %{customdata[1]:.4f}<br>p PLR %{customdata[2]:.4f}<extra></extra>" }],
  layout({ title: { text: "Odds ratio dan CI 95% (berwarna = signifikan, abu-abu = tidak)" }, height: 460,
    xaxis: { type: "log", range: [-3.2, 2.4], title: "Exp(B), skala log · CI profile penalized likelihood" }, yaxis: { autorange: "reversed" },
    shapes: [{ type: "line", x0: 1, x1: 1, yref: "paper", y0: 0, y1: 1, line: { color: C.muted, dash: "dot" } }] }));

  document.getElementById("p-prov").addEventListener("change", (e) => { UI.prov = e.target.value; UI.id = null; render(host, rows); });
  document.getElementById("p-kab").addEventListener("change", (e) => { UI.id = +e.target.value; render(host, rows); });
}
