# 📦 Warehouse Orchestrator — Sistem Logistik & Pergudangan

Sistem simulasi pergudangan terdistribusi untuk mendemonstrasikan konsep **Komputasi Paralel & Terdistribusi**. Aplikasi ini memodelkan 4 node warehouse yang berkomunikasi melalui **Event Bus** (pola Pub/Sub), menyimpan inventory secara terdistribusi (database sharding), dan memproses order dengan 3 strategi pemrosesan berbeda untuk membandingkan performa.

---

## Daftar Isi

1. [Cara Menjalankan Aplikasi](#cara-menjalankan-aplikasi)
2. [Struktur Proyek](#struktur-proyek)
3. [Diagram Arsitektur Sistem](#diagram-arsitektur-sistem)
4. [Panduan Membaca Warehouse Zones](#1-warehouse-zones-distributed-nodes)
5. [Panduan Membaca Distributed System Log](#2-distributed-system-log)
6. [Panduan Menggunakan Control Panel](#3-control-panel)
7. [Panduan Membaca Performance Analysis](#4-performance-analysis)
8. [Panduan Membaca Distributed Database](#5-distributed-database-per-zone-inventory)
9. [Analisis Tantangan (Modal)](#6-analisis-tantangan-sistem-terdistribusi)
10. [Konsep Teknis](#konsep-teknis)

---

## Cara Menjalankan Aplikasi

### Prasyarat

- Tidak ada dependency eksternal. Cukup **browser modern** (Chrome, Firefox, Edge, Safari).

### Menjalankan

Buka langsung file `index.html` di browser:

- **Klik 2×** file `index.html` di file explorer, atau
- **Drag & drop** `index.html` ke jendela browser, atau
- Dari terminal: `open index.html` (macOS) / `start index.html` (Windows)

Tidak perlu server lokal karena aplikasi ini murni HTML + CSS + JS vanilla tanpa module ES.

---

## Struktur Proyek

```
komputasi/
├── index.html               # Entry point (HTML + layout)
├── css/
│   ├── base.css             # Variabel CSS, reset, grid, tipografi (dark theme)
│   ├── components.css       # Card, button, zone, log, table, chart, progress bar
│   └── modal.css            # Overlay modal untuk analisis tantangan
├── js/
│   ├── app.js               # Boot sequence, clock, modal handler, shortcut keyboard
│   ├── event-bus.js         # Message broker — Pub/Sub communication bus (simulasi Kafka/RabbitMQ)
│   ├── inventory-service.js # Distributed database — sharding inventory per zone
│   ├── zone-service.js      # Worker node per zone — fault tolerance, retry, re-route
│   ├── order-service.js     # Order generator + round-robin load balancer
│   ├── processing-service.js# Processing engine — Sequential / Async / Worker Pool
│   ├── replication-service.js# Replication sync — eventual consistency antar zone
│   └── dashboard.js         # UI monitoring — real-time log, metrics, chart rendering
```

---

## Diagram Arsitektur Sistem

### Arsitektur Level Tinggi (High-Level Architecture)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT / USER                                    │
│  ┌─────────────────────────────────────────────────────────────────────────┐ │
│  │                        Browser (index.html)                              │ │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────────┐    │ │
│  │  │ Control  │  │  Order   │  │  Perf    │  │ Distributed Database │    │ │
│  │  │  Panel   │  │  Queue   │  │ Analysis │  │    (Inventory UI)    │    │ │
│  │  └────┬─────┘  └────┬─────┘  └────┬─────┘  └──────────┬───────────┘    │ │
│  └───────┼──────────────┼──────────────┼───────────────────┼───────────────┘ │
│          │              │              │                   │                  │
└──────────┼──────────────┼──────────────┼───────────────────┼──────────────────┘
           │              │              │                   │
           │   User Actions (Click / Keyboard)               │
           │              │              │                   │
           ▼              ▼              ▼                   ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                           SERVICE LAYER (JS Modules)                          │
│                                                                               │
│  ┌──────────────┐   ┌───────────────┐   ┌───────────────────┐                │
│  │ app.js       │   │ order-service │   │ processing-service│                │
│  │ ─ Boot       │   │   .js         │   │   .js             │                │
│  │ ─ Modal      │   │ ─ Generator   │   │ ─ Sequential      │                │
│  │ ─ Clock      │──▶│ ─ Round-Robin │──▶│ ─ Async           │                │
│  │ ─ Shortcuts  │   │ ─ Clear Queue │   │ ─ Worker Pool     │                │
│  └──────┬───────┘   └───────┬───────┘   │ ─ Benchmark       │                │
│         │                   │           └────────┬──────────┘                │
│         │                   │                    │                            │
│         ▼                   ▼                    ▼                            │
│  ┌─────────────────────────────────────────────────────────────────┐         │
│  │                    EVENT BUS (Message Broker)                     │         │
│  │                   event-bus.js — Pub/Sub Pattern                  │         │
│  │                                                                   │         │
│  │  Events:  'order:completed'   'order:failed'   'order:assign:*'  │         │
│  │           'replication:sync'                                       │         │
│  │                                                                   │         │
│  │  Network Latency Simulation: 5ms per message                      │         │
│  └───────┬─────────────┬─────────────┬─────────────┬─────────────────┘         │
│          │             │             │             │                            │
│          ▼             ▼             ▼             ▼                            │
│  ┌───────────┐ ┌───────────┐ ┌───────────┐ ┌───────────┐                      │
│  │ Zone A    │ │ Zone B    │ │ Zone C    │ │ Zone D    │                      │
│  │ Worker    │ │ Worker    │ │ Worker    │ │ Worker    │                      │
│  │ ─ process │ │ ─ process │ │ ─ process │ │ ─ process │                      │
│  │ ─ retry   │ │ ─ retry   │ │ ─ retry   │ │ ─ retry   │                      │
│  │ ─ re-route│ │ ─ re-route│ │ ─ re-route│ │ ─ re-route│                      │
│  └─────┬─────┘ └─────┬─────┘ └─────┬─────┘ └─────┬─────┘                      │
│        │             │             │             │                              │
└────────┼─────────────┼─────────────┼─────────────┼──────────────────────────────┘
         │             │             │             │
         │   Read/Write Inventory (Local Shard)     │
         │             │             │             │
         ▼             ▼             ▼             ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                    DISTRIBUTED DATABASE (Sharded Inventory)                    │
│                                                                               │
│  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐ ┌──────────────┐│
│  │   Zone A DB     │ │   Zone B DB     │ │   Zone C DB     │ │  Zone D DB   ││
│  │                 │ │                 │ │                 │ │              ││
│  │ Laptop:   85 v5 │ │ Laptop:   72 v3 │ │ Laptop:  103 v7 │ │ Laptop: 67 v2││
│  │ Monitor:  95 v4 │ │ Monitor:  41 v2 │ │ Monitor:  88 v6 │ │ Monitor:110 v1││
│  │ Keyboard: 55 v2 │ │ Keyboard: 63 v5 │ │ Keyboard: 44 v4 │ │ Keyboard:79 v3││
│  │ Mouse:    78 v6 │ │ Mouse:   101 v1 │ │ Mouse:    56 v3 │ │ Mouse:  89 v4││
│  │ Headset:  42 v3 │ │ Headset:  67 v2 │ │ Headset:  99 v5 │ │ Headset:53 v6││
│  │ ...             │ │ ...             │ │ ...             │ │ ...          ││
│  │                 │ │                 │ │                 │ │              ││
│  │ Version-based   │ │ Version-based   │ │ Version-based   │ │ Version-based││
│  │ Optimistic Lock │ │ Optimistic Lock │ │ Optimistic Lock │ │OptimisticLock││
│  └────────┬────────┘ └────────┬────────┘ └────────┬────────┘ └──────┬───────┘│
│           │                  │                  │                  │         │
│           └──────────────────┼──────────────────┼──────────────────┘         │
│                              │                  │                             │
│          ┌───────────────────┴──────────────────┴───────────────────┐        │
│          │            REPLICATION SERVICE                            │        │
│          │         replication-service.js                            │        │
│          │                                                           │        │
│          │  ─ Auto-sync setiap 15 detik                              │        │
│          │  ─ Protokol: Last-Write-Wins (LWW)                        │        │
│          │  ─ Broadcast inventory + version number ke semua zone      │        │
│          │  ─ Conflict resolution: versi tertinggi menang             │        │
│          └───────────────────────────────────────────────────────────┘        │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Arsitektur Komunikasi (Communication Flow)

```
              PUBLISH                           SUBSCRIBE
    ┌──────────────────────┐          ┌──────────────────────┐
    │  processing-service  │          │    zone-service       │
    │                      │          │                       │
    │  zones[z].process()  │──emit──▶ │  bus.on('order:       │
    │                      │          │    assign:ZoneA')     │
    └──────────────────────┘          └───────────┬───────────┘
                                                  │
                                                  │ processOrder()
                                                  │   ├── Check Inventory (local)
                                                  │   ├── Not enough? → Re-route ke zone lain
                                                  │   ├── Still not? → Retry (backoff 30/60/120ms)
                                                  │   ├── Pick → Pack → Ship
                                                  │   └── Result
                                                  │
               ┌──────────────────────────────────┘
               │
               ▼ emit('order:completed') / emit('order:failed')
    ┌──────────────────────┐
    │      dashboard       │
    │   ─ addLog()         │
    │   ─ updateUI()       │
    │   ─ updatePerfTable()│
    └──────────────────────┘


              REPLICATION FLOW (tiap 15 detik)

    Zone A ──broadcast──▶ Event Bus ──deliver──▶ Zone B
    (inventory+v)                                (compare version, merge if higher)

    Zone B ──broadcast──▶ Event Bus ──deliver──▶ Zone A, C, D
    Zone C ──broadcast──▶ Event Bus ──deliver──▶ Zone A, B, D
    Zone D ──broadcast──▶ Event Bus ──deliver──▶ Zone A, B, C

    Hasil: Semua zone eventually consistent (LWW conflict resolution)
```

### Load Balancing (Round-Robin Distribution)

```
    Order Queue ──────────────────────────────────────────────────────▶
    ┌────┬────┬────┬────┬────┬────┬────┬────┬────┬────┐
    │ #1 │ #2 │ #3 │ #4 │ #5 │ #6 │ #7 │ #8 │ #9 │#10 │ ...
    └──┬─┴──┬─┴──┬─┴──┬─┴──┬─┴──┬─┴──┬─┴──┬─┴──┬─┴──┬─┘
       │    │    │    │    │    │    │    │    │    │
       ▼    ▼    ▼    ▼    ▼    ▼    ▼    ▼    ▼    ▼
    Zone A Zone B Zone C Zone D Zone A Zone B Zone C Zone D Zone A Zone B
      #1     #2     #3     #4     #5     #6     #7     #8     #9    #10

    id % 4 == 0 → Zone A
    id % 4 == 1 → Zone B
    id % 4 == 2 → Zone C
    id % 4 == 3 → Zone D
```

---

## 1. Warehouse Zones (Distributed Nodes)

Terletak di bagian atas kiri halaman (`🏭 Warehouse Zones`).

### Komponen Card per Zone

Setiap zone (A, B, C, D) ditampilkan sebagai **card** dengan informasi berikut:

| Elemen | Deskripsi |
|--------|-----------|
| **Nama Zone** (Zone A / B / C / D) | Identitas node. Disertai **indikator status** (● hijau = aktif, ● abu-abu = idle) |
| **Total Inventory** | Jumlah seluruh item yang tersimpan di zone tersebut (semua produk dijumlahkan) |
| **Processed** | Total order yang berhasil diproses oleh zone ini sejak aplikasi berjalan |
| **Failed** | Total order yang gagal diproses (misal: stok tidak cukup di semua zone) |
| **Retries** | Jumlah percobaan ulang (retry) yang dilakukan zone ini |
| **Progress Bar** | Visualisasi kapasitas inventory zone relatif terhadap kapasitas maksimum (120 item × 10 produk) |

### Kode Warna Antar Zone

| Zone | Warna Border | Warna Progress Bar |
|------|-------------|-------------------|
| Zone A | Biru (`--accent`) | Biru |
| Zone B | Hijau (`--accent2`) | Hijau |
| Zone C | Oranye (`--orange`) | Oranye |
| Zone D | Ungu (`--purple`) | Ungu |

### Cara Membaca

- Card yang **progress bar-nya penuh/tinggi** → zone memiliki inventory paling banyak, ideal untuk menerima beban order besar.
- Card dengan **Failed tinggi** → zone tersebut mungkin kelebihan beban atau produk yang diminta tidak tersedia di manapun.
- Card dengan **Retries tinggi** → zone sering mengalami kekurangan stok sehingga harus menunggu dan mencoba ulang (backoff).
- **Indikator status** hijau = zone siap menerima order; abu-abu = zone idle/sedang tidak aktif.

### Informasi Ringkasan

Di bawah card zone terdapat ringkasan:
- **Replikasi (sync)**: Jumlah sinkronisasi replikasi yang telah dilakukan antar zone.
- **Order Diproses**: Total kumulatif seluruh order yang berhasil diproses oleh semua zone.

---

## 2. Distributed System Log

Terletak di bagian atas kanan halaman (`📋 Distributed System Log`).

### Fungsi

Log ini adalah **log real-time** berbasis Event Bus yang mencatat seluruh aktivitas sistem secara kronologis. Setiap event yang terjadi di-publish ke Event Bus dan ditampilkan di sini.

### Format Log

Setiap entri log terdiri dari:

```
[HH:MM:SS]  [Jenis]  Pesan
```

| Elemen | Deskripsi |
|--------|-----------|
| **Timestamp** (`log-time`) | Waktu kejadian dalam format 24 jam (contoh: `14:32:05`) |
| **Jenis Log** (`log-success`, `log-error`, `log-info`) | Warna teks menunjukkan jenis log (hijau = sukses, merah = error, biru = info) |
| **Pesan** | Deskripsi event yang terjadi |

### Jenis-Jenis Log yang Muncul

| Warna | Jenis | Contoh Pesan |
|-------|-------|-------------|
| 🔵 **Biru** | Informasi | `System ready. Event Bus connected. 4 Zone Workers online.` |
| 🔵 **Biru** | Informasi | `Generated 10 orders. Queue: 10` |
| 🔵 **Biru** | Informasi | `Mode switched to: async` |
| 🔵 **Biru** | Informasi | `━━━ SEQUENTIAL MODE ━━━` |
| 🔵 **Biru** | Informasi | `[Zone A] Received order #1: Laptop x3` |
| 🔵 **Biru** | Informasi | `[Zone A] Re-routed to Zone C for Keyboard x2` |
| 🔵 **Biru** | Informasi | `[Zone A] Retry #1 for order #5 (delay 30ms)` |
| 🟢 **Hijau** | Sukses | `✓ #2 Mouse x1 completed by Zone A` |
| 🟢 **Hijau** | Sukses | `Sequential: 245.3ms, 5 orders processed` |
| 🟢 **Hijau** | Sukses | `Async: 120.7ms, 5 orders — Speedup: 2.03x` |
| 🟢 **Hijau** | Sukses | `Replication complete — All zones synced (#3)` |
| 🔴 **Merah** | Error | `✗ #3 Keyboard x2 FAILED (Zone C): Insufficient stock in all zones` |
| 🔴 **Merah** | Error | `No orders to process. Generate orders first.` |

### Cara Membaca

- Log **paling baru** muncul di **paling atas** (prepend).
- Maksimal 100 entri ditampilkan; entri terlama akan dihapus otomatis.
- Gunakan log untuk **melacak alur pemrosesan order** dari awal hingga selesai.
- Warna **biru** = aktivitas normal; **hijau** = sukses; **merah** = perlu perhatian.
- Saat benchmark dijalankan, log akan menampilkan 3 blok terpisah (Sequential → Async → Worker Pool) sehingga mudah dibandingkan.

---

## 3. Control Panel

Terletak di bagian tengah halaman (`⚙️ Control Panel`). Ini adalah pusat kendali utama untuk menjalankan simulasi.

### Komponen Control Panel

| Komponen | Fungsi |
|----------|--------|
| **+5 Orders** | Generate 5 order acak ke queue |
| **+10 Orders** | Generate 10 order acak ke queue |
| **+30 Orders** | Generate 30 order acak ke queue |
| **+50 Orders** | Generate 50 order acak ke queue |
| **Clear Queue** | Menghapus semua order yang ada di antrian |
| **Mode Selector** | Pilih strategi pemrosesan (lihat di bawah) |
| **▶ Run (Selected Mode)** | Jalankan pemrosesan order dengan mode yang dipilih |
| **⚡ Benchmark All & Compare** | Jalankan ketiga mode sekaligus dan bandingkan hasilnya |
| **Progress Bar** | Indikator progres pemrosesan order (0% → 100%) |
| **Pending Orders** | Jumlah order yang menunggu di antrian |
| **Assigned Zone** | Menunjukkan strategi load balancing (selalu `round-robin`) |

### Tiga Mode Pemrosesan

| Mode | Deskripsi | Ilustrasi |
|------|-----------|-----------|
| **Sequential** | Order diproses **satu per satu** secara berurutan. Zone A memproses order #1, lalu zone B #2, dst. Paling lambat, tetapi paling mudah dipahami. | `order1 → order2 → order3 → order4 → ...` |
| **Async (Promise.all)** | Semua order diproses **secara bersamaan** menggunakan `Promise.all()`. Setiap order langsung dijalankan paralel tanpa menunggu yang lain selesai. | `order1 ‖ order2 ‖ order3 ‖ order4 ‖ ...` |
| **Worker Pool (4 Zone)** | Order dibagi menjadi **4 batch** (satu per zone), lalu **masing-masing zone memproses batch-nya sendiri**. Batch diproses secara paralel antar zone, sedangkan dalam satu batch diproses sequential. | `[Zone A: o1,o5,o9...] ‖ [Zone B: o2,o6...] ‖ [Zone C: o3,o7...] ‖ [Zone D: o4,o8...]` |

### Cara Menggunakan

1. **Generate order** — klik salah satu tombol (+5/+10/+30/+50) untuk membuat order. Order akan otomatis terdistribusi ke zone secara **round-robin**:
   - Order #1 → Zone A
   - Order #2 → Zone B
   - Order #3 → Zone C
   - Order #4 → Zone D
   - Order #5 → Zone A
   - ...dan seterusnya.

2. **Pilih mode** — klik salah satu mode (Sequential / Async / Worker Pool). Mode yang aktif ditandai dengan tombol berwarna lebih terang.

3. **Jalankan** — klik **▶ Run (Selected Mode)** untuk memproses order dengan mode yang dipilih, atau **⚡ Benchmark All & Compare** untuk menjalankan ketiga mode sekaligus dan membandingkan hasilnya.

4. **Pantau progress** — progress bar akan terisi selama pemrosesan. Log akan menampilkan setiap order yang selesai atau gagal.

### Catatan Penting

- **Clear Queue** tidak akan berfungsi jika sedang dalam proses (`isProcessing = true`).
- **Generate order** juga tidak bisa dilakukan saat sedang memproses.
- Tombol `Enter` pada keyboard dapat digunakan sebagai shortcut untuk menjalankan **▶ Run**.
- Benchmark akan **me-reset inventory** sebelum setiap mode dijalankan, sehingga setiap mode mendapat kondisi awal yang sama (fair comparison).
- Setiap order mensimulasikan 4 langkah warehouse: **Check Inventory → Pick → Pack → Ship**, masing-masing dengan delay acak (5-40ms) untuk mensimulasikan latensi nyata.

---

## 4. Performance Analysis

Terletak di bagian bawah kiri halaman (`📊 Performance Analysis`).

### Tabel Metrik

Tabel menampilkan 4 metrik utama untuk setiap mode pemrosesan:

| Metrik | Deskripsi | Satuan |
|--------|-----------|--------|
| **Execution Time** | Total waktu yang dibutuhkan untuk memproses semua order | Milidetik (ms) |
| **Speedup (vs Sequential)** | Perbandingan kecepatan relatif terhadap mode Sequential. Sequential selalu 1.00x sebagai baseline. | Kali (×) |
| **Throughput** | Jumlah order yang dapat diproses per detik | Orders/detik |
| **Orders Processed** | Jumlah order yang berhasil diproses dalam mode tersebut | Order |

### Bar Chart (Execution Time Comparison)

Diagram batang horizontal yang memvisualisasikan waktu eksekusi ketiga mode:
- **Batang merah** = Sequential
- **Batang biru** = Async
- **Batang hijau** = Worker Pool

Semakin pendek batang, semakin cepat mode tersebut. Tinggi batang dinormalisasi terhadap nilai tertinggi, sehingga batang dengan waktu terlama akan memiliki tinggi 110px, dan yang lain lebih pendek secara proporsional.

### Cara Membaca

1. **Jalankan Benchmark** terlebih dahulu — klik **⚡ Benchmark All & Compare** di Control Panel.
2. Setelah selesai, tabel dan chart akan terisi.
3. Bandingkan:

   | Mode | Ekspektasi Hasil |
   |------|-----------------|
   | **Sequential** | Paling lambat (Execution Time tertinggi), Speedup selalu 1.00× (baseline) |
   | **Async** | Lebih cepat dari Sequential (Speedup > 1.00×), karena semua order berjalan paralel |
   | **Worker Pool** | Umumnya paling cepat (Speedup tertinggi), karena beban terbagi merata ke 4 zone |

4. **Speedup** dihitung dengan rumus: `Speedup = Waktu_Sequential / Waktu_Mode_Lain`
   - Speedup > 1.00 → lebih cepat dari sequential
   - Speedup ≈ 1.00 → performa setara sequential
   - Speedup < 1.00 → lebih lambat dari sequential (jarang terjadi)

5. **Throughput** dihitung dengan: `Throughput = Jumlah_Order / (Waktu_Eksekusi / 1000)`
   - Semakin tinggi throughput, semakin banyak order yang bisa diproses per detik.

### Kapan Hasil Tidak Sesuai Ekspektasi?

- **Async bisa lebih lambat dari sequential** jika jumlah order sedikit (< 5), karena overhead `Promise.all` dan event loop scheduling.
- **Worker Pool kadang setara dengan Async** untuk jumlah order kecil, karena bottleneck ada di kecepatan worker tunggal per zone.
- Untuk hasil paling akurat, gunakan **30-50 order** agar perbedaan antar mode terlihat signifikan.

---

## 5. Distributed Database (Per-Zone Inventory)

Terletak di bagian bawah kanan halaman (`🗄️ Distributed Database (Per-Zone Inventory)`).

### Struktur Tabel

Tabel menampilkan inventory setiap produk di setiap zone:

| Produk | Zone A | Zone B | Zone C | Zone D |
|--------|--------|--------|--------|--------|
| Laptop | 85 | 72 | 103 | 67 |
| Monitor | 95 | 41 | 88 | 110 |
| Keyboard | 55 | 63 | 44 | 79 |
| ... | ... | ... | ... | ... |

### Daftar Produk (10 item)

Laptop, Monitor, Keyboard, Mouse, Headset, Charger, SSD 1TB, RAM 16GB, Webcam, Cable USB-C

### Cara Membaca

- Setiap **sel** menunjukkan jumlah stok produk tersebut di zone yang bersangkutan.
- **Angka berwarna merah + bold** → stok rendah (< 30 item), menandakan produk tersebut hampir habis di zone itu.
- Setiap zone memiliki **data inventory sendiri-sendiri** (database sharding). Zone A tidak otomatis tahu stok Zone B — harus melalui mekanisme replikasi.
- Saat order diproses dan stok di zone asal tidak cukup, sistem akan:
  1. Mencari stok di **zone lain** (distributed lookup) → jika ditemukan, order **di-re-route**.
  2. Jika tidak ditemukan di zone manapun → **retry with exponential backoff** (hingga 3 kali).
  3. Jika masih gagal → order dinyatakan **FAILED**.

### Tombol Sync Replication

- **↻ Sync Replication** — melakukan sinkronisasi manual inventory antar zone menggunakan protokol **Last-Write-Wins (LWW)**.
- Replikasi juga berjalan **otomatis setiap 15 detik** selama tidak ada pemrosesan yang berlangsung.
- Saat replikasi terjadi:
  1. Setiap zone mem-broadcast inventory dan version number-nya ke Event Bus.
  2. Zone penerima membandingkan **version number** — hanya data dengan versi lebih tinggi yang diadopsi.
  3. Hasilnya: semua zone memiliki salinan inventory yang **eventually consistent**.

### Eventual Consistency

```
Zone A (v=15) ──replicate──▶ Zone B (v=12) → Zone B mengadopsi data Zone A (versi lebih tinggi)
Zone B (v=14) ──replicate──▶ Zone A (v=15) → Zone A tidak berubah (versinya sudah lebih tinggi)
```

Setelah replikasi, semua zone memiliki data yang sama (kecuali jika ada konflik, maka versi tertinggi yang menang).

---

## 6. Analisis Tantangan Sistem Terdistribusi

Klik tombol **🔍 Analisis Tantangan** di pojok kanan atas untuk membuka modal yang membahas 3 tantangan utama:

| # | Tantangan | Solusi yang Dibahas |
|---|-----------|-------------------|
| 1 | **Data Consistency** — Race condition & inventory oversold saat 2+ order memproses produk yang sama | Optimistic Locking (version number), Distributed Mutex (Redis Redlock / ZooKeeper), Eventual Consistency |
| 2 | **Load Balancing** — Distribusi beban tidak merata antar zone | Round-Robin, Least-Loaded, Weighted Distribution, Auto-scaling |
| 3 | **Fault Tolerance** — Kegagalan zone & network partition | Retry + Exponential Backoff, Re-route, Replikasi Data, Circuit Breaker |

Klik pada header setiap item untuk expand/collapse. Tutup modal dengan tombol ✕, klik di luar modal, atau tekan `Escape`.

---

## Konsep Teknis

### Event Bus (Message Broker)

Mensimulasikan **Kafka/RabbitMQ** dengan pola **Pub/Sub**:

```
Publisher ──emit('order:completed', data)──▶ Event Bus ──notify──▶ Subscriber 1
                                           │                     ▶ Subscriber 2
                                           └─ latency 5ms ──────▶ Subscriber 3
```

Setiap service berkomunikasi secara **asynchronous** melalui Event Bus, tidak secara langsung. Ini mencerminkan arsitektur **microservices** di mana service tidak saling ketergantungan secara tight-coupling.

### Load Balancing (Round-Robin)

Order didistribusikan secara merata ke 4 zone:

```
Order #1 → Zone A
Order #2 → Zone B
Order #3 → Zone C
Order #4 → Zone D
Order #5 → Zone A  (kembali ke awal)
```

### Retry with Exponential Backoff

Saat order gagal karena stok habis:

```
Attempt 1 (gagal) → tunggu 30ms
Attempt 2 (gagal) → tunggu 60ms
Attempt 3 (gagal) → tunggu 120ms
→ Order FAILED
```

### Optimistic Locking (Version-Based)

Setiap item inventory memiliki `version number`:

```
Item: Laptop di Zone A (stok=50, version=5)

Proses 1: baca (stok=50, v=5) → kurangi 3 → tulis (stok=47, v=6) ✓
Proses 2: baca (stok=50, v=5) → kurangi 2 → tulis (stok=48, v=6) ✗ (versi sudah berubah!)
Proses 2: harus baca ulang (stok=47, v=6) → kurangi 2 → tulis (stok=45, v=7) ✓
```

### Replication (Eventual Consistency + LWW)

Inventory disinkronkan antar zone secara periodik menggunakan **Last-Write-Wins** conflict resolution. Data dengan timestamp/version lebih tinggi akan menimpa data lama.

---

## Shortcut Keyboard

| Tombol | Fungsi |
|--------|--------|
| **Enter** | Jalankan **▶ Run (Selected Mode)** (jika ada order di queue dan tidak sedang processing) |
| **Escape** | Tutup modal Analisis Tantangan |

---

## Tips Penggunaan

1. **Untuk melihat perbedaan performa yang jelas**: generate **30-50 order**, lalu klik **⚡ Benchmark All & Compare**.
2. **Untuk memahami alur pemrosesan**: generate **5 order**, pilih **Sequential**, lalu klik **▶ Run**. Perhatikan log satu per satu.
3. **Untuk eksperimen load balancing**: generate banyak order (50+) dengan mode **Worker Pool** dan perhatikan bagaimana beban terdistribusi ke 4 zone.
4. **Untuk memahami fault tolerance**: perhatikan log saat ada order yang gagal — akan terlihat retry attempt dan re-route ke zone lain.
5. **Replikasi otomatis** berjalan setiap 15 detik — perhatikan inventory table berubah seiring waktu.
