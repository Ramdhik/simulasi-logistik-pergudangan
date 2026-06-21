// ═══════════════════════════════════════════════════════════
// WORKER NODE — Zone Worker with Fault Tolerance
// Konsep: Retry + Exponential Backoff, Re-route, Circuit Breaker
// Tiap zone adalah node worker yang independen
// ═══════════════════════════════════════════════════════════

class ZoneWorker {
  constructor(name) {
    this.name = name;
    this.processedCount = 0;
    this.failedCount = 0;
    this.retryCount = 0;
    this.active = true;

    // Listen for orders assigned to this zone
    bus.on(`order:assign:${name}`, (order) => this.handleOrder(order));

    // Listen for replication sync
    bus.on('replication:sync', (data) => this.handleReplication(data));
  }

  async handleOrder(order) {
    if (!this.active) {
      bus.emit('order:failed', { order, reason: `Zone ${this.name} is down` });
      return;
    }
    try {
      addLog('info', `[${this.name}] Received order #${order.id}: ${order.product} x${order.qty}`);
      const result = await this.processOrder(order);
      if (result.success) {
        this.processedCount++;
        bus.emit('order:completed', { order, result, zone: this.name });
      } else {
        this.failedCount++;
        bus.emit('order:failed', { order, reason: result.reason, zone: this.name });
      }
    } catch (err) {
      this.failedCount++;
      bus.emit('order:failed', { order, reason: err.message, zone: this.name });
    }
  }

  async processOrder(order) {
    // ——— Step 1: Check Inventory ———
    await sleep(rand(10, 30));
    const currentStock = zoneInventory[this.name][order.product] || 0;
    if (currentStock < order.qty) {
      // Try to find stock in other zones (distributed database lookup)
      let found = null;
      for (const z of ZONES) {
        if (z === this.name) continue;
        if ((zoneInventory[z][order.product] || 0) >= order.qty) {
          found = z;
          break;
        }
      }
      if (!found) {
        // Fault tolerance: retry with exponential backoff
        const retried = await this.retryWithBackoff(order, 3);
        if (!retried) {
          return { success: false, reason: 'Insufficient stock in all zones' };
        }
        return { success: true, steps: ['check','pick','pack','ship'] };
      }
      // Re-route: deduct from other zone
      zoneInventory[found][order.product] -= order.qty;
      zoneVersion[found][order.product]++;
      addLog('info', `[${this.name}] Re-routed to ${found} for ${order.product} x${order.qty}`);
    } else {
      zoneInventory[this.name][order.product] -= order.qty;
      zoneVersion[this.name][order.product]++;
    }

    // ——— Step 2: Pick ———
    await sleep(rand(15, 40));
    // ——— Step 3: Pack ———
    await sleep(rand(10, 30));
    // ——— Step 4: Ship ———
    await sleep(rand(5, 20));

    return { success: true, steps: ['check','pick','pack','ship'] };
  }

  async retryWithBackoff(order, maxRetries) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      const delay = Math.pow(2, attempt) * 15; // 30, 60, 120 ms
      await sleep(delay);
      this.retryCount++;
      addLog('info', `[${this.name}] Retry #${attempt} for order #${order.id} (delay ${delay}ms)`);
      // Re-check all zones after delay (simulate inventory replenishment)
      for (const z of ZONES) {
        if ((zoneInventory[z][order.product] || 0) >= order.qty) {
          zoneInventory[z][order.product] -= order.qty;
          zoneVersion[z][order.product]++;
          return true;
        }
      }
    }
    return false;
  }

  handleReplication(data) {
    // Merge replicated inventory data from other zone
    const { from, inventory, version } = data;
    if (from === this.name) return;
    for (const prod of PRODUCTS) {
      // Version-based conflict resolution: last-write-wins
      if ((version[prod] || 0) > (zoneVersion[this.name][prod] || 0)) {
        zoneInventory[this.name][prod] = inventory[prod];
        zoneVersion[this.name][prod] = version[prod];
      }
    }
  }
}

const zones = {};
ZONES.forEach(z => { zones[z] = new ZoneWorker(z); });
