// Kartu profil kab/kota yang dipilih lewat kotak cari atau klik chart (dipakai Overview & Hasil Clustering).
import { S } from "./state.js";
import { esc, fmt } from "./utils.js";

export function profilCard(w, { klaster = true } = {}) {
  if (!w) return "";
  const imp = new Set(w.imputasi), t = (v) => (imp.has(v) ? "*" : "");
  return `<div class="card profil" style="margin-bottom:14px">
    <div class="profil-head"><h3>${esc(w.kabkota)} <span class="muted">· ${esc(w.provinsi)} · ${w.status}</span></h3>
      <div class="links"><a href="#clustering">Lihat di Hasil Clustering</a><a href="#prediksi">Lihat prediksi</a></div></div>
    <dl class="dl">
      <dt>P1</dt><dd>${fmt(w.P1)}</dd><dt>P2</dt><dd>${fmt(w.P2)}</dd>
      ${klaster ? `<dt>Kelompok (AHC)</dt><dd><span class="badge ${w.kelompok}">${w.kelompok}</span></dd><dt>Peluang Tinggi (model)</dt><dd>${fmt(w.prob_loocv * 100, 1)}%</dd>` : ""}
      <dt>X1 pendidikan &lt; SMA</dt><dd>${fmt(w.X1)}%${t("X1")}</dd><dt>X2 pertanian</dt><dd>${fmt(w.X2)}%${t("X2")}</dd>
      <dt>X3 tidak bekerja</dt><dd>${fmt(w.X3)}%${t("X3")}</dd><dt>X4 PDRB/kapita</dt><dd>Rp${fmt(w.X4_pdrb, 1)} juta</dd>
    </dl>${imp.size ? `<p class="note">* nilai hasil imputasi (data asli kosong), lihat tab Prapemrosesan.</p>` : ""}</div>`;
}

// Peringkat 1 = paling tinggi di antara 154 kab/kota.
export const peringkat = (w, k) => 1 + S.all.filter((x) => x[k] > w[k]).length;
