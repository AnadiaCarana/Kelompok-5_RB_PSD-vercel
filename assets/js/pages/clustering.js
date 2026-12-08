import { renderTable } from "../components.js";
import { profilCard } from "../profil.js";
import { S, setPilih, terpilih } from "../state.js";
import { C, empty, esc, fmt, kpi, layout, mean, median, plot } from "../utils.js";

const daftarKalimat = (a) => (a.length < 3 ? a.join(" dan ") : `${a.slice(0, -1).join(", ")}, dan ${a[a.length - 1]}`);

// Ringkasan satu kelompok dari data terfilter.
function ringkas(rows, k) {
  const d = rows.filter((w) => w.kelompok === k);
  if (!d.length) return null;
  const P1 = d.map((w) => w.P1), P2 = d.map((w) => w.P2);
  const perProv = {};
  d.forEach((w) => (perProv[w.provinsi] = (perProv[w.provinsi] || 0) + 1));
  const top = Object.entries(perProv).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  // Provinsi yang seluruh kab/kota-nya (dalam filter) masuk kelompok ini.
  const penuh = top.filter(([p, n]) => n >= 2 && rows.filter((w) => w.provinsi === p).length === n).map(([p]) => p);
  let cakupan = "";
  if (k === "Tinggi" && top.length > 1) {
    const t3 = top.slice(0, 3);
    const sisa = t3.slice(1).map(([p, n]) => `${esc(p)} ${n}`);
    cakupan = `${esc(t3[0][0])} menyumbang ${t3[0][1]} anggota${sisa.length === 2 ? `, ${sisa[0]}, dan ${sisa[1]}` : sisa.length ? `, ${sisa[0]}` : ""}.`;
  } else {
    const bagian = [...(d.some((w) => w.kabkota === "Kota Batam") ? ["Kota Batam"] : []), ...penuh.map((p) => `seluruh ${esc(p)}`)];
    if (bagian.length) cakupan = `Mencakup ${daftarKalimat(bagian)}.`;
    else if (top.length > 1) cakupan = `Anggota terbanyak dari ${daftarKalimat(top.slice(0, 3).map(([p, n]) => `${esc(p)} (${n})`))}.`;
  }
  if (k === "Tinggi" && penuh.length) cakupan += ` Seluruh kab/kota ${daftarKalimat(penuh.map(esc))} pada filter ini masuk Tinggi.`;
  return { n: d.length, p1: mean(P1), p1a: Math.min(...P1), p1b: Math.max(...P1), p2: mean(P2), p2a: Math.min(...P2), p2b: Math.max(...P2),
    x1: mean(d.map((w) => w.X1)), x2: mean(d.map((w) => w.X2)), pdrb: median(d.map((w) => w.X4_pdrb)), kota: d.filter((w) => w.X5).length, cakupan };
}

export function render(host, rows) {
  const cl = S.data.clustering, all = S.all, w0 = terpilih();
  const nR = rows.filter((w) => w.kelompok === "Rendah").length, nT = rows.length - nR;
  const R = ringkas(rows, "Rendah"), T = ringkas(rows, "Tinggi");
  const kartu = (k, p) => (p ? `<div class="card grp-card"><h3><span class="badge ${k}">${k}</span> &nbsp;${p.n} kabupaten/kota</h3><ul>
      <li>P1 rata-rata <b>${fmt(p.p1, 4)}</b> (${fmt(p.p1a)}–${fmt(p.p1b)})</li>
      <li>P2 rata-rata <b>${fmt(p.p2, 4)}</b> (${fmt(p.p2a)}–${fmt(p.p2b)})</li>
      <li>X1 <b>${fmt(p.x1, 1)}%</b>, X2 <b>${fmt(p.x2, 1)}%</b></li>
      <li>Median PDRB/kapita <b>Rp${fmt(p.pdrb, 1)} juta</b></li>
      <li><b>${p.kota}</b> kota</li>${p.cakupan ? `<li>${p.cakupan}</li>` : ""}</ul></div>`
    : `<div class="card grp-card"><h3><span class="badge ${k}">${k}</span></h3><p class="muted">Tidak ada anggota pada filter ini.</p></div>`);

  host.innerHTML = `
    <p class="intro">Pengelompokan memakai <b>Agglomerative Hierarchical Clustering metode Ward</b> pada P1 dan P2 yang distandardisasi Z-score, dipotong pada <b>K = 2</b>. Label Tinggi diberikan ke cluster dengan rata-rata P1 + P2 terbesar.</p>
    <div class="grid g4">
      ${kpi("Kelompok Rendah", `${nR} wilayah`, `${rows.length ? fmt((nR / rows.length) * 100, 2) : 0}% dari ${rows.length} kab/kota terpilih`, "rendah")}
      ${kpi("Kelompok Tinggi", `${nT} wilayah`, `${rows.length ? fmt((nT / rows.length) * 100, 2) : 0}% dari ${rows.length} kab/kota terpilih`, "tinggi")}
      ${kpi("Silhouette K = 2", fmt(cl.silhouette[0].silhouette, 4), "tertinggi untuk K = 2 sampai 7 (154 kab/kota)")}
      ${kpi("Jarak Ward 2→1", fmt(cl.jarak_merge_terakhir[0]), `vs ${fmt(cl.jarak_merge_terakhir[1])} pada 3→2`, "teal")}
    </div>
    ${profilCard(w0)}
    <div class="card" style="margin-bottom:14px"><div id="c-dendro" class="chart"></div>
      <p class="note">Makin tinggi garis penghubung, makin berbeda dua kelompok yang digabung. Penggabungan terakhir (2→1) terjadi pada jarak Ward <b>${fmt(cl.jarak_merge_terakhir[0])}</b>, hampir dua kali jarak 3→2 (${fmt(cl.jarak_merge_terakhir[1])}); garis putus-putus memotong di antara keduanya sehingga terbentuk 2 kelompok. Struktur pohon selalu dari 154 kab/kota; kab/kota di luar filter berwarna abu-abu. Klik titik di dasar pohon untuk memilih kab/kota.</p></div>

    <h2 class="sec">Ringkasan karakteristik kelompok ${rows.length < all.length ? "(mengikuti filter)" : ""}</h2>
    <div class="grid g2">${kartu("Rendah", R)}${kartu("Tinggi", T)}</div>
    <div class="explain"><b>Mengapa P1 dan P2 tetap ditampilkan di ringkasan?</b> P1 dan P2 adalah <i>dasar pembentukan</i> kelompok, jadi rata-rata dan rentangnya menunjukkan seberapa jauh kedua kelompok terpisah dan di mana batasnya: P2 terpisah tegas (Rendah ≤ 0,29, Tinggi ≥ 0,30), sedangkan P1 tumpang tindih di 1,06–1,36. Sebarannya dilihat di scatter di bawah. X1, X2, PDRB, dan status kota <i>tidak</i> dipakai untuk clustering; nilainya ditampilkan sebagai profil pembanding kedua kelompok.</div>

    <div class="grid g32"><div class="card"><div id="c-scat" class="chart"></div></div><div class="card"><div id="c-sil" class="chart"></div></div></div>
    <h2 class="sec">Daftar anggota kelompok (mengikuti filter)</h2>
    <div class="card" id="c-list">${rows.length ? "" : empty()}</div>`;

  // ---------- Dendrogram ----------
  const dn = cl.dendrogram, byName = new Map(all.map((w) => [w.kabkota, w])), aktif = new Set(rows.map((w) => w.kabkota));
  const warnaLink = { Rendah: C.Rendah, Tinggi: C.Tinggi, atas: C.navy };
  const tr = ["Rendah", "Tinggi", "atas"].map((g) => {
    const x = [], y = [];
    dn.links.filter((l) => l.g === g).forEach((l) => { x.push(...l.x, null); y.push(...l.y, null); });
    return { type: "scatter", mode: "lines", x, y, hoverinfo: "skip", showlegend: false, line: { color: warnaLink[g], width: g === "atas" ? 2.2 : 1.3 } };
  });
  const daun = dn.daun.map((n) => byName.get(n)), xmax = 10 * daun.length;
  tr.push({ type: "scatter", mode: "markers", x: daun.map((_, i) => 5 + 10 * i), y: daun.map(() => 0), showlegend: false, customdata: daun.map((w) => w.id),
    marker: { size: 7, color: daun.map((w) => (aktif.has(w.kabkota) ? C[w.kelompok] : C.gray)), line: { color: "#fff", width: 0.5 } },
    text: daun.map((w) => `<b>${esc(w.kabkota)}</b><br>${esc(w.provinsi)}<br>P1 ${fmt(w.P1)} · P2 ${fmt(w.P2)}<br>Kelompok ${w.kelompok}`),
    hovertemplate: "%{text}<extra></extra>" });
  const ann = [{ x: xmax, y: dn.jarak_potong, xanchor: "right", yanchor: "bottom", showarrow: false, text: "potong K = 2", font: { color: C.teal, size: 11 } }];
  if (w0) {
    const i = dn.daun.indexOf(w0.kabkota);
    tr.push({ type: "scatter", mode: "markers", x: [5 + 10 * i], y: [0], showlegend: false, hoverinfo: "skip",
      marker: { size: 14, color: C[w0.kelompok], line: { color: C.navy, width: 2.5 } } });
    ann.push({ x: 5 + 10 * i, y: 0, ax: 0, ay: -42, text: `<b>${esc(w0.kabkota)}</b>`, arrowcolor: C.navy, font: { color: C.navy, size: 12 }, bgcolor: "#fff", bordercolor: C.navy });
  }
  ["Rendah", "Tinggi"].forEach((k) => tr.push({ type: "scatter", mode: "lines", x: [null], y: [null], name: `${k} (${k === "Rendah" ? nR : nT} terpilih)`, line: { color: C[k], width: 3 } }));
  plot("c-dendro", tr, layout({ title: { text: `Dendrogram AHC Ward (${all.length} kab/kota)` }, height: 410, hovermode: "closest",
    xaxis: { range: [0, xmax], showticklabels: false, showgrid: false, title: "Kab/Kota" }, yaxis: { title: "Jarak Ward", rangemode: "tozero" },
    shapes: [{ type: "line", x0: 0, x1: xmax, y0: dn.jarak_potong, y1: dn.jarak_potong, line: { color: C.teal, width: 1.5, dash: "dash" } }], annotations: ann }));
  const klik = (e) => { const p = e.points.find((q) => q.customdata !== undefined); if (p) setPilih(p.customdata === S.pilih ? null : p.customdata); };
  document.getElementById("c-dendro").on("plotly_click", klik);

  // ---------- Scatter P1–P2 ----------
  const sc = ["Rendah", "Tinggi"].map((k) => { const d = rows.filter((w) => w.kelompok === k); return {
    type: "scatter", mode: "markers", name: `${k} (${d.length})`, x: d.map((w) => w.P1), y: d.map((w) => w.P2), customdata: d.map((w) => w.id),
    text: d.map((w) => `<b>${esc(w.kabkota)}</b><br>${esc(w.provinsi)}`), marker: { color: C[k], size: 9, line: { color: "#fff", width: 1.5 } },
    hovertemplate: "%{text}<br>P1 %{x:.2f} · P2 %{y:.2f}<extra></extra>" }; });
  const scAnn = [{ xref: "paper", x: 1, y: 0.295, yanchor: "bottom", xanchor: "right", text: "batas P2 ≈ 0,29 | 0,30", showarrow: false, font: { color: C.muted, size: 11 } }];
  if (w0) {
    sc.push({ type: "scatter", mode: "markers", x: [w0.P1], y: [w0.P2], showlegend: false, hoverinfo: "skip", marker: { size: 16, color: C[w0.kelompok], line: { color: C.navy, width: 3 } } });
    scAnn.push({ x: w0.P1, y: w0.P2, ax: 30, ay: -30, text: `<b>${esc(w0.kabkota)}</b>`, arrowcolor: C.navy, font: { color: C.navy }, bgcolor: "#fff", bordercolor: C.navy });
  }
  plot("c-scat", sc, layout({ title: { text: "Scatter P1 vs P2 hasil AHC Ward" }, height: 440, hovermode: "closest", xaxis: { title: "P1 · Indeks Kedalaman Kemiskinan" }, yaxis: { title: "P2 · Indeks Keparahan Kemiskinan" },
    shapes: [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: 0.295, y1: 0.295, line: { color: "#9CA3AF", dash: "dot", width: 1.5 } }], annotations: scAnn }));
  document.getElementById("c-scat").on("plotly_click", klik);

  const s = cl.silhouette;
  plot("c-sil", [{ type: "scatter", mode: "lines+markers+text", x: s.map((r) => r.K), y: s.map((r) => r.silhouette),
    text: s.map((r) => fmt(r.silhouette, 3)), textposition: "top center", textfont: { color: C.ink }, line: { color: C.navy, width: 2 }, marker: { color: s.map((r) => (r.K === 2 ? C.teal : C.navy)), size: s.map((r) => (r.K === 2 ? 13 : 9)) },
    customdata: s.map((r) => r.ukuran.join(", ")), hovertemplate: "K = %{x}: %{y:.4f}<br>ukuran [%{customdata}]<extra></extra>" }],
  layout({ title: { text: "Evaluasi jumlah cluster (silhouette, 154 kab/kota)" }, height: 440, showlegend: false, xaxis: { title: "Jumlah cluster (K)", dtick: 1 }, yaxis: { title: "Silhouette", range: [0.4, 0.63] } }));

  if (rows.length) renderTable(document.getElementById("c-list"), rows, { id: "anggota", nama: "anggota_kelompok_filter.csv", size: 15, sorot: S.pilih,
    kolom: [["kelompok", "Kelompok"], ["provinsi", "Provinsi"], ["kabkota", "Kabupaten/Kota"], ["status", "Status"], ["P1", "P1", 2], ["P2", "P2", 2]] });
}
