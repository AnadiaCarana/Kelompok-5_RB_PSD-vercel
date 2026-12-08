import { profilCard, peringkat } from "../profil.js";
import { S, terpilih } from "../state.js";
import { C, PROV_SINGKAT, countBy, empty, esc, fmt, kpi, layout, plot } from "../utils.js";

const pct = (a, b) => (b ? (a / b) * 100 : 0);
const UI = { mode: "jumlah" }; // "jumlah" atau "persen"

export function render(host, rows) {
  const n = rows.length, nt = rows.filter((w) => w.Y === 1).length, nr = n - nt;
  const st = countBy(rows, "status"), w0 = terpilih();
  const agg = {};
  for (const w of rows) { agg[w.provinsi] ??= { n: 0, t: 0 }; agg[w.provinsi].n++; agg[w.provinsi].t += w.Y; }
  const prov = Object.entries(agg).map(([k, a]) => ({ k, ...a, r: a.n - a.t, pc: pct(a.t, a.n) }))
    .sort((a, b) => a.pc - b.pc || b.n - a.n);

  host.innerHTML = `
    <div class="grid g4">
      ${kpi("Kab/kota dianalisis", n, `${st.Kabupaten || 0} kabupaten · ${st.Kota || 0} kota`)}
      ${kpi("Provinsi tercakup", prov.length, `dari ${S.data.meta.n_provinsi} provinsi Pulau Sumatera`, "teal")}
      ${kpi("Kelompok Tinggi", nt, `${fmt(pct(nt, n), 1)}% dari kab/kota terpilih`, "tinggi")}
      ${kpi("Kelompok Rendah", nr, `${fmt(pct(nr, n), 1)}% dari kab/kota terpilih`, "rendah")}
    </div>
    ${profilCard(w0)}
    ${n ? `<div class="controls"><div><label class="lbl">Tampilkan grafik sebagai</label><div class="seg" id="ov-mode">
      <button data-v="jumlah" class="${UI.mode === "jumlah" ? "on" : ""}">Jumlah kab/kota</button><button data-v="persen" class="${UI.mode === "persen" ? "on" : ""}">Persen</button></div></div></div>
    <div class="grid g32">
      <div class="card"><div id="ov-prov" class="chart"></div><p class="note">${UI.mode === "jumlah"
        ? "Panjang batang = jumlah kab/kota di provinsi itu, dibagi menjadi Rendah (biru) dan Tinggi (oranye). Pilih <b>Persen</b> untuk membandingkan provinsi yang jumlah kab/kotanya berbeda secara adil."
        : "Setiap batang = 100% kab/kota di provinsi itu, sehingga provinsi besar dan kecil bisa dibandingkan langsung."} Klik batang untuk memfilter provinsi; klik lagi untuk melepas.</p></div>
      <div class="card"><div id="ov-status" class="chart"></div></div></div>
    <div class="card" id="ov-insight"></div>` : empty()}`;
  if (!n) return;

  // Proporsi Rendah–Tinggi per provinsi (100% bertumpuk). Sebelumnya hanya % Tinggi yang digambar dengan satu warna
  // sehingga semua batang tampak "Tinggi"; perhitungannya benar, tetapi tampilannya menyesatkan.
  const sel = new Set(S.f.prov), lbl = (d) => {
    const nm = PROV_SINGKAT[d.k] || d.k, on = sel.has(d.k) || (w0 && w0.provinsi === d.k);
    return on ? `<b>${nm}</b>` : nm;
  };
  const jml = UI.mode === "jumlah";
  if (jml) prov.sort((a, b) => a.t - b.t || a.n - b.n);
  const maxN = Math.max(...prov.map((d) => d.n));
  plot("ov-prov", ["Rendah", "Tinggi"].map((k) => ({
    type: "bar", orientation: "h", name: k, y: prov.map(lbl),
    x: prov.map((d) => { const v = k === "Tinggi" ? d.t : d.r; return jml ? v : pct(v, d.n); }),
    customdata: prov.map((d) => [d.k, k === "Tinggi" ? d.t : d.r, d.n, pct(k === "Tinggi" ? d.t : d.r, d.n)]),
    marker: { color: C[k], line: { color: prov.map((d) => (w0 && w0.provinsi === d.k ? C.navy : "#fff")), width: prov.map((d) => (w0 && w0.provinsi === d.k ? 2.5 : 1)) } },
    text: prov.map((d) => { const v = k === "Tinggi" ? d.t : d.r; return v ? (jml ? `${v}` : `${v} (${fmt(pct(v, d.n), 0)}%)`) : ""; }),
    textposition: "inside", insidetextanchor: "middle", textfont: { color: "#fff", size: 12 },
    hovertemplate: `%{customdata[0]}<br>${k}: %{customdata[1]} dari %{customdata[2]} kab/kota (%{customdata[3]:.1f}%)<extra></extra>`,
  })).concat(jml ? [{ type: "scatter", mode: "text", y: prov.map(lbl), x: prov.map((d) => d.n), text: prov.map((d) => `  ${d.n}`),
    textposition: "middle right", textfont: { color: C.muted, size: 11 }, showlegend: false, hoverinfo: "skip" }] : []),
  layout({ title: { text: jml ? "Jumlah kab/kota kelompok Rendah dan Tinggi per provinsi" : "Proporsi kelompok Rendah dan Tinggi per provinsi" },
    barmode: "stack", height: Math.max(260, 90 + prov.length * 34),
    xaxis: jml ? { title: "Jumlah kab/kota (angka abu-abu = total provinsi)", range: [0, maxN * 1.1], dtick: 5 } : { title: "% kab/kota dalam provinsi", range: [0, 100], ticksuffix: "%" },
    yaxis: { automargin: true }, bargap: 0.28,
    legend: { orientation: "h", x: 0, xanchor: "left", y: 1.0, yanchor: "bottom", traceorder: "normal" }, margin: { t: 64 } }));
  document.getElementById("ov-prov").on("plotly_click", (e) => {
    const p = e.points[0].customdata[0], cur = S.f.prov;
    window.__setFilterUI("prov", cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]);
  });

  const stt = ["Kabupaten", "Kota"].filter((s) => st[s]);
  plot("ov-status", ["Rendah", "Tinggi"].map((k) => {
    const y = stt.map((s) => rows.filter((w) => w.kelompok === k && w.status === s).length);
    return { type: "bar", name: k, x: stt, y: jml ? y : y.map((v, i) => pct(v, st[stt[i]])), customdata: y.map((v, i) => [v, pct(v, st[stt[i]])]),
      marker: { color: C[k], line: { color: "#fff", width: 1 } },
      text: y.map((v, i) => (v ? (jml ? `${v}` : `${v} (${fmt(pct(v, st[stt[i]]), 0)}%)`) : "")), textposition: "inside", insidetextanchor: "middle", textfont: { color: "#fff" },
      hovertemplate: `%{x} · ${k}: %{customdata[0]} kab/kota (%{customdata[1]:.1f}%)<extra></extra>` };
  }), layout({ title: { text: jml ? "Jumlah kab/kota menurut status wilayah" : "Proporsi kelompok menurut status wilayah" }, barmode: "stack", height: Math.max(260, 90 + prov.length * 34),
    yaxis: jml ? { title: "Jumlah kab/kota" } : { title: "% kab/kota", range: [0, 100], ticksuffix: "%" }, bargap: 0.4,
    legend: { orientation: "h", x: 0, xanchor: "left", y: 1.0, yanchor: "bottom", traceorder: "normal" }, margin: { t: 64 } }));

  // ---------- Insight dinamis ----------
  const tot = S.all.length, totT = S.all.filter((w) => w.Y === 1).length;
  const li = [];
  li.push(`Dari <b>${n}</b> kab/kota terpilih, <b>${nt} (${fmt(pct(nt, n), 1)}%)</b> masuk kelompok Tinggi${n < tot ? `, dibanding ${fmt(pct(totT, tot), 1)}% untuk seluruh Sumatera` : ""}.`);
  if (prov.length > 1) {
    const hi = prov[prov.length - 1], lo = prov[0];
    li.push(`Proporsi Tinggi terbesar di <b>${esc(hi.k)}</b> (${hi.t} dari ${hi.n}, ${fmt(hi.pc, 1)}%) dan terkecil di <b>${esc(lo.k)}</b> (${lo.t} dari ${lo.n}, ${fmt(lo.pc, 1)}%).`);
  } else {
    const semua = Object.entries(S.all.reduce((o, w) => { (o[w.provinsi] ??= [0, 0])[0]++; o[w.provinsi][1] += w.Y; return o; }, {}))
      .map(([k, [a, t]]) => [k, t / a]).sort((a, b) => b[1] - a[1]);
    const rk = 1 + semua.findIndex(([k]) => k === prov[0].k);
    li.push(`<b>${esc(prov[0].k)}</b>: ${prov[0].t} dari ${prov[0].n} kab/kota (${fmt(prov[0].pc, 1)}%) masuk Tinggi, peringkat ${rk} dari 10 provinsi.`);
  }
  if (st.Kabupaten && st.Kota) {
    const tk = rows.filter((w) => w.status === "Kabupaten" && w.Y).length, tc = rows.filter((w) => w.status === "Kota" && w.Y).length;
    li.push(`Proporsi Tinggi pada kabupaten ${fmt(pct(tk, st.Kabupaten), 1)}% (${tk}/${st.Kabupaten}), pada kota ${fmt(pct(tc, st.Kota), 1)}% (${tc}/${st.Kota}).`);
  }
  const p1 = [...rows].sort((a, b) => b.P1 - a.P1)[0], p2 = [...rows].sort((a, b) => b.P2 - a.P2)[0];
  li.push(`P1 tertinggi: <b>${esc(p1.kabkota)}</b> (${fmt(p1.P1)}); P2 tertinggi: <b>${esc(p2.kabkota)}</b> (${fmt(p2.P2)}).`);
  if (w0) li.push(`${esc(w0.kabkota)} berada di kelompok <b>${w0.kelompok}</b>, peringkat P1 ke-${peringkat(w0, "P1")} dan P2 ke-${peringkat(w0, "P2")} dari 154 kab/kota.`);
  document.querySelectorAll("#ov-mode button").forEach((b) => b.addEventListener("click", () => { UI.mode = b.dataset.v; render(host, rows); }));
  const mf = S.data.model_final;
  document.getElementById("ov-insight").innerHTML = `<h3>Insight (mengikuti filter)</h3><ul>${li.map((x) => `<li>${x}</li>`).join("")}</ul>
    <p class="note">Hasil model untuk seluruh 154 kab/kota (tidak berubah oleh filter): faktor yang signifikan adalah X1 (pendidikan penduduk miskin &lt; SMA) dan provinsi (Aceh dan Bengkulu lebih tinggi, Sumatera Barat lebih rendah dibanding Sumatera Utara). ROC-AUC LOOCV ${fmt(mf.auc, 4)}.</p>`;
}
