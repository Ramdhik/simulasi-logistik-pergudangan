# Tutorial Simulasi & Test Case — Komputasi Terdistribusi

Panduan langkah demi langkah untuk mendemonstrasikan **Warehouse Orchestrator** dalam mata kuliah Komputasi Paralel & Terdistribusi. Setiap skenario dirancang sebagai test case mandiri — bisa didemokan secara terpisah atau berurutan.

> Buka `index.html` di browser. Gunakan tombol **Reset System** di tab Simulasi untuk memulai ulang setiap skenario.

---

## Daftar Isi

1. [Persiapan Demo](#persiapan-demo)
2. [Skenario 1: Single Server / Sequential Processing](#skenario-1-single-server--sequential-processing)
3. [Skenario 2: Paralelisasi & Perbandingan Mode](#skenario-2-paralelisasi--perbandingan-mode)
4. [Skenario 3: Fault Tolerance (8 Sub-Skenario)](#skenario-3-fault-tolerance)
   - [3a. Re-route Otomatis Saat Stok Habis](#3a-re-route-otomatis-saat-stok-habis)
   - [3b. Retry dengan Exponential Backoff](#3b-retry-dengan-exponential-backoff)
   - [3c. 1 Node Mati — Partial Failure](#3c-1-node-mati--partial-failure)
   - [3d. 2 Node Mati — Majority Failure](#3d-2-node-mati--majority-failure)
   - [3e. 4 Node Mati — Complete System Outage](#3e-4-node-mati--complete-system-outage)
   - [3f. Node Mati di Tengah Pemrosesan](#3f-node-mati-di-tengah-pemrosesan)
   - [3g. Pemulihan Node — Recovery After Failure](#3g-pemulihan-node--recovery-after-failure)
   - [3h. Cascading Failure — Node Mati Satu Per Satu](#3h-cascading-failure--node-mati-satu-per-satu)
5. [Skenario 4: High Traffic & Load Testing](#skenario-4-high-traffic--load-testing)
6. [Skenario 5: Simulasi Bencana Dunia Nyata](#skenario-5-simulasi-bencana-dunia-nyata)
   - [5a. Flash Sale — Beban Tinggi + Stok Terbatas](#5a-flash-sale--beban-tinggi--stok-terbatas)
   - [5b. Data Center Outage — 2 Node Mati + Beban Berat](#5b-data-center-outage--2-node-mati--beban-berat)
   - [5c. Network Partition — Node Hidup Tapi Tak Sinkron](#5c-network-partition--node-hidup-tapi-tak-sinkron)
7. [Tabel Perbandingan Mode Pemrosesan](#tabel-perbandingan-mode-pemrosesan)
8. [Rangkuman Presentasi](#rangkuman-presentasi)
9. [Urutan Demo yang Direkomendasikan](#urutan-demo-yang-direkomendasikan)

---

## Persiapan Demo

### Sebelum mulai
- **Buka `index.html`** di browser (Chrome/Firefox disarankan)
- **Refresh halaman** (`F5`) sebelum tiap skenario untuk reset state
- Kenali 3 tab navigasi:

| Tab | Isi |
|-----|-----|
| **Dashboard** | 4 zone card + toggle ON/OFF + ringkasan statistik |
| **Simulasi** | Control Panel + System Log (tempat utama observasi) |
| **Performa** | Tabel perbandingan + bar chart + database inventory |

### Tombol cepat
| Tombol | Fungsi |
|--------|--------|
| **Reset System** | Reset inventory, orders, log, counter, & aktifkan semua zone |
| **Clear** (di header log) | Hapus log tanpa reset data |
| **Sync Replication** (tab Performa) | Sinkronisasi manual inventory antar zone |

### Yang diamati di setiap skenario

| Elemen | Lokasi | Arti |
|--------|--------|------|
| Log step-by-step (Check/Pick/Pack/Ship) | Tab Simulasi | Detail pemrosesan tiap order + timing |
| Zone card toggle switch | Tab Dashboard | Aktif/nonaktif node |
| "X of 4 zones active" | Tab Dashboard | Indikator health sistem |
| Failed count per zone | Tab Dashboard | Berapa order gagal di zone tersebut |
| Performance table | Tab Performa | Execution time, speedup, throughput |
| Inventory table | Tab Performa | Stok per produk per zone (merah = < 30) |

---

## Skenario 1: Single Server / Sequential Processing

### Konsep

Mode **Sequential** menyimulasikan arsitektur single-server: order diproses **satu per satu** dalam loop. Order berikutnya menunggu order sebelumnya selesai menjalani 4 langkah warehouse (Check Stok -> Pick -> Pack -> Ship).

> **Analogi nyata:** Satu kasir melayani antrian pelanggan. Pelanggan berikutnya baru dilayani setelah pelanggan sebelumnya selesai.

### Tujuan
- Memahami cara kerja pemrosesan single-thread
- Mendapatkan baseline performa (pembanding untuk mode lain)
- Mengamati tidak ada konkurensi — hanya 1 order aktif per waktu

### Langkah Demo

1. Tab **Simulasi** -> input `15` di kolom custom -> klik **Generate**
2. Klik mode **Sequential** (tombol jadi ungu/aktif)
3. Klik **Run (Selected Mode)** atau tekan `Enter`
4. Amati **System Log** di bawah control panel

### Ekspektasi Log

```
14:30:01   --- Mode: sequential ---
14:30:01   === Generated 15 orders | Queue: 15 ===
14:30:01   --- SEQUENTIAL MODE ---

14:30:01     Zone A | Order #1: Laptop x3
14:30:01       Zone A | Check stok: Laptop (87 tersedia, butuh 3) [15ms]
14:30:01       Zone A | Stok Laptop: 87 -> 84
14:30:02       Zone A | Pick: Laptop x3 [28ms]
14:30:02       Zone A | Pack: Laptop x3 [22ms]
14:30:02       Zone A | Ship: Laptop x3 [12ms]
14:30:02       Zone A | Order #1 selesai [total: 92ms]

14:30:02     Zone B | Order #2: Mouse x2
14:30:02       Zone B | Check stok: Mouse (64 tersedia, butuh 2) [18ms]
14:30:02       Zone B | Stok Mouse: 64 -> 62
14:30:02       Zone B | Pick: Mouse x2 [35ms]
14:30:03       Zone B | Pack: Mouse x2 [18ms]
14:30:03       Zone B | Ship: Mouse x2 [8ms]
14:30:03       Zone B | Order #2 selesai [total: 97ms]

... (order #3 - #15) ...

14:30:16   sequential: 15243.1ms, 15 orders processed
```

### Yang Diamati

| Observasi | Penjelasan |
|-----------|------------|
| Order diproses **berurutan** | Order #2 mulai setelah Order #1 selesai total. Tidak ada overlap. |
| Zone bergilir (round-robin) | #1 Zone A, #2 Zone B, #3 Zone C, #4 Zone D, #5 Zone A, dst. |
| Setiap order melalui 4 langkah | Check stok -> Pick -> Pack -> Ship, dengan timing per langkah |
| Tidak ada konkurensi | Saat Zone A memproses, Zone B/C/D IDLE. Utilisasi rendah. |
| Total waktu = linear | 15 order x ~100ms = ~1.5 detik |

### Kesimpulan Presentasi

> "Ini adalah arsitektur single-server. Sederhana dan bebas race condition, tapi **tidak scalable**. Waktu eksekusi naik secara LINEAR terhadap jumlah order. Di dunia nyata, sistem seperti ini tidak akan mampu menangani ratusan order per detik."

---

## Skenario 2: Paralelisasi & Perbandingan Mode

### Konsep

Sistem memiliki **3 mode pemrosesan** yang merepresentasikan evolusi arsitektur: dari single-thread hingga distributed worker pool.

| Mode | Cara Kerja | Analogi |
|------|-----------|---------|
| **Sequential** | Loop 1 per 1 | 1 kasir, 1 antrian |
| **Async (Promise.all)** | Semua order paralel | 1 kasir melayani semua pelanggan sekaligus (super cepat tapi chaos) |
| **Worker Pool** | 4 batch per zone, paralel | 4 kasir, masing-masing punya antrian sendiri |

### Tujuan
- Membandingkan throughput & speedup ketiga mode secara side-by-side
- Membuktikan bahwa distribusi kerja ke 4 node menghasilkan speedup signifikan
- Memahami trade-off konkurensi vs overhead koordinasi

### Langkah Demo

1. Tab **Simulasi** -> input `40` -> **Generate**
2. Klik **Run Full Benchmark (3 Mode)** (tombol hijau)
3. Amati:
   - **Progress bar** naik 33% -> 66% -> 100%
   - **System Log** — setiap mode di-log secara berurutan dengan inventory di-reset di antaranya
4. Setelah selesai, buka tab **Performa** untuk melihat hasil

### Yang Diamati

| Observasi | Penjelasan |
|-----------|------------|
| Sequential paling lambat | 40 order x ~100ms = ~4 detik. Baseline. |
| Async (Promise.all) ~2.5x lebih cepat | Semua order paralel, tapi bisa bottleneck di satu zone |
| Worker Pool ~5x lebih cepat | 4 zone = 4 worker independen, masing-masing proses batch-nya |
| Bar chart menunjukkan perbedaan visual | Sequential = bar tertinggi (paling lambat), Worker Pool = terpendek |

### Tips Presentasi

1. **Sebelum benchmark:** "Mari kita lihat — berapa lama 40 order diproses dengan cara tradisional (satu per satu)?"
2. **Setelah benchmark, tunjuk bar chart:** "Lihat perbedaannya — Worker Pool **5x lebih cepat**. Ini bukan ajaib, ini hasil dari membagi kerja ke 4 node."
3. **Koneksi dunia nyata:** "Bayangkan warehouse Amazon dengan 100 node — bukan lagi 5x, tapi 100x lebih cepat."

---

## Skenario 3: Fault Tolerance

Delapan sub-skenario ini adalah **inti demo** — menunjukkan bagaimana sistem terdistribusi bertahan terhadap kegagalan.

---

### 3a. Re-route Otomatis Saat Stok Habis

#### Konsep
Ketika zone menerima order tapi stok lokal tidak cukup, zone **mencari stok di zone lain** (distributed database lookup). Ini menunjukkan bahwa inventory bersifat terdistribusi (database sharding) dan data tidak tersentralisasi.

> **Analogi nyata:** Toko A kehabisan barang — sistem otomatis cek Toko B. Jika Toko B punya, barang dikirim dari Toko B. Pelanggan tidak perlu tahu.

#### Langkah Demo

1. **Reset System** -> Tab **Performa**, lihat tabel inventory, cari produk dengan stok rendah di Zone A
2. Tab **Simulasi** -> generate **30 order** -> pilih mode **Async**
3. **Run** -> cari di log entri dengan `Stok tidak cukup, mencari di zone lain...`

#### Ekspektasi Log

```
14:35:12     Zone A | Order #8: Keyboard x4
14:35:12       Zone A | Check stok: Keyboard (2 tersedia, butuh 4) [12ms]
14:35:12       Zone A | Stok tidak cukup, mencari di zone lain...
14:35:12       Zone A | Re-route ke Zone B (stok: 87 -> 83)
14:35:12       Zone A | Pick: Keyboard x4 [22ms]
14:35:12       Zone A | Pack: Keyboard x4 [15ms]
14:35:12       Zone A | Ship: Keyboard x4 [10ms]
14:35:12       Zone A | Order #8 selesai [total: 74ms]
```

#### Yang Diamati

| Observasi | Penjelasan |
|-----------|------------|
| Zone A tidak gagal | Order tetap diproses meski stok lokal habis |
| Stok Zone B berkurang | Deduction terjadi di zone yang memiliki stok |
| Re-route transparan | User/pelanggan tidak tahu order dipindahkan |
| Distributed database lookup | Sistem mencari di semua zone sebelum menyerah |
| Jika semua zone habis | Baru masuk ke skenario retry (3b) |

---

### 3b. Retry dengan Exponential Backoff

#### Konsep
Jika stok **habis di semua zone**, sistem tidak langsung gagal. Ia **retry 3 kali** dengan jeda yang meningkat (exponential backoff: 30ms, 60ms, 120ms). Di antara retry, sistem mengecek ulang — siapa tahu stok sudah direplikasi dari zone lain.

> **Analogi nyata:** "Stok habis di semua toko? Tunggu sebentar, mungkin ada retur barang atau stok baru datang. Cek lagi... cek lagi... OK, benar-benar habis."

#### Langkah Demo

1. **Reset System**, lalu tab Performa -> cek tabel inventory -> catat produk dengan **total stok terendah** di semua zone
2. Generate **50 order** (banyak, agar probabilitas tinggi produk langka terpilih)
3. Mode **Sequential** (agar mudah diikuti)
4. Run -> cari di log entri `tidak tersedia di semua zone` lalu `Retry #`

#### Ekspektasi Log

```
14:36:05     Zone C | Order #23: Webcam x3
14:36:05       Zone C | Check stok: Webcam (1 tersedia, butuh 3) [18ms]
14:36:05       Zone C | Stok tidak cukup, mencari di zone lain...
14:36:05       Zone C | Webcam tidak tersedia di semua zone
14:36:05       Zone C | Retry #1/3 (delay 30ms), mencari ulang di semua zone...
14:36:08       Zone C | Retry #2/3 (delay 60ms), mencari ulang di semua zone...
14:36:14       Zone C | Retry #3/3 (delay 120ms), mencari ulang di semua zone...
14:36:14       Zone C | Retry gagal setelah 3x percobaan
14:36:14       Zone C | Order #23 GAGAL: stok habis di semua zone [total: 245ms]
```

#### Yang Diamati

| Observasi | Penjelasan |
|-----------|------------|
| 3 retry dengan delay meningkat | 30 -> 60 -> 120ms. Exponential, bukan linear. |
| Di antara retry, sistem re-check semua zone | Memberi kesempatan replikasi/stok baru |
| Setelah 3 retry -> order FAILED | Circuit breaker implisit: menyerah setelah threshold |
| Failed count naik di zone card | Terlihat di Dashboard: "Failed: 1" |
| Retry count naik | Terlihat "Retries: 3" di kartu zone |

---

### 3c. 1 Node Mati — Partial Failure

#### Konsep
Satu dari empat zone dinonaktifkan — simulasi server crash, maintenance, atau power failure. Order ke zone tersebut gagal, tapi **3 zone lain tetap operasi**.

> **Analogi nyata:** Satu server di data center mati karena power supply failure. 75% sistem masih berjalan. Tanpa distributed system, 100% mati.

#### Langkah Demo

1. Tab **Dashboard** -> klik toggle Zone B hingga **OFFLINE** (label merah)
2. Dashboard menunjukkan: **"3 of 4 zones active"** (warna merah)
3. Tab **Simulasi** -> generate **20 order**
4. Mode **Sequential** -> **Run**
5. Amati log: cari `Zone OFFLINE`

#### Ekspektasi Log

```
14:38:01   --- SEQUENTIAL MODE ---
14:38:01     Zone A | Order #1: Laptop x2
14:38:01       Zone A | Check stok: Laptop (95 tersedia, butuh 2) [14ms]
14:38:01       Zone A | Order #1 selesai [total: 88ms]

14:38:01     Zone B | Order #2: Mouse x3
14:38:01       Zone B | Zone OFFLINE, Order #2: Mouse x3 GAGAL

14:38:01     Zone C | Order #3: SSD 1TB x1
14:38:01       Zone C | Check stok: SSD 1TB (72 tersedia, butuh 1) [10ms]
14:38:01       Zone C | Order #3 selesai [total: 81ms]

... (Zone D order sukses, Zone B berikutnya gagal lagi) ...
```

#### Yang Diamati

| Observasi | Penjelasan |
|-----------|------------|
| Order ke Zone B langsung gagal | Tidak ada proses Check/Pick/Pack/Ship — langsung fail |
| Zone A, C, D tetap operasi normal | **Fault isolation**: kegagalan tidak menyebar |
| ~25% order gagal | 1 dari 4 zone mati -> hanya 75% kapasitas |
| Toggle visual di Dashboard | Kartu Zone B redup, label OFFLINE, border abu-abu |
| Sistem tidak crash | Ini kunci: **graceful degradation**, bukan catastrophic failure |

#### Kesimpulan Presentasi

> "Dengan 4 node, kehilangan 1 node hanya mengurangi 25% kapasitas. Bandingkan dengan single server: kehilangan 1 server = 100% kapasitas hilang."

---

### 3d. 2 Node Mati — Majority Failure

#### Konsep
Setengah infrastruktur mati — 2 dari 4 zone dinonaktifkan. Skenario ini menunjukkan **batas toleransi sistem** dan pentingnya jumlah node dalam distributed system.

> **Analogi nyata:** Dua rak server mati bersamaan karena cooling failure. Setengah kapasitas hilang, tapi sistem tidak collapse total.

#### Langkah Demo

1. Tab **Dashboard** -> matikan toggle **Zone B** dan **Zone D** -> "2 of 4 zones active" (warna merah)
2. Tab **Simulasi** -> generate **30 order**
3. Mode **Sequential** -> **Run**
4. Amati: setiap 2 order -> 1 gagal (pola round-robin: A=ok, B=fail, C=ok, D=fail, A=ok, ...)
5. Lihat tab **Dashboard** -> Failed count Zone B & Zone D naik, Zone A & Zone C tetap 0

#### Yang Diamati

| Observasi | Penjelasan |
|-----------|------------|
| ~50% order gagal | Pola round-robin -> setiap order ke-2 dan ke-4 gagal |
| Zone A & Zone C tetap beroperasi | Show must go on — 50% masih lebih baik dari 0% |
| Tidak ada re-route otomatis | Sistem TIDAK otomatis mengalihkan order dari zone mati ke zone hidup (saat ini) |
| Inventory zone mati tetap utuh | Stok di Zone B & D tidak berkurang karena tidak ada order yang diproses |

#### Diskusi Presentasi

> "Ini menunjukkan kelemahan round-robin murni: order ke zone mati langsung gagal, tidak di-re-route. Di production, kita perlu **health check + dynamic routing** agar order otomatis dialihkan ke zone yang masih hidup."

#### Bonus: Perbandingan 1 vs 2 Node

| Metrik | 1 Node Mati | 2 Node Mati |
|--------|------------|------------|
| Kapasitas tersisa | 75% | 50% |
| Order gagal (30 order) | ~7-8 | ~15 |
| Throughput relatif | 75% | 50% |
| Sistem masih operasi? | Ya | Ya, tapi kritis |

---

### 3e. 4 Node Mati — Complete System Outage

#### Konsep
Semua zone dinonaktifkan — **bencana total**. Skenario ini menunjukkan apa yang terjadi ketika seluruh infrastruktur distributed system mati.

> **Analogi nyata:** Seluruh data center mati karena gempa/bencana alam. Tidak ada yang bisa diproses.

#### Langkah Demo

1. Tab **Dashboard** -> matikan **semua 4 toggle** -> "0 of 4 zones active" (merah)
2. Tab **Simulasi** -> generate **10 order** -> **Run**
3. Amati: semua order langsung gagal

#### Ekspektasi Log

```
14:40:01   --- SEQUENTIAL MODE ---
14:40:01     Zone A | Zone OFFLINE, Order #1: Laptop x3 GAGAL
14:40:01     Zone B | Zone OFFLINE, Order #2: Keyboard x1 GAGAL
14:40:01     Zone C | Zone OFFLINE, Order #3: Mouse x2 GAGAL
14:40:01     Zone D | Zone OFFLINE, Order #4: Headset x1 GAGAL
14:40:01     Zone A | Zone OFFLINE, Order #5: SSD 1TB x1 GAGAL
... (semua gagal) ...
14:40:01   sequential: 2.1ms, 10 orders processed
```

#### Yang Diamati

| Observasi | Penjelasan |
|-----------|------------|
| Semua order gagal | Tidak ada zone yang bisa memproses |
| Waktu sangat cepat (2ms) | Karena tidak ada proses — langsung detect offline |
| Semua zone card redup | Dashboard menunjukkan 0 zones active |
| Failed count melonjak | Masing-masing zone punya failed count sesuai order yang di-assign |

#### Kesimpulan Presentasi

> "Distributed system meningkatkan ketahanan, tapi **tidak membuat sistem kebal**. Jika semua node mati — game over. Inilah kenapa kita butuh multi-region deployment, disaster recovery site, dan backup strategy."

---

### 3f. Node Mati di Tengah Pemrosesan

#### Konsep
Zone dinonaktifkan **saat sedang memproses order**. Apa yang terjadi pada order yang sedang berjalan? Apakah hilang?

> **Analogi nyata:** Server crash saat memproses transaksi pembayaran. Apakah uang pelanggan hilang? (Seharusnya tidak — transaksi yang sedang berjalan harus atomic.)

#### Langkah Demo

1. Tab **Simulasi** -> generate **50 order**, pilih mode **Async**
2. Klik **Run**
3. **Segera** (dalam 1-2 detik) buka tab **Dashboard** -> matikan toggle **Zone A**
4. Kembali ke tab **Simulasi** -> amati log

#### Yang Diamati

| Observasi | Penjelasan |
|-----------|------------|
| Order yang **SEDANG diproses** di Zone A tetap selesai | `processOrder` mengecek `active` hanya di awal. Order yang sudah mulai tetap lanjut. |
| Order **berikutnya** ke Zone A gagal | Order baru yang masuk setelah toggle dimatikan -> langsung fail |
| Graceful shutdown | Sistem tidak membunuh proses yang sedang berjalan |

> **Catatan:** Karena Async mode sangat cepat, kamu mungkin perlu timing yang pas. Alternatif: gunakan mode **Sequential** dengan 10 order agar lebih mudah di-timing.

#### Kesimpulan Presentasi

> "Ini disebut **graceful degradation**. Order yang sudah di tangan tetap diselesaikan. Tidak ada 'pesanan hilang di tengah jalan'. Di production, ini penting untuk menjaga integritas transaksi."

---

### 3g. Pemulihan Node — Recovery After Failure

#### Konsep
Zone yang sebelumnya mati **dinyalakan kembali**. Bagaimana sistem beradaptasi? Apakah zone langsung kembali ke rotasi normal?

> **Analogi nyata:** Server sudah diperbaiki dan di-reboot. Load balancer mendeteksi health check OK -> traffic otomatis kembali normal.

#### Langkah Demo

1. Matikan toggle **Zone C** -> biarkan OFFLINE
2. Generate **16 order** -> run **Sequential**
   - Amati: setiap order ke-3 (Zone C) gagal
3. Nyalakan kembali toggle **Zone C** -> label kembali ONLINE
4. Generate **16 order** lagi -> run **Sequential**
   - Amati: **Zone C kembali memproses order!** Tidak ada order gagal lagi.

#### Yang Diamati

| Observasi | Penjelasan |
|-----------|------------|
| Sebelum recovery: order ke Zone C gagal | Pola: A=OK, B=OK, C=FAIL, D=OK |
| Setelah recovery: semua OK | Zone C otomatis masuk kembali ke rotasi round-robin |
| Tidak perlu restart sistem | Self-healing — sistem beradaptasi tanpa intervensi |
| Counter Zone C lanjut dari nilai sebelumnya | processedCount dan failedCount tidak di-reset |

#### Kesimpulan Presentasi

> "Ini adalah **self-healing** — ciri utama sistem terdistribusi yang baik. Begitu node hidup lagi, load balancer otomatis mengirim traffic tanpa perlu restart atau konfigurasi ulang."

---

### 3h. Cascading Failure — Node Mati Satu Per Satu

#### Konsep
Satu node mati -> beban dialihkan ke node lain -> node lain overload -> mati -> efek domino. Ini adalah **skenario terburuk** dalam distributed system.

> **Analogi nyata:** Satu server crash saat flash sale -> traffic dialihkan ke 3 server lain -> 3 server tersebut overload -> crash juga -> semua mati.

#### Langkah Demo

1. Tab **Simulasi** -> generate **60 order** -> pilih mode **Sequential**
2. Klik **Run**
3. Setelah ~5 order selesai (perhatikan log), buka Dashboard -> matikan **Zone A**
4. Setelah ~5 order lagi -> matikan **Zone B**
5. Setelah ~5 order lagi -> matikan **Zone C**
6. Amati perubahan: order yang tadinya gagal hanya 25% (1 zone mati), jadi 50% (2 zone), lalu 75% (3 zone)

#### Yang Diamati

| Fase | Zone Aktif | Order Gagal | Throughput |
|------|-----------|------------|------------|
| Awal | A, B, C, D | 0% | 100% |
| Zone A mati | B, C, D | ~25% | 75% |
| Zone B mati | C, D | ~50% | 50% |
| Zone C mati | D | ~75% | 25% |

#### Diskusi Presentasi

> "Cascading failure adalah **nightmare scenario** untuk SRE/DevOps. Di production, kita mencegahnya dengan: (1) rate limiting, (2) circuit breaker, (3) auto-scaling, dan (4) health monitoring. Begitu satu node mati, kita harus cepat merespons sebelum efek domino terjadi."

---

## Skenario 4: High Traffic & Load Testing

### Konsep

Simulasi beban tinggi (50-100 order) dan perbandingan throughput ketiga mode menggunakan **Full Benchmark**. Setiap mode dijalankan dengan inventory yang sama (di-reset antar mode) untuk fair comparison.

> **Analogi nyata:** Black Friday. 10.000 order masuk dalam 1 menit. Bagaimana sistem merespons?

### Langkah Demo

1. Tab **Simulasi** -> input **100** -> **Generate**
2. Klik **Run Full Benchmark (3 Mode)** -> tombol hijau
3. Amati progress bar (33% -> 66% -> 100%)
4. Setelah selesai, buka tab **Performa**
5. Tunjukkan tabel perbandingan dan bar chart

### Ekspektasi Hasil (100 order)

| Mode | Execution Time | Speedup | Throughput |
|------|---------------|---------|------------|
| Sequential | ~10.000ms | 1.00x (baseline) | ~10 order/dtk |
| Async | ~4.000ms | ~2.50x | ~25 order/dtk |
| Worker Pool | ~2.000ms | ~5.00x | ~50 order/dtk |

### Narasi Presentasi

> "100 order. Sequential: **10 detik**. Async: **4 detik**. Worker Pool: **2 detik**. Ini bukan improvement 10% atau 20% — ini **500% lebih cepat**. Dan ini baru 4 node. Dengan 100 node, angkanya eksponensial."

---

## Skenario 5: Simulasi Bencana Dunia Nyata

Skenario gabungan yang menyimulasikan situasi production nyata — kombinasi fault tolerance + high traffic.

---

### 5a. Flash Sale — Beban Tinggi + Stok Terbatas

#### Konsep
Event flash sale: order membludak, stok cepat habis, beberapa server mati karena overload. **Kombinasi semua tantangan** distributed system.

> **Analogi nyata:** Harbolnas / 12.12 — server e-commerce dihantam jutaan request, stok terbatas, server bisa crash.

#### Langkah Demo

1. **Reset System**
2. Tab **Dashboard** -> matikan toggle **Zone B** dan **Zone D** (simulasi 2 server mati karena overload)
3. Tab **Simulasi** -> generate **100 order** -> mode **Worker Pool**
4. Klik **Run**
5. Amati 3 hal sekaligus:
   - Log: order ke Zone B/D -> `Zone OFFLINE, GAGAL`
   - Log: Zone A/C yang masih hidup -> stok cepat habis -> re-route -> retry
   - Dashboard: Failed count naik, processed count naik

#### Yang Diamati

| Fenomena | Penjelasan |
|----------|------------|
| Order gagal karena zone mati | 2 zone offline -> ~50% order dialokasikan ke zone mati |
| Order gagal karena stok habis | Zone A & C kewalahan -> stok habis -> retry -> gagal |
| Throughput rendah | Hanya 2 zone aktif -> throughput ~50% dari normal |
| **Real-world mess** | Di dunia nyata, inilah yang terjadi saat flash sale tanpa persiapan |

#### Diskusi Presentasi

> "Flash sale tanpa arsitektur distributed = disaster. Dengan 4 node pun, kalau 2 mati, 50% order gagal. Solusi production: auto-scaling (dari 4 node jadi 40 node otomatis), rate limiting, dan queue system (Kafka/RabbitMQ) untuk menampung burst traffic."

#### Metrik yang Bisa Ditunjukkan

| Metrik | 4 Zone Sehat | Flash Sale (2 Zone Mati) |
|--------|-------------|-------------------------|
| Throughput | ~50 order/dtk | ~25 order/dtk |
| Order gagal | <5% (stok habis) | ~55% (zone mati + stok habis) |
| Waktu total (100 order) | ~2 detik | ~4 detik |

---

### 5b. Data Center Outage — 2 Node Mati + Beban Berat

#### Konsep
Satu data center mati total, beban dialihkan ke data center yang tersisa. Inventory di data center yang mati **tidak bisa diakses** — sistem harus mengandalkan data center yang hidup.

> **Analogi nyata:** Data center Jakarta mati karena banjir. Semua traffic ke Singapore. Apakah Singapore sanggup?

#### Langkah Demo

1. **Reset System** -> catat stok awal di semua zone (tab Performa)
2. Tab **Dashboard** -> matikan **Zone C** dan **Zone D**
3. Tab **Simulasi** -> generate **50 order** -> mode **Worker Pool**
4. Run -> amati log

#### Yang Diamati

| Observasi | Penjelasan |
|-----------|------------|
| Order ke Zone C/D gagal | ~50% order langsung fail (zone mati) |
| Zone A/B stok cepat habis | Karena semua beban dialihkan ke 2 zone yang tersisa |
| Re-route + retry muncul | Zone A/B kehabisan stok -> cari di zone lain -> tapi zone C/D mati -> retry -> gagal |
| Inventory zone mati tetap utuh | Stok di Zone C/D tidak bisa diakses (padahal masih ada!) |

#### Diskusi Presentasi

> "Inilah kenapa kita perlu **replikasi data** antar data center. Jika inventory direplikasi, zone yang mati tidak menjadi masalah karena datanya sudah ada di zone lain. Tanpa replikasi, inventory di zone mati jadi 'frozen asset' — ada, tapi tidak bisa diakses."

---

### 5c. Network Partition — Node Hidup Tapi Tak Sinkron

#### Konsep
Node tetap hidup, tapi **terisolasi dari jaringan** — tidak bisa komunikasi dengan node lain. Data menjadi tidak sinkron (stale). Ketika koneksi pulih, sistem harus melakukan **recovery dan sinkronisasi**.

> **Analogi nyata:** Kabel fiber optik putus antara Jakarta dan Surabaya. Kedua data center tetap operasi, tapi tidak bisa sinkronisasi data. Masing-masing punya versi inventory sendiri.

#### Langkah Demo

1. **Reset System** -> buka tab Performa (lihat inventory semua zone kira-kira sama karena sudah direplikasi)
2. Tab **Dashboard** -> matikan toggle **Zone D**
3. Tab **Simulasi** -> generate **30 order** -> mode **Worker Pool** -> **Run**
   - Zone A, B, C memproses order -> stok mereka berkurang
   - Zone D MATI -> stoknya TETAP, tidak berkurang
4. Nyalakan kembali toggle **Zone D**
5. Tab **Performa** -> klik **Sync Replication** (manual sync)
6. Amati tabel inventory: **stok Zone D sekarang berubah** mengikuti stok zone lain (atau sebaliknya, tergantung version number)

#### Yang Diamati

| Observasi | Penjelasan |
|-----------|------------|
| Zone D stok tidak berubah saat mati | Tidak ada order yang diproses, tidak ada replikasi yang diterima |
| Zone A/B/C stok berkurang | Mereka memproses order normal |
| Setelah Zone D hidup + sync: stok disinkronkan | Last-Write-Wins: version number tertinggi yang menang |
| Data inconsistency sementara | Selama Zone D mati, data di Zone D adalah versi lama (stale) |

#### Diskusi Presentasi

> "Network partition adalah masalah klasik distributed system — disebut **CAP Theorem**. Kita harus memilih: Consistency atau Availability? Sistem ini memilih **Availability + Eventual Consistency** (AP). Data akan konsisten nanti, bukan sekarang. Untuk warehouse, ini trade-off yang bisa diterima. Untuk banking, tidak."

---

## Tabel Perbandingan Mode Pemrosesan

| Aspek | Sequential | Async (Promise.all) | Worker Pool |
|-------|-----------|---------------------|-------------|
| **Cara Kerja** | Loop `for...await`, 1 per 1 | `Promise.all`, semua paralel | 4 batch per zone, 4x paralel |
| **Konkurensi** | 0 (single-thread) | Maksimum (semua sekaligus) | 4 worker paralel |
| **Race Condition** | Aman | Rentan (1 zone kena banyak order) | Aman (per zone terisolasi) |
| **Kecepatan Relatif** | 1.00x (baseline) | ~2.50x | ~5.00x |
| **Overhead** | Tidak ada | Tinggi untuk 100+ order | Koordinasi batch |
| **Fault Isolation** | N/A (single server) | Gagal 1 order = lanjut | Gagal 1 batch = lanjut |
| **Cocok Untuk** | Debugging, tracing | I/O-bound ringan | Production, beban tinggi |
| **File Kode** | `processing-service.js:13-22` | `processing-service.js:25-32` | `processing-service.js:35-58` |

---

## Rangkuman Presentasi

| No | Skenario | Poin Kunci | Durasi Demo |
|----|---------|-----------|-------------|
| 1 | **Single Server** | Baseline: 15 order ~1.5 detik. Waktu linear. | 1 menit |
| 2 | **Paralelisasi** | Worker Pool 5x lebih cepat. 4 node = 4x throughput. | 3 menit |
| 3a | **Re-route** | Stok habis -> cari di zone lain. Transparan. | 1 menit |
| 3b | **Retry Backoff** | Gagal -> retry 3x (30/60/120ms). Circuit breaker. | 1 menit |
| 3c | **1 Node Mati** | 25% kapasitas hilang. Sistem tetap jalan. | 1 menit |
| 3d | **2 Node Mati** | 50% kapasitas hilang. Masih operasi, tapi kritis. | 1 menit |
| 3e | **Semua Node Mati** | Total failure. Kenapa butuh disaster recovery. | 30 detik |
| 3f | **Node Mati Mid-Process** | Transaksi berjalan tetap selesai. Graceful degradation. | 1 menit |
| 3g | **Recovery** | Node hidup -> otomatis kembali ke rotasi. Self-healing. | 1 menit |
| 3h | **Cascading Failure** | Efek domino. Kenapa monitoring penting. | 2 menit |
| 4 | **High Traffic** | 100 order: Sequential 10s, Worker Pool 2s. | 3 menit |
| 5a | **Flash Sale** | Beban tinggi + node mati + stok habis. Chaos production. | 2 menit |
| 5b | **Data Center Outage** | 2 node mati + inventory terisolasi. Butuh replikasi. | 2 menit |
| 5c | **Network Partition** | Node hidup tapi tak sinkron. CAP Theorem in action. | 2 menit |

---

## Urutan Demo yang Direkomendasikan

Untuk presentasi 20-30 menit, gunakan urutan ini:

### Pembuka (3 menit)
1. **Skenario 1** — Sequential baseline. "Ini single server."

### Inti: Paralelisasi (3 menit)
2. **Skenario 2** — Benchmark 3 mode. "Dari 1 server ke 4 worker."

### Inti: Fault Tolerance (8 menit)
3. **3a + 3b** — Re-route + retry. "Stok habis? Tenang."
4. **3c** — 1 node mati. "Satu server crash. 75% masih jalan."
5. **3d** — 2 node mati. "Setengah mati. Masih operasi."
6. **3g** — Recovery. "Server diperbaiki. Otomatis balik."

### Puncak: Real-World (5 menit)
7. **5a** — Flash sale. "Ini yang terjadi di Harbolnas."
8. **5b** — Data center outage. "Jakarta banjir. Traffic ke Singapore."

### Penutup (2 menit)
9. **Tabel Perbandingan** + **Rangkuman** — "Jadi, kenapa distributed system?"

---

> **Catatan:** Semua delay dalam simulasi ini adalah **simulated latency** (`sleep()`), bukan pengukuran performa CPU nyata. Tujuannya adalah mendemonstrasikan **konsep arsitektur terdistribusi**, bukan benchmarking hardware.
