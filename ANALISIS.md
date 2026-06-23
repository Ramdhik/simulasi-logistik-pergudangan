# Analisis Sistem & Perancangan Arsitektur

## A. Analisis Sistem

### 1. Permasalahan Utama yang Dihadapi Sistem

Sistem logistik dan pergudangan modern menghadapi permasalahan sebagai berikut:

**a) Volume Transaksi Tinggi**
Sebuah gudang besar dapat menerima ratusan hingga ribuan order per menit. Setiap order harus melalui serangkaian proses: pengecekan stok (check inventory), pengambilan barang (pick), pengemasan (pack), dan pengiriman (ship). Memproses order secara satu per satu (sequential) akan menyebabkan antrian panjang dan waktu respons yang lambat.

**b) Data Inventory Tersebar di Beberapa Lokasi**
Dalam jaringan gudang yang memiliki beberapa cabang (zone), setiap cabang menyimpan inventory-nya sendiri. Tidak ada satu database pusat yang mengetahui seluruh stok secara real-time. Akibatnya, saat satu zone kehabisan stok, sistem harus mencari di zone lain — dan ini memerlukan komunikasi antar node.

**c) Race Condition & Inkonsistensi Data**
Ketika dua atau lebih order memproses produk yang sama secara bersamaan di zone yang berbeda, inventory bisa *oversold*. Contoh: Stok Laptop di Zone A = 5. Dua worker membaca stok = 5 secara bersamaan, lalu masing-masing mengurangi 3 → hasil akhir stok = 2 atau bahkan -1 (seharusnya -1, tapi yang benar adalah salah satu order harus gagal karena stok tidak cukup setelah pengurangan pertama).

**d) Ketahanan Terhadap Kegagalan (Fault Tolerance)**
Zone bisa gagal karena berbagai alasan: hardware error, network partition, atau crash. Order yang sedang diproses di zone tersebut tidak boleh hilang begitu saja. Sistem harus mampu mendeteksi kegagalan dan mengalihkan order ke zone lain yang masih aktif.

---

### 2. Mengapa Sistem Memerlukan Pendekatan Terdistribusi

| Alasan | Penjelasan |
|--------|-----------|
| **Skalabilitas Horizontal** | Dengan 4 node zone yang independen, beban pemrosesan dapat didistribusikan. Jika volume order meningkat, sistem dapat menambah zone baru tanpa mengubah arsitektur. |
| **Data Locality** | Setiap zone menyimpan inventory-nya sendiri (database sharding). Order yang masuk ke suatu zone diproses secara lokal, mengurangi latensi akses data. |
| **Fault Isolation** | Kegagalan satu zone tidak melumpuhkan seluruh sistem. Zone lain tetap dapat memproses order. Order dari zone yang gagal dapat di-re-route ke zone lain. |
| **Eventual Consistency** | Dalam sistem terdistribusi, konsistensi data sempurna secara real-time sangat mahal. Sistem ini menggunakan replikasi periodik (eventual consistency) sebagai trade-off antara performa dan konsistensi. |
| **Decoupling via Message Broker** | Komunikasi antar komponen dilakukan melalui Event Bus (pola Pub/Sub), bukan pemanggilan langsung. Ini memungkinkan setiap service beroperasi secara independen (loose coupling). |

---

### 3. Potensi Penggunaan Komputasi Paralel

Sistem ini mengidentifikasi **tiga titik** di mana komputasi paralel dapat diterapkan secara signifikan:

| Titik Paralelisasi | Penjelasan | Implementasi |
|-------------------|-----------|--------------|
| **Pemrosesan Order** | Beberapa order dapat diproses secara bersamaan tanpa saling menunggu | Mode Async (`Promise.all`) — `js/processing-service.js:25-32` |
| **Worker Pool per Zone** | Order dibagi menjadi batch per zone, lalu setiap zone memproses batch-nya secara paralel | Mode Worker Pool (`js/processing-service.js:35-58`) |
| **Replikasi Data** | Setiap zone mem-broadcast inventory-nya ke semua zone lain secara bersamaan melalui Event Bus | `js/replication-service.js:10-26` |

Studi kasus yang dipilih: **Pemrosesan Transaksi** — setiap order adalah satu transaksi yang harus melalui 4 langkah warehouse (check → pick → pack → ship). Dengan komputasi paralel, alih-alih memproses 50 order satu per satu (sequential), sistem dapat memprosesnya secara bersamaan (async) atau membaginya ke 4 zone worker (worker pool).

---

### 4. Tantangan yang Mungkin Muncul

| Tantangan | Deskripsi | Solusi yang Diimplementasikan |
|-----------|-----------|------------------------------|
| **Race Condition** | 2+ worker membaca stok yang sama secara bersamaan → inventory oversold | **Optimistic Locking** — setiap item inventory memiliki `version` number (`js/inventory-service.js:18-23`). Saat update, versi dibandingkan. Konflik diselesaikan dengan LWW saat replikasi (`js/zone-service.js:102-113`). |
| **Load Tidak Merata** | Zone A mungkin menerima 70% order sementara zone C hanya 10% | **Round-Robin Load Balancing** — order didistribusikan bergiliran ke setiap zone (`js/order-service.js:16`). `id % 4` menentukan zone tujuan. |
| **Kegagalan Zone** | Zone crash atau network partition → order hilang | **Retry + Exponential Backoff** — gagal → retry 30ms, 60ms, 120ms (maks 3×) (`js/zone-service.js:84-100`). **Re-route** — jika stok zone asal habis, cari di zone lain (`js/zone-service.js:49-56`). |
| **Inkonsistensi Data Antar Node** | Inventory di Zone A berbeda dengan Zone B setelah pemrosesan | **Eventual Consistency via Replication** — auto-sync setiap 15 detik, menggunakan protokol Last-Write-Wins (`js/replication-service.js:29-31`). |
| **Overhead Komunikasi** | Terlalu banyak message passing → latensi tinggi | **Event Bus dengan batched delivery** — simulasi network latency 5ms (`js/event-bus.js:11`), message tidak dikirim satu per satu ke setiap subscriber. |

---

## B. Perancangan Arsitektur Sistem

### Diagram Arsitektur Level Tinggi

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT / USER                                     │
│  ┌──────────────────────────────────────────────────────────────────────────┐ │
│  │                        Browser (index.html)                               │ │
│  │                                                                           │ │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────────┐     │ │
│  │  │ Control  │  │  Order   │  │  Perf    │  │ Distributed Database │     │ │
│  │  │  Panel   │  │  Queue   │  │ Analysis │  │    (Inventory UI)    │     │ │
│  │  └────┬─────┘  └────┬─────┘  └────┬─────┘  └──────────┬───────────┘     │ │
│  └───────┼──────────────┼──────────────┼───────────────────┼────────────────┘ │
│          │              │              │                   │                   │
└──────────┼──────────────┼──────────────┼───────────────────┼───────────────────┘
           │              │              │                   │
           │   User Actions (Click / Keyboard) — generate order, pilih mode,   │
           │   jalankan processing, lihat hasil benchmark                       │
           │              │              │                   │
           ▼              ▼              ▼                   ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                           SERVICE LAYER (JS Modules)                           │
│                                                                               │
│  ┌──────────────┐   ┌───────────────┐   ┌───────────────────┐                │
│  │   app.js     │   │ order-service │   │ processing-service│                │
│  │              │   │     .js       │   │      .js          │                │
│  │ • Boot       │   │               │   │                    │                │
│  │ • Clock      │──▶│ • Generate    │──▶│ • Sequential       │                │
│  │ • Modal      │   │   Order       │   │ • Async (Promise)  │                │
│  │ • Shortcuts  │   │ • Clear Queue │   │ • Worker Pool (4)  │                │
│  │              │   │ • Round-Robin │   │ • Benchmark All    │                │
│  └──────┬───────┘   └───────┬───────┘   └────────┬──────────┘                │
│         │                   │                    │                            │
│         │                   │                    │                            │
│         ▼                   ▼                    ▼                            │
│  ┌──────────────────────────────────────────────────────────────────┐        │
│  │                    EVENT BUS (Komunikasi Jaringan)                  │        │
│  │                    event-bus.js — Pub/Sub Pattern                   │        │
│  │                                                                    │        │
│  │  Channel / Events:                                                 │        │
│  │    'order:assign:*'   → assign order ke zone worker                │        │
│  │    'order:completed'  → notifikasi order sukses                    │        │
│  │    'order:failed'     → notifikasi order gagal                     │        │
│  │    'replication:sync' → broadcast data inventory antar zone        │        │
│  │                                                                    │        │
│  │  Karakteristik:                                                    │        │
│  │    • Asynchronous delivery (non-blocking)                          │        │
│  │    • Simulated network latency: 5ms                                │        │
│  │    • Many-to-many: 1 publisher → N subscribers                     │        │
│  └──────┬──────────────┬──────────────┬──────────────┬────────────────┘        │
│         │              │              │              │                          │
│         ▼              ▼              ▼              ▼                          │
│  ┌───────────┐  ┌───────────┐  ┌───────────┐  ┌───────────┐                   │
│  │ Zone A    │  │ Zone B    │  │ Zone C    │  │ Zone D    │                   │
│  │ Worker    │  │ Worker    │  │ Worker    │  │ Worker    │                   │
│  │           │  │           │  │           │  │           │                   │
│  │ Services: │  │ Services: │  │ Services: │  │ Services: │                   │
│  │ • process │  │ • process │  │ • process │  │ • process │                   │
│  │ • retry   │  │ • retry   │  │ • retry   │  │ • retry   │                   │
│  │ • re-route│  │ • re-route│  │ • re-route│  │ • re-route│                   │
│  │ • repli-  │  │ • repli-  │  │ • repli-  │  │ • repli-  │                   │
│  │   cation  │  │   cation  │  │   cation  │  │   cation  │                   │
│  └─────┬─────┘  └─────┬─────┘  └─────┬─────┘  └─────┬─────┘                   │
│        │              │              │              │                            │
└────────┼──────────────┼──────────────┼──────────────┼───────────────────────────┘
         │              │              │              │
         │   Read / Write Inventory (Local Shard)     │
         │              │              │              │
         ▼              ▼              ▼              ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                    DISTRIBUTED DATABASE (Per-Zone Inventory)                   │
│                                                                               │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐  ┌───────────┐│
│  │   Zone A DB     │  │   Zone B DB     │  │   Zone C DB     │  │ Zone D DB ││
│  │  (Local Shard)  │  │  (Local Shard)  │  │  (Local Shard)  │  │(Local Sh) ││
│  │                 │  │                 │  │                 │  │           ││
│  │ Laptop:   85 v5 │  │ Laptop:   72 v3 │  │ Laptop:  103 v7 │  │Laptop:67v2││
│  │ Monitor:  95 v4 │  │ Monitor:  41 v2 │  │ Monitor:  88 v6 │  │Moni:110v1 ││
│  │ Keyboard: 55 v2 │  │ Keyboard: 63 v5 │  │ Keyboard: 44 v4 │  │Keyb: 79v3 ││
│  │ Mouse:    78 v6 │  │ Mouse:   101 v1 │  │ Mouse:    56 v3 │  │Mouse:89v4 ││
│  │ Headset:  42 v3 │  │ Headset:  67 v2 │  │ Headset:  99 v5 │  │Head: 53v6 ││
│  │ ... (10 produk) │  │ ... (10 produk) │  │ ... (10 produk) │  │...(10prod)││
│  │                 │  │                 │  │                 │  │           ││
│  │ Setiap item     │  │ Setiap item     │  │ Setiap item     │  │Setiap item││
│  │ punya VERSION   │  │ punya VERSION   │  │ punya VERSION   │  │punya VER  ││
│  │ (optimistic     │  │ (optimistic     │  │ (optimistic     │  │(optimistic││
│  │  locking)       │  │  locking)       │  │  locking)       │  │ locking)  ││
│  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘  └─────┬─────┘│
│           │                    │                    │                  │      │
│           └────────────────────┼────────────────────┼──────────────────┘      │
│                                │                    │                          │
│          ┌─────────────────────┴────────────────────┴──────────────────┐      │
│          │                  REPLICATION SERVICE                         │      │
│          │               replication-service.js                         │      │
│          │                                                              │      │
│          │  • Auto-sync setiap 15 detik (setInterval)                   │      │
│          │  • Manual sync via tombol "Sync Replication"                  │      │
│          │  • Protokol: Last-Write-Wins (LWW)                           │      │
│          │  • Setiap zone broadcast inventory + version → Event Bus     │      │
│          │  • Zone penerima hanya mengadopsi data dengan version        │      │
│          │    lebih tinggi dari version lokalnya                        │      │
│          │  • Hasil akhir: eventual consistency di semua node           │      │
│          └──────────────────────────────────────────────────────────────┘      │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Komponen Arsitektur & Pemetaan ke Kode

| Komponen | Peran | File |
|----------|------|------|
| **Client / User** | Browser yang menampilkan UI (Control Panel, Log, Performance Table, Inventory Table) | `index.html` |
| **app.js** | Boot sequence, menghubungkan semua service, clock, modal handler, keyboard shortcuts | `js/app.js:32-88` |
| **order-service.js** | Generate order acak, load balancing round-robin, clear queue | `js/order-service.js:10-28` |
| **processing-service.js** | 3 mode pemrosesan (Sequential / Async / Worker Pool), benchmark, pengukuran performa | `js/processing-service.js:13-168` |
| **Event Bus (event-bus.js)** | **Komponen komunikasi jaringan** — message broker Pub/Sub, simulasi network latency 5ms | `js/event-bus.js:7-24` |
| **Zone Worker (zone-service.js)** | **Server / Node** — 4 instance independen (Zone A, B, C, D), masing-masing memproses order, retry, re-route, dan menerima replikasi | `js/zone-service.js:7-117` |
| **inventory-service.js** | **Distributed Database** — inisialisasi inventory dengan sharding per zone, version-based optimistic locking | `js/inventory-service.js:7-24` |
| **replication-service.js** | Sinkronisasi data antar node — auto-sync tiap 15 detik, LWW conflict resolution | `js/replication-service.js:10-31` |
| **dashboard.js** | UI rendering — log real-time, zone cards, inventory table, performance chart | `js/dashboard.js:7-105` |

### Alur Komunikasi Antar Komponen

```
                         ┌─────────────────────────┐
                         │     order-service.js     │
                         │   Generate order (#N)    │
                         │   Assign zone: id % 4    │
                         └────────────┬────────────┘
                                      │
                                      │ pendingOrders.push({...})
                                      │
                         ┌────────────▼────────────┐
                         │  processing-service.js   │
                         │  runProcessing()         │
                         │                          │
                         │  ┌─── Sequential ──────┐ │
                         │  │  for (order) {       │ │
                         │  │    zones[z].process()│ │
                         │  │  }                   │ │
                         │  ├─── Async ───────────┤ │
                         │  │  Promise.all(        │ │
                         │  │    orders.map(o =>   │ │
                         │  │      zones[z]        │ │
                         │  │        .process(o)   │ │
                         │  │    )                 │ │
                         │  │  )                   │ │
                         │  └─── Worker Pool ─────┘ │
                         │  4 batch → 4 zone paralel│
                         └────────────┬────────────┘
                                      │
                                      │ zones[zone].processOrder(order)
                                      │
                         ┌────────────▼────────────┐
                         │    zone-service.js       │
                         │    ZoneWorker.process()  │
                         │                          │
                         │  Check Inventory (local) │
                         │    ├─ cukup → kurangi    │
                         │    └─ tidak → re-route   │
                         │               → retry    │
                         │  Pick → Pack → Ship      │
                         │                          │
                         │  Result: success/failed  │
                         └────────────┬────────────┘
                                      │
                          ┌───────────┴───────────┐
                          │                       │
                    emit('order:          emit('order:
                    completed')          failed')
                          │                       │
                          ▼                       ▼
                    ┌──────────────────────────────────┐
                    │         dashboard.js              │
                    │  addLog() → Distributed Sys Log  │
                    │  updateUI() → Zone Cards,        │
                    │               Inventory Table    │
                    │  updatePerfTable() → Perf Table  │
                    │  updateBarChart() → Bar Chart    │
                    └──────────────────────────────────┘
```

### Alur Replikasi (Eventual Consistency)

```
         ┌────────────────────────────────────────────────┐
         │          replication-service.js                 │
         │          runReplication()                       │
         │                                                │
         │  for each sourceZone in [A, B, C, D]:          │
         │    data = {                                     │
         │      from: sourceZone,                          │
         │      inventory: zoneInventory[sourceZone],      │
         │      version: zoneVersion[sourceZone]           │
         │    }                                            │
         │    bus.emit('replication:sync', data)           │
         └──────────────────┬─────────────────────────────┘
                            │
                            ▼
         ┌─────────────────────────────────────────────────┐
         │              EVENT BUS                           │
         │  Deliver ke subscriber dalam 5ms                │
         │  (simulasi network latency)                      │
         └──────┬──────────────┬──────────────┬────────────┘
                │              │              │
                ▼              ▼              ▼
    ┌───────────────┐ ┌───────────────┐ ┌───────────────┐
    │  Zone B       │ │  Zone C       │ │  Zone D       │
    │  handleRepl() │ │  handleRepl() │ │  handleRepl() │
    │               │ │               │ │               │
    │  if (from !=  │ │  if (from !=  │ │  if (from !=  │
    │    this.name) │ │    this.name) │ │    this.name) │
    │    for prod:  │ │    for prod:  │ │    for prod:  │
    │     if v[src] │ │     if v[src] │ │     if v[src] │
    │     > v[local]│ │     > v[local]│ │     > v[local]│
    │      adopsi   │ │      adopsi   │ │      adopsi   │
    └───────────────┘ └───────────────┘ └───────────────┘

    Protokol: Last-Write-Wins (LWW)
    Versi tertinggi → menang → menimpa data lokal
    Hasil akhir: semua zone eventually consistent
```

---

## C. Uraian Masalah & Hubungan dengan Solusi

### Rumusan Masalah

 Sistem pergudangan terdistribusi dengan 4 zone (A, B, C, D) menghadapi masalah inti:

1. **Bagaimana memproses order dalam jumlah besar secara efisien?**
   - Memproses satu per satu (sequential) terlalu lambat untuk volume tinggi.
   - Perlu paralelisasi agar throughput meningkat.

2. **Bagaimana menjaga konsistensi data inventory yang tersebar di 4 zone?**
   - Setiap zone punya database lokal sendiri (sharding).
   - Saat satu zone kehabisan stok, harus bisa mencari di zone lain.
   - Perubahan data di satu zone harus disebarkan ke zone lain.

3. **Bagaimana menangani kegagalan (fault tolerance)?**
   - Zone bisa crash kapan saja.
   - Order tidak boleh hilang.
   - Sistem harus bisa recover otomatis.

4. **Bagaimana mengukur dan membandingkan performa berbagai strategi pemrosesan?**
   - Perlu metrik objektif: execution time, speedup, throughput.
   - Perlu visualisasi untuk membandingkan hasil.

### Solusi yang Diimplementasikan & Pemetaan Kode

#### Solusi 1: Komputasi Paralel — Asynchronous Programming

**Masalah:** Pemrosesan order sequential terlalu lambat.

**Solusi:** Tiga mode pemrosesan dengan tingkat paralelisme berbeda:

| Mode | Strategi | File & Baris |
|------|----------|-------------|
| Sequential | `for (order of orders)` — satu per satu | `js/processing-service.js:13-22` |
| Async | `Promise.all(orders.map(...))` — semua paralel | `js/processing-service.js:25-32` |
| Worker Pool | 4 batch → `Promise.all([ZoneA, ZoneB, ZoneC, ZoneD])` — paralel per zone | `js/processing-service.js:35-58` |

**Mengapa Async Programming?** `Promise.all()` memungkinkan semua order diproses secara non-blocking. Satu order tidak perlu menunggu order lain selesai. Ini adalah implementasi **asynchronous programming** untuk pemrosesan transaksi.

#### Solusi 2: Sistem Terdistribusi — Distributed Database + Replication

**Masalah:** Inventory tersebar di 4 zone, tidak ada database pusat.

**Solusi:**

| Implementasi | Deskripsi | File & Baris |
|-------------|-----------|-------------|
| Distributed Database (Sharding) | Setiap zone menyimpan inventory-nya sendiri. `zoneInventory['Zone A']` independen dari `zoneInventory['Zone B']`. | `js/inventory-service.js:15-24` |
| Optimistic Locking (Version-based) | Setiap item inventory punya `version` number untuk mencegah race condition. | `js/inventory-service.js:18-23`, `js/zone-service.js:67-71` |
| Replication (Eventual Consistency) | Auto-sync setiap 15 detik. Protokol Last-Write-Wins: zone dengan version lebih tinggi menang. | `js/replication-service.js:10-31` |
| Re-route | Jika stok di zone asal habis, cari di zone lain. Jika ditemukan, kurangi dari zone tersebut. | `js/zone-service.js:49-68` |

#### Solusi 3: Fault Tolerance

**Masalah:** Zone bisa gagal, order bisa hilang.

**Solusi:**

| Mekanisme | Deskripsi | File & Baris |
|-----------|-----------|-------------|
| Retry + Exponential Backoff | Gagal → tunggu 30ms → retry → tunggu 60ms → retry → tunggu 120ms → retry. Maksimal 3 kali. | `js/zone-service.js:84-100` |
| Re-route | Jika stok zone asal tidak cukup, otomatis cari dan gunakan stok zone lain. | `js/zone-service.js:49-56` |
| Circuit Breaker (simulasi) | Zone worker punya flag `this.active`. Jika false, order langsung ditolak. | `js/zone-service.js:13`, `js/zone-service.js:23-26` |

#### Solusi 4: Komunikasi Antar Node — Event Bus (Pub/Sub)

**Masalah:** Komponen sistem perlu berkomunikasi tanpa tight coupling.

**Solusi:** Event Bus dengan pola Publish/Subscribe (mensimulasikan Kafka/RabbitMQ):

| Fitur | Implementasi |
|-------|-------------|
| Pub/Sub | `bus.on(event, callback)` untuk subscribe, `bus.emit(event, data)` untuk publish |
| Asynchronous | `setTimeout(() => {...}, this.latencyMs)` — simulasi network latency 5ms |
| Decoupling | Publisher tidak tahu siapa subscriber-nya. Service tidak saling memanggil langsung. |

**File:** `js/event-bus.js:7-24`

#### Solusi 5: Analisis Kinerja — Benchmark & Perbandingan

**Masalah:** Perlu mengukur dan membandingkan performa ketiga mode.

**Solusi:** Benchmark otomatis dengan metrik:

| Metrik | Rumus | File & Baris |
|--------|-------|-------------|
| Execution Time | `performance.now() - tStart` | `js/processing-service.js:80-96` |
| Speedup | `Waktu_Sequential / Waktu_Mode_Lain` | `js/dashboard.js:74-75` |
| Throughput | `Jumlah_Order / (Waktu_Eksekusi / 1000)` orders/detik | `js/dashboard.js:76-78` |
| Bar Chart | Visualisasi tinggi batang proporsional terhadap waktu terlama | `js/dashboard.js:96-105` |

**Mode Benchmark:**
- `runSelectedMode()` — jalankan satu mode (`js/processing-service.js:71-103`)
- `runFullBenchmark()` — jalankan ketiga mode + reset inventory tiap mode (`js/processing-service.js:105-146`)

### Ringkasan Pemetaan Masalah → Solusi → Kode

```
MASALAH                          SOLUSI                            FILE (LOKASI KODE)
───────                          ──────                            ──────────────────
Volume transaksi tinggi      →   Async Programming (Promise.all)   processing-service.js:25-32
                                 Worker Pool (4 zone paralel)      processing-service.js:35-58

Data inventory tersebar      →   Distributed DB (sharding)         inventory-service.js:15-24
                                 Replication (LWW)                 replication-service.js:10-31
                                 Re-route ke zone lain             zone-service.js:49-56

Race condition               →   Optimistic Locking (version)      inventory-service.js:13,18-23
                                                                    zone-service.js:67-71

Zone failure / crash         →   Retry + Exponential Backoff       zone-service.js:84-100
                                 Circuit Breaker (active flag)     zone-service.js:13,23-26

Komunikasi antar service     →   Event Bus (Pub/Sub)               event-bus.js:7-24

Load tidak merata            →   Round-Robin Load Balancing        order-service.js:16

Perlu ukur & bandingkan      →   Benchmark (time, speedup,         processing-service.js:71-146
  performa                       throughput) + bar chart            dashboard.js:73-105
```
