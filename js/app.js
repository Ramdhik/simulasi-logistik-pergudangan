// =============================================================
// ORCHESTRATOR — Boot Sequence & Cross-Cutting Utilities
// Konsep: Service Orchestration — Wiring semua komponen
// =============================================================

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

function toggleChallenge(header) {
  const body = header.nextElementSibling;
  body.classList.toggle('open');
  header.classList.toggle('open');
}

function updateClock() {
  const el = document.getElementById('clock');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleTimeString('id-ID', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// ——— Tab Switching ———
function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

  const btn = document.querySelector(`.tab-btn[data-tab="${tabName}"]`);
  const content = document.getElementById(`tab-${tabName}`);
  if (btn) btn.classList.add('active');
  if (content) content.classList.add('active');

  // Refresh UI when switching to dashboard
  if (tabName === 'dashboard') updateUI();
}

// ——— Zone Toggle ———
function toggleZone(zoneName) {
  const worker = zones[zoneName];
  if (!worker) return;
  worker.active = !worker.active;
  addLog('info', `--- Zone ${zoneName} is now ${worker.active ? 'ONLINE' : 'OFFLINE'} ---`);
  updateUI();
}

// ——— Reset System ———
function resetSystem() {
  if (isProcessing) return;
  pendingOrders = [];
  processedTotal = 0;
  orderIdCounter = 0;
  replicationCount = 0;
  perfResults = { sequential: null, async: null, workerpool: null };

  ZONES.forEach(z => {
    zones[z].processedCount = 0;
    zones[z].failedCount = 0;
    zones[z].retryCount = 0;
    zones[z].active = true;
  });

  initInventory();
  updateUI();
  updatePerfFromResults();
  clearLog();
  updateProgress(0, 'Idle');
  document.getElementById('sysStatus').textContent = 'Ready';
  document.getElementById('sysStatus').style.background = 'var(--accent)';
  addLog('info', '=== System reset: inventory, orders, counters, log cleared ===');
}

// ——— Modal ———
function openChallengeModal() {
  document.getElementById('challengeModal').classList.add('open');
}

function closeChallengeModal() {
  document.getElementById('challengeModal').classList.remove('open');
}

// ——— Boot Sequence ———
document.addEventListener('DOMContentLoaded', () => {

  // Tab navigation
  const tabNav = document.querySelector('.tab-nav');
  if (tabNav) {
    tabNav.addEventListener('click', (e) => {
      if (!e.target.classList.contains('tab-btn')) return;
      switchTab(e.target.dataset.tab);
    });
  }

  // Mode buttons
  const modeGroup = document.getElementById('modeGroup');
  if (modeGroup) {
    modeGroup.addEventListener('click', (e) => {
      if (!e.target.classList.contains('mode-btn')) return;
      document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      currentMode = e.target.dataset.mode;
      addLog('info', `--- Mode: ${currentMode} ---`);
    });
  }

  // Modal: close on outside click
  const modal = document.getElementById('challengeModal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeChallengeModal();
    });
  }

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !isProcessing && pendingOrders.length > 0) {
      e.preventDefault();
      runProcessing();
    }
    if (e.key === 'Escape') {
      closeChallengeModal();
    }
  });

  // Event Bus: order completed — update UI only (logging handled by zone)
  bus.on('order:completed', (data) => {
    const { zone } = data;
    processedTotal++;
    updateUI();
  });

  // Event Bus: order failed — update UI only (logging handled by zone)
  bus.on('order:failed', (data) => {
    const { zone } = data;
    updateUI();
  });

  // Init
  initInventory();
  updateUI();
  updateInventoryTable();
  setInterval(updateClock, 1000);
  updateClock();

  // Run initial replication after 1s
  setTimeout(runReplication, 1000);

  addLog('info', '=== System ready. Event Bus connected. 4 Zone Workers online ===');
  addLog('info', '=== Distributed Database initialized. Replication engine active ===');
});
