// ═══════════════════════════════════════════════════════════
// MONITORING DASHBOARD — Real-time UI Rendering
// Konsep: Observability — Logs, Metrics, Performance Charts
// Render semua komponen UI secara real-time
// ═══════════════════════════════════════════════════════════

function addLog(type, message) {
  const container = document.getElementById('logContainer');
  if (!container) return;
  const now = new Date();
  const time = now.toLocaleTimeString('id-ID', { hour12: false });
  const cls = type === 'success' ? 'log-success' : type === 'error' ? 'log-error' : 'log-info';
  const div = document.createElement('div');
  div.className = 'log-entry';
  div.innerHTML = `<span class="log-time">${time}</span><span class="${cls}">${message}</span>`;
  container.prepend(div);
  if (container.children.length > 100) container.removeChild(container.lastChild);
}

function updateProgress(pct, text) {
  const bar = document.getElementById('progressBar');
  const pctEl = document.getElementById('progressPct');
  const textEl = document.getElementById('progressText');
  if (bar) bar.style.width = pct + '%';
  if (pctEl) pctEl.textContent = Math.round(pct) + '%';
  if (text && textEl) textEl.textContent = text;
}

function updateUI() {
  document.getElementById('pendingCount').textContent = pendingOrders.length;
  document.getElementById('totalProcessed').textContent = processedTotal;
  document.getElementById('repCount').textContent = replicationCount;
  renderZoneCards();
  updateInventoryTable();
}

function renderZoneCards() {
  const container = document.getElementById('zoneContainer');
  if (!container) return;
  container.innerHTML = ZONES.map(z => {
    const totalInv = Object.values(zoneInventory[z]).reduce((a, b) => a + b, 0);
    const maxPossible = PRODUCTS.length * 120;
    const pct = Math.min(100, (totalInv / maxPossible) * 100);
    const colorClass = ZONE_COLORS[z];
    const borderClass = ZONE_BORDERS[z];
    const worker = zones[z];
    return `<div class="card zone-card ${borderClass}">
      <div class="zone-name">${z} <span class="status-dot ${worker.active ? 'status-active' : 'status-idle'}"></span></div>
      <div class="zone-stats">
        <span>Total Inventory:</span><strong>${totalInv} items</strong>
        <span>Processed:</span><strong>${worker.processedCount} orders</strong>
        <span>Failed:</span><strong style="color:${worker.failedCount > 0 ? 'var(--red)' : 'var(--text)'}">${worker.failedCount}</strong>
        <span>Retries:</span><strong>${worker.retryCount}</strong>
      </div>
      <div class="zone-bar"><div class="zone-bar-fill ${colorClass}" style="width:${pct}%"></div></div>
    </div>`;
  }).join('');
}

function updateInventoryTable() {
  const tbody = document.querySelector('#invTable tbody');
  if (!tbody) return;
  tbody.innerHTML = PRODUCTS.map(p => {
    const cells = ZONES.map(z => {
      const stock = zoneInventory[z][p] || 0;
      const low = stock < 30 ? ' style="color:var(--red);font-weight:600"' : '';
      return `<td class="mono"${low}>${stock}</td>`;
    }).join('');
    return `<tr><td style="font-weight:600">${p}</td>${cells}</tr>`;
  }).join('');
}

function updatePerfTable(tSeq, tAsync, tPool, nSeq, nAsync, nPool) {
  const speedupAsync = tSeq / tAsync;
  const speedupPool = tSeq / tPool;
  const throughputSeq = nSeq / (tSeq / 1000);
  const throughputAsync = nAsync / (tAsync / 1000);
  const throughputPool = nPool / (tPool / 1000);

  document.getElementById('perfSeqTime').textContent = tSeq.toFixed(1);
  document.getElementById('perfAsyncTime').textContent = tAsync.toFixed(1);
  document.getElementById('perfPoolTime').textContent = tPool.toFixed(1);

  document.getElementById('perfAsyncSpeedup').textContent = speedupAsync.toFixed(2) + 'x';
  document.getElementById('perfPoolSpeedup').textContent = speedupPool.toFixed(2) + 'x';

  document.getElementById('perfSeqThroughput').textContent = throughputSeq.toFixed(1);
  document.getElementById('perfAsyncThroughput').textContent = throughputAsync.toFixed(1);
  document.getElementById('perfPoolThroughput').textContent = throughputPool.toFixed(1);

  document.getElementById('perfSeqCount').textContent = nSeq;
  document.getElementById('perfAsyncCount').textContent = nAsync;
  document.getElementById('perfPoolCount').textContent = nPool;
}

function updateBarChart(tSeq, tAsync, tPool) {
  const max = Math.max(tSeq, tAsync, tPool) || 1;
  const h = (v) => Math.max(2, (v / max) * 110);
  document.getElementById('barSeq').style.height = h(tSeq) + 'px';
  document.getElementById('barAsync').style.height = h(tAsync) + 'px';
  document.getElementById('barPool').style.height = h(tPool) + 'px';
  document.getElementById('barSeqVal').textContent = tSeq.toFixed(0) + 'ms';
  document.getElementById('barAsyncVal').textContent = tAsync.toFixed(0) + 'ms';
  document.getElementById('barPoolVal').textContent = tPool.toFixed(0) + 'ms';
}
