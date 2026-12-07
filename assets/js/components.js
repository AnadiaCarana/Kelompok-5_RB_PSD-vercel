// Komponen UI: multiselect dan tabel interaktif (cari, urut, pagination, CSV).
import { esc, fmt } from "./utils.js";

export function multiSelect(el, label, options, placeholder, onSelect) {
  el.innerHTML = `<label>${label}</label><div class="ms"><button type="button" class="ms-btn">${placeholder}</button>
    <div class="ms-panel">${options.map((o) => `<label><input type="checkbox" value="${esc(o)}"> ${esc(o)}</label>`).join("")}</div></div>`;
  const ms = el.querySelector(".ms"), btn = el.querySelector(".ms-btn");
  btn.addEventListener("click", (e) => { e.stopPropagation(); document.querySelectorAll(".ms.open").forEach((m) => m !== ms && m.classList.remove("open")); ms.classList.toggle("open"); });
  el.querySelector(".ms-panel").addEventListener("click", (e) => e.stopPropagation());
  const sync = () => {
    const v = [...el.querySelectorAll("input:checked")].map((i) => i.value);
    btn.textContent = v.length ? (v.length <= 2 ? v.join(", ") : `${v.length} dipilih`) : placeholder;
    btn.classList.toggle("on", v.length > 0);
    return v;
  };
  el.querySelectorAll("input").forEach((i) => i.addEventListener("change", () => onSelect(sync())));
  return { reset() { el.querySelectorAll("input").forEach((i) => (i.checked = false)); sync(); } };
}
document.addEventListener("click", () => document.querySelectorAll(".ms.open").forEach((m) => m.classList.remove("open")));

// ---------- Tabel ----------
const KOLOM = [
  ["provinsi", "Provinsi"], ["kabkota", "Kabupaten/Kota"], ["status", "Status"], ["P1", "P1", 2], ["P2", "P2", 2],
  ["X1", "X1", 2], ["X2", "X2", 2], ["X3", "X3", 2], ["X4_pdrb", "X4 (PDRB/kapita)", 2], ["kelompok", "Kelompok"],
];
const T = { q: "", sort: "provinsi", asc: true, page: 1, size: 15 };

export function renderTable(host, rows) {
  const q = T.q.toLowerCase();
  let r = rows.filter((w) => !q || KOLOM.some(([k]) => String(w[k]).toLowerCase().includes(q)));
  r.sort((a, b) => {
    const x = a[T.sort], y = b[T.sort];
    const c = typeof x === "number" ? x - y : String(x).localeCompare(String(y), "id");
    return (T.asc ? c : -c) || a.id - b.id;
  });
  const pages = Math.max(1, Math.ceil(r.length / T.size));
  T.page = Math.min(T.page, pages);
  const part = r.slice((T.page - 1) * T.size, T.page * T.size);

  host.innerHTML = `
    <div class="tbl-bar">
      <input type="search" id="t-q" placeholder="Cari di tabel (nama, provinsi, kelompok)" value="${esc(T.q)}">
      <span class="muted">${r.length} baris · klik judul kolom untuk mengurutkan</span>
      <select id="t-size" style="width:auto">${[10, 15, 25, 50].map((n) => `<option ${n === T.size ? "selected" : ""}>${n}</option>`).join("")}</select>
      <button class="btn" id="t-csv" style="margin-left:auto">Unduh CSV (hasil filter)</button>
    </div>
    <div class="tbl-wrap" style="max-height:none"><table class="tbl"><thead><tr>${KOLOM.map(([k, l, d]) =>
      `<th data-k="${k}" class="${d !== undefined ? "num" : ""}">${l}${T.sort === k ? `<span class="arr">${T.asc ? "▲" : "▼"}</span>` : ""}</th>`).join("")}</tr></thead>
    <tbody>${part.map((w) => `<tr>${KOLOM.map(([k, , d]) => k === "kelompok"
      ? `<td><span class="badge ${w[k]}">${w[k]}</span></td>`
      : `<td class="${d !== undefined ? "num" : ""}">${d !== undefined ? fmt(w[k], d) : esc(w[k])}</td>`).join("")}</tr>`).join("")
      || `<tr><td colspan="${KOLOM.length}" class="empty">Tidak ada data</td></tr>`}</tbody></table></div>
    <div class="pager"><button data-p="${T.page - 1}" ${T.page === 1 ? "disabled" : ""}>‹</button>
      ${Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - T.page) <= 2)
        .map((p, i, a) => `${i && p - a[i - 1] > 1 ? "<span>…</span>" : ""}<button data-p="${p}" class="${p === T.page ? "on" : ""}">${p}</button>`).join("")}
      <button data-p="${T.page + 1}" ${T.page === pages ? "disabled" : ""}>›</button>
      <span class="muted">halaman ${T.page} dari ${pages}</span></div>`;

  const again = () => renderTable(host, rows);
  const qi = host.querySelector("#t-q");
  qi.addEventListener("input", () => { T.q = qi.value; T.page = 1; again(); const n = host.querySelector("#t-q"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
  host.querySelector("#t-size").addEventListener("change", (e) => { T.size = +e.target.value; T.page = 1; again(); });
  host.querySelectorAll("th").forEach((th) => th.addEventListener("click", () => {
    const k = th.dataset.k; T.asc = T.sort === k ? !T.asc : true; T.sort = k; again();
  }));
  host.querySelectorAll(".pager button").forEach((b) => b.addEventListener("click", () => { T.page = +b.dataset.p; again(); }));
  host.querySelector("#t-csv").addEventListener("click", () => downloadCSV(r));
}

function downloadCSV(rows) {
  const head = KOLOM.map(([, l]) => l);
  const lines = [head.join(",")].concat(rows.map((w) => KOLOM.map(([k]) => {
    const v = w[k]; return typeof v === "number" ? v : `"${String(v).replace(/"/g, '""')}"`;
  }).join(",")));
  const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "sumatera_kemiskinan_2025_filter.csv" });
  document.body.appendChild(a); a.click(); a.remove();
}
