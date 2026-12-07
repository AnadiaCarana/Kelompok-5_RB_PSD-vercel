# Sumatera Poverty Analytics Dashboard · versi Vercel (statis)

Situs statis HTML + JavaScript, tanpa server Python dan tanpa langkah build.
Lima halaman: Overview, Eksplorasi Data, Hasil Clustering, Prediksi Model, Evaluasi Model.
Semua angka dibaca dari `data/dashboard_data.json`, hasil menjalankan ulang notebook
`Kel_5_RB_Projek_PSD.ipynb` pada `Dataset_Sumatera_V5.xlsx` (angka identik dengan notebook).

## Jalankan lokal
```bash
python -m http.server 8000
```
Buka http://localhost:8000. Jangan buka `index.html` langsung sebagai file, karena data dimuat dengan `fetch`.

## Deploy ke Vercel
Cara 1 (GitHub): upload isi folder ini ke repo baru → vercel.com → **Add New → Project** → import repo →
Framework preset **Other**, build command dan output directory dikosongkan → **Deploy**.

Cara 2 (CLI): dari folder ini jalankan `npx vercel --prod`.

## Struktur
```
index.html                 kerangka: sidebar, header, filter global
assets/style.css           tema navy-putih-teal, responsif
assets/js/main.js          routing hash dan filter
assets/js/state.js         data dan status filter
assets/js/components.js    multiselect, tabel (cari, urut, pagination, CSV)
assets/js/pages/*.js       satu modul per halaman
assets/vendor/plotly.min.js  Plotly.js 2.35.2 (lokal, tanpa CDN)
data/dashboard_data.json
vercel.json
```
