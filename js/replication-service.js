// ═══════════════════════════════════════════════════════════
// REPLICATION SERVICE — Distributed Database Sync
// Konsep: Eventual Consistency + Conflict Resolution (LWW)
// Sinkronisasi inventory antar zone secara periodik
// ═══════════════════════════════════════════════════════════

let replicationLog = [];
let replicationCount = 0;

async function runReplication() {
  addLog('info', '━━━ REPLICATION SYNC ━━━');
  for (const sourceZone of ZONES) {
    const data = {
      from: sourceZone,
      inventory: { ...zoneInventory[sourceZone] },
      version: { ...zoneVersion[sourceZone] }
    };
    // Broadcast to all other zones
    bus.emit('replication:sync', data);
    await sleep(10);
  }
  replicationCount++;
  addLog('success', `Replication complete — All zones synced (#${replicationCount})`);
  document.getElementById('repCount').textContent = replicationCount;
  updateInventoryTable();
}

// Start auto-replication every 15 seconds (simulated)
setInterval(() => {
  if (!isProcessing) runReplication();
}, 15000);
