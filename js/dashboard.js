// =============================================================
// MONITORING DASHBOARD — Real-time UI Rendering
// Konsep: Observability — Logs, Metrics, Performance Charts
// Render semua komponen UI secara real-time
// =============================================================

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
  if (container.children.length > 150) container.removeChild(container.lastChild);
}

function clearLog() {
  const container = document.getElementById('logContainer');
  if (!container) return;
  container.innerHTML = '<div class="log-entry"><span class="log-time">--:--:--</span><span class="log-dim">-- Log cleared --</span></div>';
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
  const pendingEl = document.getElementById('pendingCount');
  const totalEl = document.getElementById('totalProcessed');
  const repEl = document.getElementById('repCount');
  if (pendingEl) pendingEl.textContent = pendingOrders.length;
  if (totalEl) totalEl.textContent = processedTotal;
  if (repEl) repEl.textContent = replicationCount;

  updateActiveZoneCount();
  renderZoneCards();
  updateInventoryTable();
}

function updateActiveZoneCount() {
  const el = document.getElementById('activeZoneCount');
  if (!el) return;
  const active = ZONES.filter(z => zones[z].active).length;
  const total = ZONES.length;
  el.textContent = `${active} of ${total} zones active`;
  el.style.color = active < total ? 'var(--red)' : 'var(--text2)';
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
    const isActive = worker.active;
    const offlineClass = isActive ? '' : ' offline';
    const borderOfflineClass = isActive ? ` ${borderClass}` : '';
    const statusClass = isActive ? 'online' : 'offline';
    const statusText = isActive ? 'ONLINE' : 'OFFLINE';

    return `<div class="card zone-card${offlineClass}${borderOfflineClass}">
      <div class="zone-header">
        <span class="zone-name">${z}</span>
        <div class="toggle-row">
          <span class="zone-status-label ${statusClass}">${statusText}</span>
          <label class="toggle-switch">
            <input type="checkbox" ${isActive ? 'checked' : ''} onchange="toggleZone('${z}')">
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>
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

  const ids = [
    ['perfSeqTime', 'perfAsyncTime', 'perfPoolTime'],
    ['perfAsyncSpeedup', 'perfPoolSpeedup'],
    ['perfSeqThroughput', 'perfAsyncThroughput', 'perfPoolThroughput'],
    ['perfSeqCount', 'perfAsyncCount', 'perfPoolCount']
  ];

  setVal('perfSeqTime', tSeq.toFixed(1));
  setVal('perfAsyncTime', tAsync.toFixed(1));
  setVal('perfPoolTime', tPool.toFixed(1));
  setVal('perfAsyncSpeedup', speedupAsync.toFixed(2) + 'x');
  setVal('perfPoolSpeedup', speedupPool.toFixed(2) + 'x');
  setVal('perfSeqThroughput', throughputSeq.toFixed(1));
  setVal('perfAsyncThroughput', throughputAsync.toFixed(1));
  setVal('perfPoolThroughput', throughputPool.toFixed(1));
  setVal('perfSeqCount', nSeq);
  setVal('perfAsyncCount', nAsync);
  setVal('perfPoolCount', nPool);
}

function setVal(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function updateBarChart(tSeq, tAsync, tPool) {
  const max = Math.max(tSeq, tAsync, tPool) || 1;
  const h = (v) => Math.max(2, (v / max) * 110);
  setStyle('barSeq', 'height', h(tSeq) + 'px');
  setStyle('barAsync', 'height', h(tAsync) + 'px');
  setStyle('barPool', 'height', h(tPool) + 'px');
  setVal('barSeqVal', tSeq.toFixed(0) + 'ms');
  setVal('barAsyncVal', tAsync.toFixed(0) + 'ms');
  setVal('barPoolVal', tPool.toFixed(0) + 'ms');
}

function setStyle(id, prop, val) {
  const el = document.getElementById(id);
  if (el) el.style[prop] = val;
}
