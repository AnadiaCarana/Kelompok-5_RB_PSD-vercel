import { profilCard, peringkat } from "../profil.js";
import { S, terpilih } from "../state.js";
import { C, PROV_SINGKAT, countBy, empty, esc, fmt, kpi, layout, plot } from "../utils.js";

const pct = (a, b) => (b ? (a / b) * 100 : 0);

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
    ${n ? `<div class="grid g32">
      <div class="card"><div id="ov-prov" class="chart"></div><p class="note">Setiap batang = 100% kab/kota di provinsi itu, dibagi menjadi bagian Rendah (biru) dan Tinggi (oranye). Klik batang untuk memfilter provinsi; klik lagi untuk melepas.</p></div>
      <div class="card"><div id="ov-status" class="chart"></div></div></div>
    <div class="card" id="ov-insight"></div>` : empty()}`;
  if (!n) return;

  const sel = new Set(S.f.prov), lbl = (d) => {
    const nm = PROV_SINGKAT[d.k] || d.k, on = sel.has(d.k) || (w0 && w0.provinsi === d.k);
    return on ? `<b>${nm}</b>` : nm;
  };
  plot("ov-prov", ["Rendah", "Tinggi"].map((k) => ({
    type: "bar", orientation: "h", name: k, y: prov.map(lbl), x: prov.map((d) => pct(k === "Tinggi" ? d.t : d.r, d.n)),
    customdata: prov.map((d) => [d.k, k === "Tinggi" ? d.t : d.r, d.n]),
    marker: { color: C[k], line: { color: prov.map((d) => (w0 && w0.provinsi === d.k ? C.navy : "#fff")), width: prov.map((d) => (w0 && w0.provinsi === d.k ? 2.5 : 1)) } },
    text: prov.map((d) => { const v = k === "Tinggi" ? d.t : d.r; return v ? `${v} (${fmt(pct(v, d.n), 0)}%)` : ""; }),
    textposition: "inside", insidetextanchor: "middle", textfont: { color: "#fff", size: 12 },
    hovertemplate: `%{customdata[0]}<br>${k}: %{customdata[1]} dari %{customdata[2]} kab/kota (%{x:.1f}%)<extra></extra>`,
  })), layout({ title: { text: "Proporsi kelompok Rendah dan Tinggi per provinsi" }, barmode: "stack", height: Math.max(260, 90 + prov.length * 34),
    xaxis: { title: "% kab/kota dalam provinsi", range: [0, 100], ticksuffix: "%" }, yaxis: { automargin: true }, bargap: 0.28,
    legend: { orientation: "h", x: 0, xanchor: "left", y: 1.0, yanchor: "bottom", traceorder: "normal" }, margin: { t: 64 } }));
  document.getElementById("ov-prov").on("plotly_click", (e) => {
    const p = e.points[0].customdata[0], cur = S.f.prov;
    window.__setFilterUI("prov", cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]);
  });

  const stt = ["Kabupaten", "Kota"].filter((s) => st[s]);
  plot("ov-status", ["Rendah", "Tinggi"].map((k) => {
    const y = stt.map((s) => rows.filter((w) => w.kelompok === k && w.status === s).length);
    return { type: "bar", name: k, x: stt, y: y.map((v, i) => pct(v, st[stt[i]])), customdata: y,
      marker: { color: C[k], line: { color: "#fff", width: 1 } },
      text: y.map((v, i) => (v ? `${v} (${fmt(pct(v, st[stt[i]]), 0)}%)` : "")), textposition: "inside", insidetextanchor: "middle", textfont: { color: "#fff" },
      hovertemplate: `%{x} · ${k}: %{customdata} (%{y:.1f}%)<extra></extra>` };
  }), layout({ title: { text: "Proporsi kelompok menurut status wilayah" }, barmode: "stack", height: Math.max(260, 90 + prov.length * 34),
    yaxis: { title: "% kab/kota", range: [0, 100], ticksuffix: "%" }, bargap: 0.4,
    legend: { orientation: "h", x: 0, xanchor: "left", y: 1.0, yanchor: "bottom", traceorder: "normal" }, margin: { t: 64 } }));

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
  const mf = S.data.model_final;
  document.getElementById("ov-insight").innerHTML = `<h3>Insight (mengikuti filter)</h3><ul>${li.map((x) => `<li>${x}</li>`).join("")}</ul>
    <p class="note">Hasil model untuk seluruh 154 kab/kota (tidak berubah oleh filter): faktor yang signifikan adalah X1 (pendidikan penduduk miskin &lt; SMA) dan provinsi (Aceh dan Bengkulu lebih tinggi, Sumatera Barat lebih rendah dibanding Sumatera Utara). ROC-AUC LOOCV ${fmt(mf.auc, 4)}.</p>`;
}
