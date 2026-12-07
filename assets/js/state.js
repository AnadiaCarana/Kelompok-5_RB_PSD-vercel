// Memuat data hasil pipeline dan menyimpan filter global yang dipakai semua halaman.
export const S = {
  data: null, all: [],
  f: { prov: [], status: [], kel: [], cari: "" },
  listeners: [],
};

export async function load() {
  S.data = await fetch("data/dashboard_data.json").then((r) => r.json());
  const d = S.data;
  S.all = d.wilayah.map((w) => ({
    ...w,
    salah: w.kelompok !== w.pred_final,
    jenis_salah: w.kelompok === w.pred_final ? "Benar" : w.kelompok === "Rendah" ? "Positif palsu" : "Negatif palsu",
  }));
}

export function filtered() {
  const { prov, status, kel, cari } = S.f;
  const q = cari.trim().toLowerCase();
  return S.all.filter((w) =>
    (!prov.length || prov.includes(w.provinsi)) &&
    (!status.length || status.includes(w.status)) &&
    (!kel.length || kel.includes(w.kelompok)) &&
    (!q || w.kabkota.toLowerCase().includes(q)));
}

export function setFilter(k, v) { S.f[k] = v; S.listeners.forEach((fn) => fn()); }
export function onChange(fn) { S.listeners.push(fn); }
