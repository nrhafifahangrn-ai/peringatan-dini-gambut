let dataGlobal = [];
let variabelAktif = "waterTable";

function parseAngka(nilai) {
  if (nilai === undefined || nilai === null) return null;
  const bersih = String(nilai).trim().replace(",", ".");
  if (bersih === "" || bersih.toLowerCase() === "na" || bersih.toLowerCase() === "nan") {
    return null;
  }
  const angka = Number(bersih);
  return Number.isNaN(angka) ? null : angka;
}

function pecahBarisCSV(baris) {
  const hasil = [];
  let sekarang = "";
  let dalamKutip = false;

  for (let i = 0; i < baris.length; i++) {
    const ch = baris[i];
    if (ch === '"') {
      dalamKutip = !dalamKutip;
    } else if (ch === "," && !dalamKutip) {
      hasil.push(sekarang.trim());
      sekarang = "";
    } else {
      sekarang += ch;
    }
  }
  hasil.push(sekarang.trim());
  return hasil;
}

function parseCSV(teksCSV) {
  const bersihAwal = teksCSV.replace(/^\uFEFF/, "").trim();
  const barisList = bersihAwal
    .split(/\r?\n/)
    .map((b) => b.trim())
    .filter((b) => b !== "");

  const header = pecahBarisCSV(barisList[0]);
  const rows = [];

  for (let i = 1; i < barisList.length; i++) {
    const kolom = pecahBarisCSV(barisList[i]);
    const item = {};
    header.forEach((namaKolom, idx) => {
      item[namaKolom] = kolom[idx] ?? "";
    });

    const day = parseAngka(item["day-"]);
    if (day === null) continue;

    rows.push({
      day,
      temperature: parseAngka(item["Temperature"]),
      waterTable: parseAngka(item["Water Table"]),
      soilMoisture: parseAngka(item["Soil Moisture"]),
      rainfall: parseAngka(item["Rainfall"]),
    });
  }
  return rows;
}

function tampilkanSel(nilai, satuan = "") {
  if (nilai === null) {
    return `<td class="missing">Kosong</td>`;
  }
  return `<td>${nilai.toFixed(3)}${satuan ? ` ${satuan}` : ""}</td>`;
}

function imputasiLinear(arr) {
  const hasil = [...arr];
  const n = hasil.length;

  for (let i = 0; i < n; i++) {
    if (hasil[i] !== null) continue;

    let kiri = i - 1;
    while (kiri >= 0 && hasil[kiri] === null) kiri--;

    let kanan = i + 1;
    while (kanan < n && hasil[kanan] === null) kanan++;

    if (kiri >= 0 && kanan < n) {
      const rasio = (i - kiri) / (kanan - kiri);
      hasil[i] = hasil[kiri] + rasio * (hasil[kanan] - hasil[kiri]);
    } else if (kiri >= 0) {
      hasil[i] = hasil[kiri];
    } else if (kanan < n) {
      hasil[i] = hasil[kanan];
    } else {
      hasil[i] = 0;
    }
  }
  return hasil;
}

function imputasiMovingAverage(arr, radius = 2) {
  const hasil = [...arr];
  const n = hasil.length;
  const fallbackLinear = imputasiLinear(arr);

  for (let i = 0; i < n; i++) {
    if (hasil[i] !== null) continue;

    const tetangga = [];
    for (let j = Math.max(0, i - radius); j <= Math.min(n - 1, i + radius); j++) {
      if (j !== i && arr[j] !== null) {
        tetangga.push(arr[j]);
      }
    }

    if (tetangga.length > 0) {
      hasil[i] = tetangga.reduce((a, b) => a + b, 0) / tetangga.length;
    } else {
      hasil[i] = fallbackLinear[i];
    }
  }
  return hasil;
}

function hitungError(aktualList, prediksiList) {
  let sumSq = 0;
  let sumAbsPct = 0;
  let countMape = 0;

  for (let i = 0; i < aktualList.length; i++) {
    const a = aktualList[i];
    const p = prediksiList[i];
    const diff = p - a;
    sumSq += diff * diff;

    if (Math.abs(a) > 1e-9) {
      sumAbsPct += Math.abs((a - p) / a) * 100;
      countMape++;
    }
  }

  const rmse = Math.sqrt(sumSq / aktualList.length);
  const mape = countMape > 0 ? sumAbsPct / countMape : null;
  return { rmse, mape };
}

function evaluasiImputasi(data, kunci) {
  const seriAsli = data.map((d) => d[kunci]);
  const indeksValid = seriAsli
    .map((v, idx) => (v !== null ? idx : -1))
    .filter((idx) => idx !== -1);

  const jumlahUji = Math.max(1, Math.round(indeksValid.length * 0.1));
  const acak = [...indeksValid].sort(() => Math.random() - 0.5);
  const indeksDisembunyikan = acak.slice(0, jumlahUji);

  const seriTersembunyi = [...seriAsli];
  indeksDisembunyikan.forEach((idx) => {
    seriTersembunyi[idx] = null;
  });

  const hasilLinear = imputasiLinear(seriTersembunyi);
  const hasilMA = imputasiMovingAverage(seriTersembunyi, 2);

  const aktual = indeksDisembunyikan.map((idx) => seriAsli[idx]);
  const predLinear = indeksDisembunyikan.map((idx) => hasilLinear[idx]);
  const predMA = indeksDisembunyikan.map((idx) => hasilMA[idx]);

  const errLinear = hitungError(aktual, predLinear);
  const errMA = hitungError(aktual, predMA);

  const terbaik = errLinear.rmse <= errMA.rmse ? "Interpolasi Linier" : "Moving Average (5 hari)";
  const fmtMape = (m) => (m === null ? "N/A (ada nilai 0)" : `${m.toFixed(2)}%`);

  document.getElementById("tabel-evaluasi").innerHTML = `
    <div class="table-wrap" style="max-height:none;">
      <table>
        <thead>
          <tr>
            <th>Metode Imputasi</th>
            <th>Titik Diuji (10%)</th>
            <th>RMSE</th>
            <th>MAPE</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Interpolasi Linier</strong></td>
            <td>${jumlahUji} titik</td>
            <td>${errLinear.rmse.toFixed(4)}</td>
            <td>${fmtMape(errLinear.mape)}</td>
          </tr>
          <tr>
            <td><strong>Moving Average (jendela 5 hari)</strong></td>
            <td>${jumlahUji} titik</td>
            <td>${errMA.rmse.toFixed(4)}</td>
            <td>${fmtMape(errMA.mape)}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="sub" style="margin:8px 0 0;">
      <strong>Metode terbaik saat ini:</strong> ${terbaik} (RMSE terendah pada pengujian 10% data).
    </p>
  `;
}

// W4: Proyeksi h = 4 langkah ke depan memakai regresi linier dari N titik terakhir
function proyeksiLinearNTerakhir(seriImputasi, nTitik = 14, horizon = 4) {
  const cuplikan = seriImputasi.slice(-nTitik);
  const n = cuplikan.length;

  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;

  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += cuplikan[i];
    sumXY += i * cuplikan[i];
    sumXX += i * i;
  }

  const penyebut = n * sumXX - sumX * sumX;
  const slope = penyebut !== 0 ? (n * sumXY - sumX * sumY) / penyebut : 0;
  const intercept = (sumY - slope * sumX) / n;

  const proyeksi = [];
  for (let h = 1; h <= horizon; h++) {
    const xMasaDepan = n - 1 + h;
    proyeksi.push(intercept + slope * xMasaDepan);
  }
  return { proyeksi, slope };
}

// W5: Klasifikasi 4 kelas risiko + 1 rekomendasi tindakan per kelas
function klasifikasiRisiko(wt, sm = null, rf = null) {
  const nilaiSM = sm ?? 55;
  const nilaiRf = rf ?? 0;

  if (wt < -0.8 || (wt < -0.6 && nilaiSM < 48 && nilaiRf < 0.005)) {
    return {
      kelas: "Ekstrem",
      kelasCss: "risk-ekstrem",
      tindakan: "Aktifkan patroli intensif siaga darurat, cek pompa/sekat air, dan laporkan segera ke posko pengendalian.",
    };
  }
  if (wt < -0.6 || (wt < -0.4 && nilaiSM < 52)) {
    return {
      kelas: "Tinggi",
      kelasCss: "risk-tinggi",
      tindakan: "Siagakan regu patroli darat di titik rawan kering dan cegah aktivitas pembukaan lahan atau pembakaran.",
    };
  }
  if (wt < -0.4) {
    return {
      kelas: "Sedang",
      kelasCss: "risk-sedang",
      tindakan: "Tingkatkan frekuensi pemantauan harian dan periksa tinggi muka air di sekat kanal.",
    };
  }
  return {
    kelas: "Rendah",
    kelasCss: "risk-rendah",
    tindakan: "Lakukan patroli rutin terjadwal dan catat kondisi kanal serta vegetasi.",
  };
}

function tampilkanProyeksiDanRisiko(data) {
  const wtImputasi = imputasiLinear(data.map((d) => d.waterTable));
  const smImputasi = imputasiLinear(data.map((d) => d.soilMoisture));
  const rfImputasi = imputasiLinear(data.map((d) => d.rainfall));

  const { proyeksi, slope } = proyeksiLinearNTerakhir(wtImputasi, 14, 4);
  const hariTerakhir = data[data.length - 1]?.day ?? data.length;
  const smTerakhir = smImputasi[smImputasi.length - 1];
  const rfTerakhir = rfImputasi[rfImputasi.length - 1];

  const barisHtml = proyeksi
    .map((wtPred, idx) => {
      const hariKe = hariTerakhir + idx + 1;
      const status = klasifikasiRisiko(wtPred, smTerakhir, rfTerakhir);
      return `
        <tr>
          <td>Hari ke-${hariKe} (h+${idx + 1})</td>
          <td>${wtPred.toFixed(3)} m</td>
          <td><span class="badge ${status.kelasCss}">${status.kelas}</span></td>
          <td>${status.tindakan}</td>
        </tr>
      `;
    })
    .join("");

  document.getElementById("hasil-proyeksi").innerHTML = `
    <p class="sub" style="margin-bottom:8px;">
      <strong>Kemiringan tren (slope 14 hari):</strong> ${slope >= 0 ? "+" : ""}${slope.toFixed(4)} m/hari
      (menggunakan acuan SM terakhir ${smTerakhir.toFixed(1)}% dan Rf terakhir ${rfTerakhir.toFixed(3)}).
    </p>
    <div class="table-wrap" style="max-height:none;">
      <table>
        <thead>
          <tr>
            <th>Langkah Proyeksi</th>
            <th>Prediksi WT</th>
            <th>Kelas Risiko</th>
            <th>Rekomendasi Tindakan</th>
          </tr>
        </thead>
        <tbody>${barisHtml}</tbody>
      </table>
    </div>
  `;
}

function gambarGrafikDeret(data, kunci) {
  const canvas = document.getElementById("grafik-deret");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  ctx.clearRect(0, 0, W, H);

  const pad = { top: 20, right: 20, bottom: 34, left: 56 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const validVals = data.map((d) => d[kunci]).filter((v) => v !== null);
  let minVal = Math.min(...validVals);
  let maxVal = Math.max(...validVals);
  if (kunci === "waterTable") {
    minVal = Math.min(minVal, -0.5);
    maxVal = Math.max(maxVal, -0.3);
  }
  const rentang = maxVal - minVal || 1;

  const keX = (idx) => pad.left + (idx / Math.max(data.length - 1, 1)) * plotW;
  const keY = (val) => pad.top + (1 - (val - minVal) / rentang) * plotH;

  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 1;
  ctx.fillStyle = "#52606d";
  ctx.font = "12px system-ui, sans-serif";

  for (let i = 0; i <= 4; i++) {
    const rasio = i / 4;
    const y = pad.top + rasio * plotH;
    const labelAngka = maxVal - rasio * rentang;

    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(W - pad.right, y);
    ctx.stroke();

    ctx.fillText(labelAngka.toFixed(2), 8, y + 4);
  }

  if (kunci === "waterTable" && -0.4 >= minVal && -0.4 <= maxVal) {
    const yAmbang = keY(-0.4);
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = "#d97706";
    ctx.beginPath();
    ctx.moveTo(pad.left, yAmbang);
    ctx.lineTo(W - pad.right, yAmbang);
    ctx.stroke();
    ctx.fillStyle = "#b45309";
    ctx.fillText("Ambang -0,40 m", W - pad.right - 92, yAmbang - 5);
    ctx.restore();
  }

  ctx.strokeStyle = "#0f766e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  let mulaiGaris = false;

  data.forEach((d, idx) => {
    const v = d[kunci];
    if (v === null) {
      mulaiGaris = false;
      return;
    }
    const x = keX(idx);
    const y = keY(v);
    if (!mulaiGaris) {
      ctx.moveTo(x, y);
      mulaiGaris = true;
    } else {
      ctx.lineTo(x, y);
    }
  });
  ctx.stroke();

  const yKosong = pad.top + plotH * 0.5;
  data.forEach((d, idx) => {
    if (d[kunci] === null) {
      const x = keX(idx);
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.arc(x, yKosong, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  ctx.fillStyle = "#52606d";
  ctx.fillText("Hari ke-1", pad.left, H - 10);
  ctx.fillText(`Hari ke-${Math.round(data.length / 2)}`, pad.left + plotW * 0.45, H - 10);
  ctx.fillText(`Hari ke-${data.length}`, W - pad.right - 52, H - 10);
}

function gambarGrafikImputasi(data, kunci) {
  const canvas = document.getElementById("grafik-imputasi");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  ctx.clearRect(0, 0, W, H);

  const seriAsli = data.map((d) => d[kunci]);
  const seriLinear = imputasiLinear(seriAsli);
  const seriMA = imputasiMovingAverage(seriAsli, 2);

  const semuaNilai = [...seriLinear, ...seriMA];
  const minVal = Math.min(...semuaNilai);
  const maxVal = Math.max(...semuaNilai);
  const rentang = maxVal - minVal || 1;

  const pad = { top: 18, right: 20, bottom: 30, left: 56 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const keX = (idx) => pad.left + (idx / Math.max(data.length - 1, 1)) * plotW;
  const keY = (val) => pad.top + (1 - (val - minVal) / rentang) * plotH;

  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 1;
  ctx.fillStyle = "#52606d";
  ctx.font = "12px system-ui, sans-serif";

  for (let i = 0; i <= 4; i++) {
    const rasio = i / 4;
    const y = pad.top + rasio * plotH;
    const labelAngka = maxVal - rasio * rentang;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(W - pad.right, y);
    ctx.stroke();
    ctx.fillText(labelAngka.toFixed(2), 8, y + 4);
  }

  ctx.strokeStyle = "#0f766e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  seriLinear.forEach((v, idx) => {
    const x = keX(idx);
    const y = keY(v);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  ctx.strokeStyle = "#2563eb";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  seriMA.forEach((v, idx) => {
    const x = keX(idx);
    const y = keY(v);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  seriAsli.forEach((v, idx) => {
    if (v === null) {
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.arc(keX(idx), keY(seriLinear[idx]), 5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function isiRingkasanLapangan(data) {
  const terakhir = data[data.length - 1];
  const wtTerakhir = terakhir?.waterTable;

  document.getElementById("status-terakhir").textContent =
    wtTerakhir !== null ? `WT ${wtTerakhir.toFixed(3)} m` : "WT Kosong";

  const tempStr = terakhir?.temperature !== null ? `${terakhir.temperature.toFixed(1)} °C` : "-";
  const smStr = terakhir?.soilMoisture !== null ? `${terakhir.soilMoisture.toFixed(1)}%` : "-";
  document.getElementById("detail-terakhir").textContent =
    `Suhu: ${tempStr} | Lembap: ${smStr}`;

  const tujuhHari = data.slice(-7).map((d) => d.waterTable).filter((v) => v !== null);
  if (tujuhHari.length >= 2) {
    const selisih = tujuhHari[tujuhHari.length - 1] - tujuhHari[0];
    document.getElementById("tren-wt").textContent =
      `${selisih >= 0 ? "+" : ""}${selisih.toFixed(3)} m`;
    document.getElementById("detail-tren").textContent =
      selisih < 0 ? "Muka air tanah cenderung menurun" : "Muka air tanah cenderung naik/stabil";
  }

  if (wtTerakhir !== null) {
    const statusHariIni = klasifikasiRisiko(
      wtTerakhir,
      terakhir.soilMoisture,
      terakhir.rainfall
    );
    document.getElementById("aksi-awal").innerHTML =
      `Risiko <span class="badge ${statusHariIni.kelasCss}">${statusHariIni.kelas}</span>`;
    document.getElementById("detail-aksi").textContent = statusHariIni.tindakan;
  }
}

function perbaruiVisualisasi(kunci) {
  variabelAktif = kunci;
  gambarGrafikDeret(dataGlobal, kunci);
  gambarGrafikImputasi(dataGlobal, kunci);
  evaluasiImputasi(dataGlobal, kunci);
}

async function muatDataset() {
  const ringkasanEl = document.getElementById("ringkasan");
  const tbodyEl = document.getElementById("tbody-data");

  try {
    const res = await fetch("./sabangau_sample.csv");
    if (!res.ok) {
      throw new Error(`Gagal memuat CSV (status ${res.status})`);
    }
    const teks = await res.text();
    dataGlobal = parseCSV(teks);

    const kosongWT = dataGlobal.filter((d) => d.waterTable === null).length;
    const kosongSM = dataGlobal.filter((d) => d.soilMoisture === null).length;
    const kosongRf = dataGlobal.filter((d) => d.rainfall === null).length;
    const kosongTemp = dataGlobal.filter((d) => d.temperature === null).length;

    ringkasanEl.innerHTML = `
      <strong>Total baris:</strong> ${dataGlobal.length} hari |
      <strong>Data kosong:</strong> WT (${kosongWT}), SM (${kosongSM}), Rf (${kosongRf}), Temp (${kosongTemp})
    `;

    isiRingkasanLapangan(dataGlobal);
    tampilkanProyeksiDanRisiko(dataGlobal);
    perbaruiVisualisasi(variabelAktif);

    tbodyEl.innerHTML = dataGlobal
      .map(
        (d) => `
        <tr>
          <td>${d.day}</td>
          ${tampilkanSel(d.temperature, "°C")}
          ${tampilkanSel(d.waterTable, "m")}
          ${tampilkanSel(d.soilMoisture, "%")}
          ${tampilkanSel(d.rainfall)}
        </tr>
      `
      )
      .join("");
  } catch (err) {
    ringkasanEl.innerHTML = `<span style="color:#b91c1c;">Error: ${err.message}. Pastikan halaman dibuka lewat local server.</span>`;
  }
}

document.getElementById("pilih-variabel").addEventListener("change", (e) => {
  if (dataGlobal.length > 0) {
    perbaruiVisualisasi(e.target.value);
  }
});

document.getElementById("btn-evaluasi").addEventListener("click", () => {
  if (dataGlobal.length > 0) {
    evaluasiImputasi(dataGlobal, variabelAktif);
  }
});

muatDataset();