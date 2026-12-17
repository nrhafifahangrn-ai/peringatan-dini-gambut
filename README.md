# Sistem Informasi Peringatan Dini Kebakaran Lahan Gambut — Dashboard Petugas Lapangan

Aplikasi web statis untuk memantau data harian lahan gambut Sabangau, Kalimantan Tengah (192 pengamatan harian), melakukan imputasi dan evaluasi data hilang, memproyeksikan muka air tanah 4 langkah ke depan (h = 4), serta mengklasifikasikan tingkat risiko kebakaran lahan gambut.

- **NIM:** H243600320 (digit terakhir `0` → konsep **Dashboard Petugas Lapangan**)
- **URL Aplikasi (Vercel):** `https://peringatan-dini-gambut-kappa.vercel.app`
- **URL Repositori (GitHub Publik):** `https://github.com/nrhafifahangrn-ai/peringatan-dini-gambut`
---

## Konsep yang Dipilih
**Dashboard Petugas Lapangan** — tampilan satu halaman responsif (*mobile-first* dan *desktop*) yang dirancang untuk membantu petugas patroli membaca status pengamatan terakhir, tren singkat muka air tanah, proyeksi 4 hari ke depan, serta rekomendasi tindakan lapangan secara ringkas dan jelas.

---

## Cara Menjalankan Secara Lokal
Karena aplikasi bersifat statis dan membaca file CSV lokal (`sabangau_sample.csv`) melalui `fetch()`, jalankan menggunakan server lokal (bukan membuka file langsung lewat `file://`):
1. Buka folder `peringatan-dini-gambut` di **Visual Studio Code**.
2. Pasang ekstensi **Live Server** (jika belum ada), lalu klik kanan `index.html` dan pilih **Open with Live Server**.
3. Alternatif lain: jalankan `npx serve` atau `python -m http.server 5500` di terminal dalam folder proyek, lalu buka alamat lokal yang muncul di peramban.

---

## Tangkapan Layar (Screenshot)
![Dashboard dan Proyeksi h=4](ss-1.png)
![Aturan Klasifikasi Risiko dan Grafik Deret Waktu](ss-2.png)
![Imputasi Data Hilang dan Evaluasi RMSE/MAPE](ss-3.png)
![Tabel Data Sensor dan Metodologi/Keterbatasan](ss-4.png)

---

## Sumber dan Pustaka
- **Dataset:** Data harian 192 pengamatan lahan gambut Sabangau, Kalimantan Tengah (`sabangau_sample.csv`, memuat variabel `Temperature`, `Water Table`, `Soil Moisture`, dan `Rainfall` dengan kekosongan data alami).
- **Baseline Keilmuan:** Paket R `peatfr` (*Peat Fire Risk*) serta rujukan Mahdiyasa et al. (2025), *Ecological Informatics* (`doi:10.1016/j.ecoinf.2025.103532`), Taufik et al. (2022), *Agricultural and Forest Meteorology*, dan repositori `github.com/mellygsIn/peatfr`.
- **Regulasi Ambang Muka Air Tanah:** Peraturan Pemerintah (PP) No. 57 Tahun 2016 (ambang kritis muka air tanah gambut `-0,40 m`).
- **Modul Acuan:** Syam'ani (2025), *Pemrosesan Citra Penginderaan Jauh Berbasis Python dan Google Earth Engine, Vol. 1: Fundamentals* (ULM Press), terkait interpolasi/analisis deret waktu, evaluasi akurasi (RMSE/MAPE), klasifikasi tingkat keparahan, dan visualisasi data.
- **Teknologi & Pustaka:** HTML5, CSS3, dan JavaScript murni (termasuk HTML5 `<canvas>` untuk visualisasi grafik); tanpa *backend*, *database*, atau *login*.

---

## Ringkasan Satu Halaman
- **Metode Imputasi Terbaik:** Pada pengujian menyembunyikan acak ~10% (`19 titik`) data terukur pada dataset Sabangau, **Interpolasi Linier** umumnya menghasilkan error lebih rendah dibanding **Moving Average (jendela 5 hari)** (contoh pengujian `Water Table`: RMSE sekitar `0.0124` dan MAPE sekitar `0.97%` pada interpolasi linier dibanding RMSE sekitar `0.0147` dan MAPE sekitar `1.27%` pada moving average; nilai dapat bervariasi tipis setiap kali diacak ulang).
- **Aturan Klasifikasi Risiko:** Berbasis ambang muka air tanah **-0,40 m** (PP No. 57 Tahun 2016) yang dipadukan dengan kelembapan tanah (*Soil Moisture*) dan curah hujan (*Rainfall*):
  - **Rendah:** `WT >= -0,40 m` (Patroli rutin terjadwal & catat kondisi kanal/vegetasi).
  - **Sedang:** `-0,60 m <= WT < -0,40 m` (Tingkatkan frekuensi pemantauan harian & cek tinggi air di sekat kanal).
  - **Tinggi:** `-0,80 m <= WT < -0,60 m` atau `(WT < -0,40 m & SM < 52%)` (Siagakan regu patroli darat di titik rawan kering & cegah pembukaan lahan/pembakaran).
  - **Ekstrem:** `WT < -0,80 m` atau `(WT < -0,60 m & SM < 48% & Rf < 0,005)` (Aktifkan patroli intensif siaga darurat, cek pompa/sekat air, & laporkan segera ke posko pengendalian).
- **Keterbatasan:** Seluruh komputasi berjalan di sisi klien menggunakan data sampel statis 192 hari tanpa data sensor *real-time*, model peramalan kompleks (ARIMA/LSTM/GRU) atau PFVI penuh, maupun analisis spasial wilayah. **Aplikasi ini bukan alat peringatan resmi** dan tidak menggantikan keputusan otoritas atau petugas terkait.
