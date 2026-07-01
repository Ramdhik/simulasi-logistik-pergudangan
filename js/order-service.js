// =============================================================
// ORDER SERVICE — Order Generator + Round-Robin Load Balancer
// Konsep: Message Queue (Order Queue) + Load Balancing
// Order otomatis terdistribusi ke zone secara round-robin
// =============================================================

let orderIdCounter = 0;
let pendingOrders = [];

function generateOrders(count) {
  if (isProcessing) return;
  for (let i = 0; i < count; i++) {
    const product = PRODUCTS[Math.floor(Math.random() * PRODUCTS.length)];
    const qty = Math.floor(Math.random() * 5) + 1;
    const zone = ZONES[orderIdCounter % ZONES.length];
    pendingOrders.push({ id: ++orderIdCounter, product, qty, zone });
  }
  updateUI();
  addLog('info', `=== Generated ${count} orders | Queue: ${pendingOrders.length} ===`);
}

function generateCustomOrders() {
  if (isProcessing) return;
  const input = document.getElementById('customOrderQty');
  const count = parseInt(input.value) || 20;
  if (count < 1) return;
  if (count > 500) {
    addLog('error', 'Max 500 orders per batch');
    return;
  }
  generateOrders(count);
}

function clearOrders() {
  if (isProcessing) return;
  pendingOrders = [];
  updateUI();
  addLog('info', '=== Order queue cleared ===');
}
