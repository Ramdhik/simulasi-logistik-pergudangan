// ═══════════════════════════════════════════════════════════
// PROCESSING ENGINE — Sequential / Async / Worker Pool
// Konsep: Komputasi Paralel — Speedup & Throughput Comparison
// Membandingkan 3 strategi pemrosesan order
// ═══════════════════════════════════════════════════════════

let processedTotal = 0;
let currentMode = 'sequential';
let isProcessing = false;
let perfResults = { sequential: null, async: null, workerpool: null };

// ——— Sequential Processing ———
async function processSequential(orders) {
  const results = [];
  for (const order of orders) {
    const zone = order.zone;
    const startOrder = performance.now();
    const result = await zones[zone].processOrder(order);
    results.push({ ...result, zone, order, time: performance.now() - startOrder });
  }
  return results;
}

// ——— Async Processing (Promise.all) ———
async function processAsync(orders) {
  const promises = orders.map(order => {
    const zone = order.zone;
    return zones[zone].processOrder(order)
      .then(result => ({ ...result, zone, order }));
  });
  return Promise.all(promises);
}

// ——— Worker Pool (4 zone workers parallel) ———
async function processWorkerPool(orders) {
  // Distribute orders into 4 batches (one per zone)
  const batches = { 'Zone A': [], 'Zone B': [], 'Zone C': [], 'Zone D': [] };
  orders.forEach((order, i) => {
    const zone = ZONES[i % ZONES.length];
    batches[zone].push({ ...order, zone });
  });

  // Each zone processes its batch sequentially
  const zonePromises = ZONES.map(z => {
    const batch = batches[z];
    return (async () => {
      const results = [];
      for (const order of batch) {
        const r = await zones[z].processOrder(order);
        results.push({ ...r, zone: z, order });
      }
      return results;
    })();
  });

  const allResults = await Promise.all(zonePromises);
  return allResults.flat();
}

function updatePerfFromResults() {
  const s = perfResults.sequential, a = perfResults.async, p = perfResults.workerpool;
  updatePerfTable(
    s ? s.time : 0, a ? a.time : 0, p ? p.time : 0,
    s ? s.count : 0, a ? a.count : 0, p ? p.count : 0
  );
  updateBarChart(
    s ? s.time : 0, a ? a.time : 0, p ? p.time : 0
  );
}

async function runSelectedMode() {
  const ordersCopy = [...pendingOrders];
  if (ordersCopy.length === 0) {
    addLog('error', 'No orders to process. Generate orders first.');
    return;
  }
  updateProgress(0, `Running ${currentMode}...`);
  addLog('info', `━━━ ${currentMode.toUpperCase()} MODE ━━━`);

  const start = performance.now();
  let results;
  switch (currentMode) {
    case 'sequential':
      results = await processSequential(ordersCopy.slice());
      perfResults.sequential = { time: performance.now() - start, count: results.length };
      break;
    case 'async':
      results = await processAsync(ordersCopy.slice());
      perfResults.async = { time: performance.now() - start, count: results.length };
      break;
    case 'workerpool':
      results = await processWorkerPool(ordersCopy.slice());
      perfResults.workerpool = { time: performance.now() - start, count: results.length };
      break;
  }
  const elapsed = performance.now() - start;
  updateProgress(100, '');
  addLog('success', `${currentMode}: ${elapsed.toFixed(1)}ms, ${results.length} orders processed`);
  updateProgress(0, 'Complete');

  // Update comparison table if we have at least 2 results
  updatePerfFromResults();
}

async function runFullBenchmark() {
  const ordersCopy = [...pendingOrders];
  if (ordersCopy.length === 0) {
    addLog('error', 'No orders to process. Generate orders first.');
    return;
  }
  updateProgress(0, 'Running benchmark...');

  // — Sequential —
  addLog('info', '━━━ SEQUENTIAL MODE ━━━');
  initInventory();
  const tSeqStart = performance.now();
  const resSeq = await processSequential(ordersCopy.slice());
  const tSeq = performance.now() - tSeqStart;
  perfResults.sequential = { time: tSeq, count: resSeq.length };
  addLog('success', `Sequential: ${tSeq.toFixed(1)}ms, ${resSeq.length} orders`);
  updateProgress(33, '');

  // — Async —
  addLog('info', '━━━ ASYNC MODE (Promise.all) ━━━');
  initInventory();
  const tAsyncStart = performance.now();
  const resAsync = await processAsync(ordersCopy.slice());
  const tAsync = performance.now() - tAsyncStart;
  perfResults.async = { time: tAsync, count: resAsync.length };
  addLog('success', `Async: ${tAsync.toFixed(1)}ms, ${resAsync.length} orders — Speedup: ${(tSeq/tAsync).toFixed(2)}x`);
  updateProgress(66, '');

  // — Worker Pool —
  addLog('info', '━━━ WORKER POOL (4 Zones) ━━━');
  initInventory();
  const tPoolStart = performance.now();
  const resPool = await processWorkerPool(ordersCopy.slice());
  const tPool = performance.now() - tPoolStart;
  perfResults.workerpool = { time: tPool, count: resPool.length };
  addLog('success', `Worker Pool: ${tPool.toFixed(1)}ms, ${resPool.length} orders — Speedup: ${(tSeq/tPool).toFixed(2)}x`);
  updateProgress(100, '');

  initInventory();
  updatePerfFromResults();
  updateProgress(0, 'Benchmark complete');
}

async function runProcessing() {
  if (isProcessing) return;
  if (pendingOrders.length === 0) {
    addLog('error', 'No orders in queue. Generate orders first.');
    return;
  }
  isProcessing = true;
  document.getElementById('sysStatus').textContent = '⏳ Processing';
  document.getElementById('sysStatus').style.background = 'var(--orange)';

  try {
    await runSelectedMode();
    processedTotal += pendingOrders.length;
    pendingOrders = [];
    updateUI();
  } finally {
    isProcessing = false;
    document.getElementById('sysStatus').textContent = '● Ready';
    document.getElementById('sysStatus').style.background = 'var(--accent)';
  }
}
