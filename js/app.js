// ═══════════════════════════════════════════════════════════
// ORCHESTRATOR — Boot Sequence & Cross-Cutting Utilities
// Konsep: Service Orchestration — Wiring semua komponen
// ═══════════════════════════════════════════════════════════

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

// ——— Modal: Analisis Tantangan ———
function openChallengeModal() {
  document.getElementById('challengeModal').classList.add('open');
}

function closeChallengeModal() {
  document.getElementById('challengeModal').classList.remove('open');
}

// ——— Boot Sequence ———
document.addEventListener('DOMContentLoaded', () => {

  // Mode buttons
  const modeGroup = document.getElementById('modeGroup');
  if (modeGroup) {
    modeGroup.addEventListener('click', (e) => {
      if (!e.target.classList.contains('mode-btn')) return;
      document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      currentMode = e.target.dataset.mode;
      addLog('info', `Mode switched to: ${currentMode}`);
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
      runProcessing();
    }
    if (e.key === 'Escape') {
      closeChallengeModal();
    }
  });

  // Event Bus: real-time logging
  bus.on('order:completed', (data) => {
    const { order, zone } = data;
    addLog('success', `\u2713 #${order.id} ${order.product} x${order.qty} completed by ${zone}`);
    processedTotal++;
    updateUI();
  });

  bus.on('order:failed', (data) => {
    const { order, reason, zone } = data;
    addLog('error', `\u2717 #${order.id} ${order.product} x${order.qty} FAILED (${zone || 'unknown'}): ${reason}`);
  });

  // Init
  initInventory();
  updateUI();
  updateInventoryTable();
  setInterval(updateClock, 1000);
  updateClock();

  // Run initial replication after 1s
  setTimeout(runReplication, 1000);

  addLog('info', 'System ready. Event Bus connected. 4 Zone Workers online.');
  addLog('info', 'Distributed Database initialized. Replication engine active.');
});
