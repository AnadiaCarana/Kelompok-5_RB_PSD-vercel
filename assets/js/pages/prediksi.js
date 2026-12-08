import { S } from "../state.js";
import { C, esc, fmt, kpi, layout, plot } from "../utils.js";

const NAMA = { X1: "X1 · Pendidikan < SMA", X2: "X2 · Bekerja di pertanian", X3: "X3 · Tidak bekerja",
  X4: "X4 · ln PDRB per kapita", X5: "X5 · Status kota", Provinsi: "Efek provinsi" };
const LABEL_VAR = { X1: "X1 · % pendidikan < SMA", X2: "X2 · % bekerja di pertanian", X3: "X3 · % tidak bekerja", X4: "X4 · ln PDRB per kapita", X5: "X5 · status kota (1 = kota)" };
// Dummy provinsi ditulis apa adanya (D_Aceh, dst.), sama dengan notebook dan laporan.
const labelVar = (v) => LABEL_VAR[v] || v;
const AWAM = {
  X1: "Makin banyak penduduk miskin berpendidikan &lt; SMA, makin besar kemungkinan masuk kelompok Tinggi",
  X2: "Porsi bekerja di pertanian", X3: "Porsi tidak bekerja", X4: "PDRB per kapita", X5: "Status kota",
};
// Bahasa awam: hanya yang signifikan diberi kalimat; angka dibulatkan ("sekitar … kali").
function tafsir(r, acuan) {
  if (r.p_PLR >= 0.05) return `<span class="tidak">${r.variabel.startsWith("D_") ? `Tidak berbeda nyata dengan ${esc(acuan)}` : "Tidak berpengaruh nyata"}</span>`;
  if (!r.variabel.startsWith("D_")) return AWAM[r.variabel] || "";
  const kali = r.ExpB >= 1 ? r.ExpB : 1 / r.ExpB, n = kali >= 10 ? fmt(Math.round(kali), 0) : fmt(kali, 0);
  return r.ExpB >= 1
    ? `Kemungkinan masuk kelompok Tinggi <b>lebih besar</b>, sekitar ${n} kali dibanding ${esc(acuan)}`
    : `Kemungkinan masuk kelompok Tinggi <b>lebih kecil</b>, sekitar ${n} kali lebih rendah dibanding ${esc(acuan)}`;
}

export function render(host) {
  const provs = [...new Set(S.all.map((w) => w.provinsi))].sort();
  // Kab/kota yang dipilih memakai pilihan bersama (S.pilih), jadi sinkron dengan Overview & Hasil Clustering.
  let w = S.all.find((x) => x.id === S.pilih);
  if (!w) { w = S.all.filter((x) => x.provinsi === provs[0]).sort((a, b) => a.kabkota.localeCompare(b.kabkota))[0]; S.pilih = w.id; }
  const daftar = S.all.filter((x) => x.provinsi === w.provinsi).sort((a, b) => a.kabkota.localeCompare(b.kabkota));
  const mf = S.data.model_final, amb = S.data.meta.ambang_prevalensi, ambP = fmt(amb * 100, 2) + "%";
  const kls = (k) => (k === "Tinggi" ? "tinggi" : "rendah"), sesuai = w.pred_final === w.kelompok;
  const imp = new Set(w.imputasi), tanda = (v) => (imp.has(v) ? " *" : "");
  const ketSesuai = sesuai ? "prediksi model sama dengan hasil clustering"
    : w.kelompok === "Rendah" ? "diprediksi Tinggi, padahal hasil clustering Rendah (positif palsu)" : "diprediksi Rendah, padahal hasil clustering Tinggi (negatif palsu)";

  host.innerHTML = `
    <div class="controls">
      <div><label class="lbl" for="p-prov">Provinsi</label><select id="p-prov">${provs.map((p) => `<option ${p === w.provinsi ? "selected" : ""}>${esc(p)}</option>`).join("")}</select></div>
      <div style="min-width:260px"><label class="lbl" for="p-kab">Kabupaten/Kota</label><select id="p-kab">${daftar.map((d) => `<option value="${d.id}" ${d.id === w.id ? "selected" : ""}>${esc(d.kabkota)}</option>`).join("")}</select></div>
    </div>
    <div class="grid g4">
      ${kpi("Peluang masuk kelompok Tinggi", fmt(w.prob_loocv * 100, 1) + "%", `${w.prob_loocv >= amb ? "≥" : "<"} ambang ${ambP}`, kls(w.pred_final))}
      ${kpi("Prediksi model", w.pred_final, `jika ambang 50%: ${w.pred_final_05}`, kls(w.pred_final))}
      ${kpi("Kelompok hasil clustering", w.kelompok, `P1 ${fmt(w.P1)} · P2 ${fmt(w.P2)}`, kls(w.kelompok))}
      ${kpi("Kesesuaian prediksi", sesuai ? "Sesuai" : "Tidak sesuai", ketSesuai, sesuai ? "teal" : "")}
    </div>
    <div class="explain"><b>Cara membaca</b><ul>
      <li><b>Peluang masuk kelompok Tinggi</b> adalah probabilitas (0–100%) bahwa ${esc(w.kabkota)} diprediksi masuk kelompok Tinggi berdasarkan X1–X5 dan provinsinya. Peluang ini dihitung dengan LOOCV: model dilatih <i>tanpa</i> wilayah ini lalu dipakai menebaknya, jadi model tidak "melihat jawaban" lebih dulu.</li>
      <li><b>Prediksi model</b> = Tinggi bila peluang ≥ ${ambP} (proporsi kab/kota Tinggi di data, dasar ambangnya dijelaskan di Evaluasi Model); di bawah itu Rendah.</li>
      <li><b>Kesesuaian prediksi</b> membandingkan prediksi model dengan kelompok hasil clustering, yang dianggap sebagai status sebenarnya. <i>Sesuai</i> berarti keduanya sama. <i>Tidak sesuai</i> ada dua jenis: <b>positif palsu</b> (model menebak Tinggi, hasil clustering Rendah) dan <b>negatif palsu</b> (model menebak Rendah, hasil clustering Tinggi).</li></ul></div>
    <div class="grid g23">
      <div>
        <div class="card" style="margin-bottom:14px"><h3>Karakteristik ${esc(w.kabkota)}</h3><ul>
          <li>${esc(w.provinsi)} · ${w.status}</li>
          <li>X1 pendidikan &lt; SMA: <b>${fmt(w.X1)}%</b>${tanda("X1")}</li>
          <li>X2 bekerja di pertanian: <b>${fmt(w.X2)}%</b>${tanda("X2")}</li>
          <li>X3 tidak bekerja: <b>${fmt(w.X3)}%</b>${tanda("X3")}</li>
          <li>X4 PDRB per kapita: <b>Rp${fmt(w.X4_pdrb)} juta</b> (ln = ${fmt(w.X4_ln, 3)})</li>
          <li>Peluang menurut model awal (tanpa provinsi): ${fmt(w.prob_loocv_awal * 100, 1)}% → ${w.pred_awal}</li></ul>
          ${imp.size ? '<p class="note">* nilai hasil imputasi (lihat tab Prapemrosesan)</p>' : ""}</div>
        <div class="card"><div id="p-gauge" class="chart" style="min-height:230px"></div></div>
      </div>
      <div class="card"><div id="p-kontrib" class="chart"></div>
        <p class="note">Batang menunjukkan seberapa besar tiap faktor mendorong peluang ${esc(w.kabkota)} ke arah Tinggi (oranye) atau Rendah (biru), dibanding kab/kota dengan nilai rata-rata. Untuk X: koefisien × (nilai wilayah − rata-rata 154 kab/kota). Efek provinsi: koefisien dummy dibanding ${S.data.meta.provinsi_acuan}. Satuannya log-odds (skala sebelum diubah menjadi peluang).</p></div>
    </div>

    <h2 class="sec">Faktor yang memengaruhi peluang masuk kelompok Tinggi (uji parsial)</h2>
    <p class="intro">Model memakai X1–X5 dan 9 dummy provinsi dengan acuan ${S.data.meta.provinsi_acuan}. Regresi logistik Firth dipakai karena Kepulauan Riau tidak punya anggota Tinggi (pemisahan sempurna), sehingga regresi logistik biasa tidak menghasilkan koefisien yang wajar.</p>
    <div class="card" style="margin-bottom:14px"><div id="p-or" class="chart"></div>
      <p class="note">Titik = odds ratio, garis = CI 95%. Berwarna = signifikan (oranye menaikkan, biru menurunkan peluang Tinggi); abu-abu = tidak signifikan karena CI melewati garis 1.</p></div>
      <div class="card"><div class="tbl-wrap" style="max-height:none"><table class="tbl"><thead><tr><th>Variabel</th><th class="num">B</th><th class="num">Odds ratio Exp(B)</th><th class="num">CI 95%</th><th class="num">p (PLR)</th><th>Signifikan?</th><th>Artinya</th></tr></thead><tbody>
      ${mf.koefisien.filter((r) => r.variabel !== "const").map((r) => `${r.variabel === "D_Aceh" ? `<tr class="grp-row"><td colspan="7">Dummy provinsi (bernilai 1 jika kab/kota berada di provinsi tersebut; acuan: ${esc(S.data.meta.provinsi_acuan)})</td></tr>` : ""}<tr><td>${esc(labelVar(r.variabel))}</td><td class="num">${fmt(r.B, 4)}</td><td class="num">${fmt(r.ExpB, 4)}</td><td class="num">${fmt(r.CI_bawah, 3)} – ${fmt(r.CI_atas, 3)}</td><td class="num">${r.p_PLR < 0.0001 ? "&lt; 0,0001" : fmt(r.p_PLR, 4)}</td><td class="${r.p_PLR < 0.05 ? "ya" : "tidak"}">${r.p_PLR < 0.05 ? "Ya" : "Tidak"}</td><td class="wrap">${tafsir(r, S.data.meta.provinsi_acuan)}</td></tr>`).join("")}
      </tbody></table></div>
      <p class="note"><b>Signifikan</b> = p &lt; 0,05 (uji parsial PLR); setara dengan CI 95% odds ratio yang tidak memuat 1. <b>Artinya</b> ditulis dalam bahasa sehari-hari dan hanya untuk faktor yang signifikan. Provinsi selalu dibandingkan dengan ${S.data.meta.provinsi_acuan} untuk kab/kota yang kondisi X1–X5-nya sama. Angka "sekitar … kali" berasal dari odds ratio (contoh: Aceh 26,95 ≈ 27 kali; Sumatera Barat 0,1357 ≈ 1/7, jadi sekitar 7 kali lebih rendah). Secara statistik yang dibandingkan adalah <i>odds</i> (perbandingan peluang Tinggi dengan peluang Rendah), sehingga "kali" di sini tidak sama persis dengan selisih persentase peluang.</p></div>`;

  plot("p-gauge", [{ type: "indicator", mode: "gauge+number", value: w.prob_loocv * 100, number: { suffix: "%", valueformat: ".1f", font: { color: C.navy } },
    gauge: { axis: { range: [0, 100], ticksuffix: "%" }, bar: { color: C[w.pred_final], thickness: 0.3 },
      threshold: { line: { color: C.navy, width: 3 }, value: amb * 100 },
      steps: [{ range: [0, amb * 100], color: "#EAF1FA" }, { range: [amb * 100, 100], color: "#FDF0E6" }] } }],
  layout({ title: { text: `Peluang masuk kelompok Tinggi (garis = ambang ${ambP})` }, height: 230, margin: { t: 50, b: 10, l: 30, r: 30 } }));

  const k = w.kontribusi, urut = Object.keys(k).sort((a, b) => k[a] - k[b]);
  const lim = Math.max(...Object.values(k).map(Math.abs)) * 1.3 + 0.1;
  plot("p-kontrib", [{ type: "bar", orientation: "h", y: urut.map((v) => NAMA[v]), x: urut.map((v) => k[v]),
    marker: { color: urut.map((v) => (k[v] > 0 ? C.Tinggi : C.Rendah)) }, text: urut.map((v) => (k[v] > 0 ? "+" : "") + fmt(k[v])),
    textposition: "outside", cliponaxis: false, textfont: { color: C.ink }, hovertemplate: "%{y}: %{x:+.3f} log-odds<extra></extra>" }],
  layout({ title: { text: `Faktor pendorong peluang ${esc(w.kabkota)}` }, height: 360, showlegend: false,
    xaxis: { title: "← ke arah Rendah · ke arah Tinggi →", range: [-lim, lim], zeroline: true, zerolinecolor: "#9CA3AF" } }));

  const rs = mf.koefisien.filter((r) => r.variabel !== "const");
  const warna = (r) => (r.p_PLR < 0.05 ? (r.ExpB > 1 ? C.Tinggi : C.Rendah) : "#9CA3AF");
  plot("p-or", [
    ...rs.map((r) => ({ type: "scatter", mode: "lines", x: [r.CI_bawah, r.CI_atas], y: [labelVar(r.variabel), labelVar(r.variabel)], line: { color: warna(r), width: 2 }, hoverinfo: "skip", showlegend: false })),
    { type: "scatter", mode: "markers", x: rs.map((r) => r.ExpB), y: rs.map((r) => labelVar(r.variabel)), showlegend: false,
      marker: { size: 10, color: rs.map(warna), line: { color: "#fff", width: 1.5 } },
      customdata: rs.map((r) => [r.CI_bawah, r.CI_atas, r.p_PLR]),
      hovertemplate: "%{y}<br>Odds ratio %{x:.4f}<br>CI 95% %{customdata[0]:.4f} – %{customdata[1]:.4f}<br>p PLR %{customdata[2]:.4f}<extra></extra>" }],
  layout({ title: { text: "Odds ratio dan CI 95% per variabel" }, height: 470, margin: { l: 10 },
    xaxis: { type: "log", range: [-3.2, 2.4], title: "Odds ratio (skala log; garis titik-titik = 1 = tidak berpengaruh)" }, yaxis: { autorange: "reversed", automargin: true },
    shapes: [{ type: "line", x0: 1, x1: 1, yref: "paper", y0: 0, y1: 1, line: { color: C.muted, dash: "dot" } }] }));

  document.getElementById("p-prov").addEventListener("change", (e) => {
    const p = S.all.filter((x) => x.provinsi === e.target.value).sort((a, b) => a.kabkota.localeCompare(b.kabkota))[0];
    S.pilih = p.id; render(host);
  });
  document.getElementById("p-kab").addEventListener("change", (e) => { S.pilih = +e.target.value; render(host); });
}
