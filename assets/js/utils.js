// Warna, format angka, dan helper Plotly yang dipakai semua halaman.
export const C = {
  navy: "#13294B", teal: "#16A096", ink: "#1F2937", muted: "#6B7280", grid: "#E5E7EB",
  Rendah: "#2F6DB5", Tinggi: "#E8833A", Kabupaten: "#3B5BA9", Kota: "#16A096", gray: "#D7DCE2",
};
export const KELOMPOK = ["Rendah", "Tinggi"];
export const LABEL = {
  P1: "P1 · Indeks Kedalaman Kemiskinan", P2: "P2 · Indeks Keparahan Kemiskinan",
  X1: "X1 · % penduduk miskin berpendidikan < SMA", X2: "X2 · % penduduk miskin bekerja di pertanian",
  X3: "X3 · % penduduk miskin tidak bekerja", X4_pdrb: "X4 · PDRB per kapita (juta Rp)", X5: "X5 · Status kota",
};

export function fmt(x, k = 2) {
  if (x === null || x === undefined || Number.isNaN(x)) return "-";
  return Number(x).toLocaleString("id-ID", { minimumFractionDigits: k, maximumFractionDigits: k });
}
export const pct = (x, k = 1) => fmt(x * 100, k) + "%";
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function kpi(label, val, sub = "", cls = "") {
  return `<div class="kpi ${cls}"><div class="k-lbl">${label}</div><div class="k-val">${val}</div><div class="k-sub">${sub}</div></div>`;
}

export function layout(extra = {}) {
  const base = {
    margin: { l: 50, r: 16, t: 36, b: 44 }, paper_bgcolor: "#fff", plot_bgcolor: "#fff",
    font: { family: "Inter, Segoe UI, system-ui, sans-serif", size: 12, color: C.ink },
    title: { font: { size: 14, color: C.navy }, x: 0, xanchor: "left", xref: "paper" },
    legend: { orientation: "h", x: 1, xanchor: "right", y: 1.02, yanchor: "bottom" },
    hoverlabel: { bgcolor: "#fff", bordercolor: C.grid, font: { size: 12, color: C.ink } },
    clickmode: "event", dragmode: "zoom",
    xaxis: { gridcolor: C.grid, zeroline: false, linecolor: C.grid, automargin: true },
    yaxis: { gridcolor: C.grid, zeroline: false, linecolor: C.grid, automargin: true },
    bargap: 0.25, separators: ",.",
  };
  return deepMerge(base, extra);
}
function deepMerge(a, b) {
  const o = { ...a };
  for (const [k, v] of Object.entries(b)) {
    o[k] = v && typeof v === "object" && !Array.isArray(v) && a[k] && typeof a[k] === "object" ? deepMerge(a[k], v) : v;
  }
  return o;
}
export const CFG = { responsive: true, displaylogo: false, modeBarButtonsToRemove: ["lasso2d", "select2d", "autoScale2d"] };

export function plot(id, data, lay, cfg = {}) {
  const el = document.getElementById(id);
  if (!el) return;
  Plotly.react(el, data, lay, { ...CFG, ...cfg });
}

export const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
export const median = (a) => quantile(a, 0.5);
// Skewness (bias, sama dengan scipy.stats.skew bawaan).
export function skew(a) {
  const m = mean(a), n = a.length, m2 = a.reduce((s, v) => s + (v - m) ** 2, 0) / n, m3 = a.reduce((s, v) => s + (v - m) ** 3, 0) / n;
  return m3 / m2 ** 1.5;
}
export const PROV_SINGKAT = { "Kepulauan Bangka Belitung": "Kep. Bangka Belitung", "Kepulauan Riau": "Kep. Riau" };
export function quantile(arr, q) {
  const a = [...arr].sort((x, y) => x - y); const p = (a.length - 1) * q;
  const lo = Math.floor(p), hi = Math.ceil(p); return a[lo] + (a[hi] - a[lo]) * (p - lo);
}
export function sd(a) { const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)); }

// Korelasi Pearson pairwise-complete (sama dengan pandas .corr()).
export function corr(rows, cols) {
  return cols.map((a) => cols.map((b) => {
    const pairs = rows.map((r) => [r[a], r[b]]).filter(([x, y]) => x !== null && y !== null);
    if (pairs.length < 3) return null;
    const mx = mean(pairs.map((p) => p[0])), my = mean(pairs.map((p) => p[1]));
    let sxy = 0, sxx = 0, syy = 0;
    for (const [x, y] of pairs) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
    return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
  }));
}

export function countBy(rows, key) {
  const o = {}; for (const r of rows) o[r[key]] = (o[r[key]] || 0) + 1; return o;
}
export function empty(msg = "Tidak ada wilayah yang cocok dengan filter.") { return `<div class="card empty">${msg}</div>`; }
