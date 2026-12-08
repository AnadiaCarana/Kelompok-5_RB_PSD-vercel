// Memuat data hasil pipeline dan menyimpan status filter.
// Tiap halaman hanya memakai filter yang relevan (S.aktif diisi oleh main.js saat pindah tab).
export const S = {
  data: null, all: [],
  f: { prov: [], status: [], kel: [] },
  aktif: [],      // kunci filter yang berlaku di tab aktif
  pilih: null,    // id kab/kota yang sedang disorot (dari kotak cari atau klik chart)
  listeners: [],
};

export async function load() {
  S.data = await fetch("data/dashboard_data.json").then((r) => r.json());
  S.all = S.data.wilayah.map((w) => ({
    ...w,
    salah: w.kelompok !== w.pred_final,
    jenis_salah: w.kelompok === w.pred_final ? "Benar" : w.kelompok === "Rendah" ? "Positif palsu" : "Negatif palsu",
  }));
}

// Data setelah filter yang aktif di tab sekarang. Filter yang tidak berlaku di tab ini diabaikan.
export function filtered() {
  const on = (k) => S.aktif.includes(k) && S.f[k].length;
  return S.all.filter((w) =>
    (!on("prov") || S.f.prov.includes(w.provinsi)) &&
    (!on("status") || S.f.status.includes(w.status)) &&
    (!on("kel") || S.f.kel.includes(w.kelompok)));
}

export const terpilih = () => S.all.find((w) => w.id === S.pilih) || null;

const emit = () => S.listeners.forEach((fn) => fn());
export function setFilter(k, v) { S.f[k] = v; emit(); }
export function setPilih(id) { S.pilih = id; emit(); }
export function onChange(fn) { S.listeners.push(fn); }
