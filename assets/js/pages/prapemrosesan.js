import { S } from "../state.js";
import { C, esc, fmt, kpi, layout, median, plot, skew } from "../utils.js";

export function render(host) {
  const all = S.all, cl = S.data.clustering;
  const kota = all.filter((w) => w.X5 === 1), kab = all.filter((w) => w.X5 === 0);
  const medKota = (v) => median(kota.map((w) => w[`${v}_asli`]).filter((x) => x !== null));
  const nKotaX2 = kota.filter((w) => w.X2_asli !== null).length;
  const sumutKab = kab.filter((w) => w.provinsi === "Sumatera Utara" && w.X3_asli !== null).map((w) => w.X3_asli);

  const metode = (w, v) => {
    if (v === "X3") return `Median X3 kabupaten se-${esc(w.provinsi)} (${fmt(median(sumutKab), 2)})`;
    if (w.X5 === 1) return `Median ${v} seluruh kota yang datanya ada (${fmt(medKota(v), 3)})`;
    return "Regresi OLS pada kabupaten: X2 = 44,2218 − 0,0857 × PDRB/kapita (p = 0,0003)";
  };
  const isian = all.flatMap((w) => w.imputasi.map((v) => ({ w, v })));
  const nUnit = all.filter((w) => w.imputasi.length).length;

  const lnX4 = all.map((w) => w.X4_ln), x4 = all.map((w) => w.X4_pdrb);
  const v1 = cl.sd_P1 ** 2, v2 = cl.sd_P2 ** 2;
  const provN = Object.entries(all.reduce((o, w) => ((o[w.provinsi] = (o[w.provinsi] || 0) + 1), o), {})).sort((a, b) => b[1] - a[1]);
  const acuan = S.data.meta.provinsi_acuan;

  host.innerHTML = `
    <p class="intro">Tab ini mencatat perubahan yang dilakukan pada data <b>sebelum</b> dipakai model, sehingga terpisah dari eksplorasi data asli. Clustering hanya memakai P1 dan P2 yang distandardisasi; regresi memakai X1–X5 yang sudah diimputasi, X4 dalam bentuk ln, dan dummy provinsi.</p>
    <div class="grid g4">
      ${kpi("Nilai kosong diisi", isian.length, `pada ${nUnit} kab/kota (${fmt((nUnit / all.length) * 100, 1)}% unit)`, "tinggi")}
      ${kpi("Variabel terbanyak NA", "X2", `${isian.filter((d) => d.v === "X2").length} dari ${isian.length} nilai kosong`)}
      ${kpi("Skewness X4", `${fmt(skew(x4), 2)} → ${fmt(skew(lnX4), 2)}`, "sebelum → sesudah transformasi ln", "teal")}
      ${kpi("Dummy provinsi", provN.length - 1, `acuan: ${acuan} (${provN.find(([k]) => k === acuan)[1]} kab/kota)`)}
    </div>

    <h2 class="sec">1. Imputasi nilai kosong (untuk regresi)</h2>
    <div class="explain">P1 dan P2 lengkap, jadi clustering memakai 154 kab/kota tanpa imputasi. Nilai kosong hanya ada pada prediktor regresi (X1, X2, X3) dan diisi agar seluruh 154 kab/kota tetap bisa masuk model.
      <ul><li><b>Kota</b> diisi median kota, karena porsi penduduk miskin yang bekerja di pertanian jelas berbeda antara kota dan kabupaten.</li>
      <li><b>Bengkalis</b> (satu-satunya kabupaten dengan X2 kosong) diisi dari hubungan X2 dengan PDRB per kapita pada kabupaten lain.</li>
      <li><b>Humbang Hasundutan</b> (X3 kosong) diisi median kabupaten se-provinsinya.</li></ul></div>
    <div class="card" style="margin-bottom:14px"><div class="tbl-wrap" style="max-height:none"><table class="tbl"><thead><tr><th>Kabupaten/Kota</th><th>Provinsi</th><th>Status</th><th>Variabel</th><th class="num">Nilai isian</th><th>Metode</th></tr></thead><tbody>
      ${isian.sort((a, b) => a.v.localeCompare(b.v) || a.w.status.localeCompare(b.w.status) || a.w.kabkota.localeCompare(b.w.kabkota)).map(({ w, v }) =>
        `<tr><td>${esc(w.kabkota)}</td><td>${esc(w.provinsi)}</td><td>${w.status}</td><td>${v}</td><td class="num">${fmt(w[v], v === "X2" && w.X5 === 0 ? 2 : 3)}</td><td class="wrap">${metode(w, v)}</td></tr>`).join("")}
    </tbody></table></div>
    <p class="note">Catatan: median X2 kota dihitung dari ${nKotaX2} kota, lalu ${isian.filter((d) => d.v === "X2" && d.w.X5 === 1).length} kota menerima nilai yang sama persis, sehingga variasi X2 di kelompok kota menyempit. Nilai Bengkalis berupa ekstrapolasi karena PDRB-nya di ujung atas sebaran. Hasil yang melibatkan X2 perlu dibaca lebih hati-hati.</p></div>

    <h2 class="sec">2. Transformasi ln pada X4 (PDRB per kapita)</h2>
    <div class="grid g2"><div class="card"><div id="pp-x4" class="chart"></div></div><div class="card"><div id="pp-lnx4" class="chart"></div></div></div>
    <p class="note" style="margin:-6px 0 14px">PDRB per kapita sangat miring ke kanan (beberapa kab/kota di atas Rp250 juta). Setelah ln, sebaran jauh lebih simetris. Koefisien X4 di regresi dibaca per kenaikan 1 satuan ln, yaitu PDRB per kapita naik sekitar 2,72 kali.</p>

    <div class="grid g2">
      <div class="card"><h3>3. Standardisasi Z-score P1 dan P2 (untuk clustering)</h3>
        <p class="intro" style="margin-bottom:8px">Z = (nilai − rata-rata) ÷ simpangan baku. Tanpa langkah ini, jarak antar-kab/kota hampir seluruhnya ditentukan P1 karena variansnya ${fmt(v1 / v2, 1)} kali varians P2.</p>
        <table class="tbl"><thead><tr><th>Variabel</th><th class="num">Rata-rata</th><th class="num">Simpangan baku</th><th class="num">Varians</th></tr></thead><tbody>
          <tr><td>P1</td><td class="num">${fmt(cl.mean_P1, 4)}</td><td class="num">${fmt(cl.sd_P1, 4)}</td><td class="num">${fmt(v1, 4)}</td></tr>
          <tr><td>P2</td><td class="num">${fmt(cl.mean_P2, 4)}</td><td class="num">${fmt(cl.sd_P2, 4)}</td><td class="num">${fmt(v2, 4)}</td></tr></tbody></table>
        <p class="note">Setelah standardisasi, Z_P1 dan Z_P2 sama-sama berrata-rata 0 dan bersimpangan baku 1, sehingga berbobot setara dalam jarak Ward.</p></div>
      <div class="card"><h3>4. Dummy provinsi (untuk regresi)</h3>
        <p class="intro" style="margin-bottom:8px">Provinsi diubah menjadi ${provN.length - 1} variabel 0/1. ${esc(acuan)} dijadikan acuan (tidak punya dummy), sehingga setiap koefisien dummy dibaca sebagai perbandingan dengan ${esc(acuan)}.</p>
        <div class="tbl-wrap" style="max-height:300px"><table class="tbl"><thead><tr><th>Provinsi</th><th class="num">Kab/kota</th><th>Variabel</th></tr></thead><tbody>
          ${provN.map(([k, n]) => `<tr><td>${esc(k)}</td><td class="num">${n}</td><td>${k === acuan ? "<b>acuan</b>" : `D_${esc(k.replace(/ /g, "_"))}`}</td></tr>`).join("")}</tbody></table></div></div>
    </div>`;

  const h = (id, x, judul, xt, c) => plot(id, [{ type: "histogram", x, nbinsx: 25, marker: { color: c, line: { color: "#fff", width: 1 } }, hovertemplate: "%{x}: %{y} kab/kota<extra></extra>" }],
    layout({ title: { text: judul }, height: 300, showlegend: false, xaxis: { title: xt }, yaxis: { title: "Jumlah kab/kota" } }));
  h("pp-x4", x4, `Sebelum: PDRB per kapita (skewness ${fmt(skew(x4), 2)})`, "juta Rp", C.muted);
  h("pp-lnx4", lnX4, `Sesudah: ln PDRB per kapita (skewness ${fmt(skew(lnX4), 2)})`, "ln(juta Rp)", C.navy);
}
