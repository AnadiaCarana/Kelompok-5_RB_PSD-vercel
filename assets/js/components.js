// Komponen UI: multiselect, kotak cari kab/kota (combobox), dan tabel interaktif.
import { esc, fmt } from "./utils.js";

// ---------- Multiselect ----------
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
  return {
    reset() { el.querySelectorAll("input").forEach((i) => (i.checked = false)); sync(); },
    set(vals) { el.querySelectorAll("input").forEach((i) => (i.checked = vals.includes(i.value))); sync(); },
  };
}
document.addEventListener("click", () => {
  document.querySelectorAll(".ms.open").forEach((m) => m.classList.remove("open"));
  document.querySelectorAll(".cb.open").forEach((m) => m.classList.remove("open"));
});

// ---------- Combobox kab/kota ----------
// sumber(): daftar wilayah yang boleh dipilih; onPick(id|null): dipanggil saat memilih / menghapus pilihan.
export function comboBox(el, sumber, onPick) {
  el.innerHTML = `<label for="cb-in">Cari kabupaten/kota</label>
    <div class="cb"><input id="cb-in" type="search" autocomplete="off" placeholder="Ketik nama, mis. Nias">
    <button type="button" class="cb-x" title="Hapus pilihan" aria-label="Hapus pilihan">×</button><div class="cb-list" role="listbox"></div></div>`;
  const cb = el.querySelector(".cb"), inp = el.querySelector("input"), list = el.querySelector(".cb-list");
  let hasil = [], aktif = 0;
  const tampil = () => {
    const q = inp.value.trim().toLowerCase();
    const cocok = (w) => !q || w.kabkota.toLowerCase().includes(q) || w.provinsi.toLowerCase().includes(q);
    // Semua hasil ditampilkan (bisa di-scroll), dikelompokkan per provinsi; saat mengetik, nama yang diawali kata kunci didahulukan.
    hasil = sumber().filter(cocok).sort((a, b) => a.provinsi.localeCompare(b.provinsi, "id")
      || (q ? (a.kabkota.toLowerCase().startsWith(q) ? 0 : 1) - (b.kabkota.toLowerCase().startsWith(q) ? 0 : 1) : 0)
      || a.kabkota.localeCompare(b.kabkota, "id"));
    aktif = Math.min(aktif, Math.max(0, hasil.length - 1));
    let prov = "";
    list.innerHTML = hasil.length
      ? `<div class="cb-info">${hasil.length} kab/kota${q ? ` cocok dengan "${esc(inp.value.trim())}"` : " · ketik untuk mempersempit"}</div>` + hasil.map((w, i) => {
          const head = w.provinsi !== prov ? `<div class="cb-grp">${esc((prov = w.provinsi))}</div>` : "";
          return `${head}<div class="cb-opt ${i === aktif ? "on" : ""}" data-id="${w.id}" data-i="${i}" role="option"><b>${esc(w.kabkota)}</b><span>${w.status}</span></div>`;
        }).join("")
      : `<div class="cb-none">Tidak ditemukan${sumber().length < 154 ? " (cek filter provinsi/status)" : ""}</div>`;
    cb.classList.add("open");
    const on = list.querySelector(".cb-opt.on");
    if (on && q !== null) on.scrollIntoView({ block: "nearest" });
  };
  const pilih = (id) => { const w = sumber().find((x) => x.id === id); inp.value = w ? w.kabkota : ""; cb.classList.remove("open"); onPick(w ? w.id : null); };
  inp.addEventListener("focus", () => { aktif = 0; tampil(); list.scrollTop = 0; });
  inp.addEventListener("click", (e) => e.stopPropagation());
  inp.addEventListener("input", () => { aktif = 0; tampil(); if (!inp.value) onPick(null); });
  inp.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); aktif = (aktif + (e.key === "ArrowDown" ? 1 : -1) + hasil.length) % Math.max(hasil.length, 1);
      list.querySelectorAll(".cb-opt").forEach((o) => o.classList.toggle("on", +o.dataset.i === aktif));
      list.querySelector(".cb-opt.on")?.scrollIntoView({ block: "nearest" });
    }
    else if (e.key === "Enter" && hasil[aktif]) { e.preventDefault(); pilih(hasil[aktif].id); inp.blur(); }
    else if (e.key === "Escape") cb.classList.remove("open");
  });
  list.addEventListener("mousedown", (e) => { const o = e.target.closest(".cb-opt"); if (o) { e.preventDefault(); pilih(+o.dataset.id); inp.blur(); } });
  el.querySelector(".cb-x").addEventListener("click", (e) => { e.stopPropagation(); inp.value = ""; cb.classList.remove("open"); onPick(null); });
  return { set(w) { inp.value = w ? w.kabkota : ""; cb.classList.toggle("has", !!w); } };
}

// ---------- Tabel ----------
// opsi.kolom: [kunci, judul, desimal?]; opsi.nama: nama file CSV; status tabel disimpan per opsi.id.
const STATE = {};
export function renderTable(host, rows, opsi) {
  const KOLOM = opsi.kolom;
  const T = (STATE[opsi.id] ??= { q: "", sort: KOLOM[0][0], asc: true, page: 1, size: opsi.size || 15 });
  const sel = (w, k) => (opsi.nilai ? opsi.nilai(w, k) : w[k]);
  const q = T.q.toLowerCase();
  let r = rows.filter((w) => !q || KOLOM.some(([k]) => String(sel(w, k) ?? "").toLowerCase().includes(q)));
  r.sort((a, b) => {
    const x = sel(a, T.sort), y = sel(b, T.sort);
    if (x === null || x === undefined) return 1;
    if (y === null || y === undefined) return -1;
    const c = typeof x === "number" ? x - y : String(x).localeCompare(String(y), "id");
    return (T.asc ? c : -c) || a.id - b.id;
  });
  const pages = Math.max(1, Math.ceil(r.length / T.size));
  T.page = Math.min(T.page, pages);
  const part = r.slice((T.page - 1) * T.size, T.page * T.size);
  const sel_id = opsi.sorot;
  const sel_cell = (w, k, d) => {
    const v = sel(w, k);
    if (k === "kelompok" || k === "pred_final") return `<td><span class="badge ${v}">${v}</span></td>`;
    if (d !== undefined) return `<td class="num">${v === null || v === undefined ? '<span class="na">NA</span>' : fmt(v, d)}</td>`;
    return `<td>${esc(v)}</td>`;
  };

  host.innerHTML = `
    <div class="tbl-bar">
      <input type="search" class="t-q" placeholder="Cari di tabel" value="${esc(T.q)}">
      <span class="muted">${r.length} baris · klik judul kolom untuk mengurutkan</span>
      <select class="t-size" style="width:auto">${[10, 15, 25, 50].map((n) => `<option ${n === T.size ? "selected" : ""}>${n}</option>`).join("")}</select>
      <button class="btn t-csv" style="margin-left:auto">Unduh CSV</button>
    </div>
    <div class="tbl-wrap" style="max-height:none"><table class="tbl"><thead><tr>${KOLOM.map(([k, l, d]) =>
      `<th data-k="${k}" class="${d !== undefined ? "num" : ""}">${l}${T.sort === k ? `<span class="arr">${T.asc ? "▲" : "▼"}</span>` : ""}</th>`).join("")}</tr></thead>
    <tbody>${part.map((w) => `<tr class="${w.id === sel_id ? "sorot" : ""}">${KOLOM.map(([k, , d]) => sel_cell(w, k, d)).join("")}</tr>`).join("")
      || `<tr><td colspan="${KOLOM.length}" class="empty">Tidak ada data</td></tr>`}</tbody></table></div>
    <div class="pager"><button data-p="${T.page - 1}" ${T.page === 1 ? "disabled" : ""}>‹</button>
      ${Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - T.page) <= 2)
        .map((p, i, a) => `${i && p - a[i - 1] > 1 ? "<span>…</span>" : ""}<button data-p="${p}" class="${p === T.page ? "on" : ""}">${p}</button>`).join("")}
      <button data-p="${T.page + 1}" ${T.page === pages ? "disabled" : ""}>›</button>
      <span class="muted">halaman ${T.page} dari ${pages}</span></div>`;

  const again = () => renderTable(host, rows, opsi);
  const qi = host.querySelector(".t-q");
  qi.addEventListener("input", () => { T.q = qi.value; T.page = 1; again(); const n = host.querySelector(".t-q"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
  host.querySelector(".t-size").addEventListener("change", (e) => { T.size = +e.target.value; T.page = 1; again(); });
  host.querySelectorAll("th").forEach((th) => th.addEventListener("click", () => {
    const k = th.dataset.k; T.asc = T.sort === k ? !T.asc : true; T.sort = k; again();
  }));
  host.querySelectorAll(".pager button").forEach((b) => b.addEventListener("click", () => { T.page = +b.dataset.p; again(); }));
  host.querySelector(".t-csv").addEventListener("click", () => downloadCSV(r, KOLOM, sel, opsi.nama || "data.csv"));
}

function downloadCSV(rows, KOLOM, sel, nama) {
  const lines = [KOLOM.map(([, l]) => `"${l}"`).join(",")].concat(rows.map((w) => KOLOM.map(([k]) => {
    const v = sel(w, k); return v === null || v === undefined ? "NA" : typeof v === "number" ? v : `"${String(v).replace(/"/g, '""')}"`;
  }).join(",")));
  const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: nama });
  document.body.appendChild(a); a.click(); a.remove();
}
