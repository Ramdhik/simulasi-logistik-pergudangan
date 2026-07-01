// =============================================================
// WORKER NODE — Zone Worker with Fault Tolerance
// Konsep: Retry + Exponential Backoff, Re-route, Circuit Breaker
// Tiap zone adalah node worker yang independen
// =============================================================

class ZoneWorker {
  constructor(name) {
    this.name = name;
    this.processedCount = 0;
    this.failedCount = 0;
    this.retryCount = 0;
    this.active = true;

    bus.on(`order:assign:${name}`, (order) => this.handleOrder(order));

    bus.on('replication:sync', (data) => this.handleReplication(data));
  }

  async handleOrder(order) {
    if (!this.active) {
      this.failedCount++;
      bus.emit('order:failed', { order, reason: `Zone ${this.name} is offline`, zone: this.name });
      return;
    }
    await this.processOrder(order);
  }

  async processOrder(order) {
    const tTotalStart = performance.now();

    // ——— Active check ———
    if (!this.active) {
      this.failedCount++;
      addLog('error', `  ${this.name} | Zone OFFLINE, Order #${order.id}: ${order.product} x${order.qty} GAGAL`);
      bus.emit('order:failed', { order, reason: `Zone ${this.name} is offline`, zone: this.name });
      return { success: false, reason: `Zone ${this.name} is offline` };
    }

    addLog('info', `  ${this.name} | Order #${order.id}: ${order.product} x${order.qty}`);

    // ——— Step 1: Check Inventory ———
    const t1 = performance.now();
    await sleep(rand(10, 30));
    const currentStock = zoneInventory[this.name][order.product] || 0;
    const t1Ms = (performance.now() - t1).toFixed(0);
    addLog('info', `    ${this.name} | Check stok: ${order.product} (${currentStock} tersedia, butuh ${order.qty}) [${t1Ms}ms]`);

    if (currentStock < order.qty) {
      addLog('info', `    ${this.name} | Stok tidak cukup, mencari di zone lain...`);

      let found = null;
      for (const z of ZONES) {
        if (z === this.name) continue;
        if ((zoneInventory[z][order.product] || 0) >= order.qty) {
          found = z;
          break;
        }
      }

      if (!found) {
        addLog('error', `    ${this.name} | ${order.product} tidak tersedia di semua zone`);
        const retried = await this.retryWithBackoff(order, 3);
        if (!retried) {
          this.failedCount++;
          const total = (performance.now() - tTotalStart).toFixed(0);
          addLog('error', `    ${this.name} | Order #${order.id} GAGAL: stok habis di semua zone [total: ${total}ms]`);
          bus.emit('order:failed', { order, reason: 'Insufficient stock in all zones', zone: this.name });
          return { success: false, reason: 'Insufficient stock in all zones' };
        }
        this.processedCount++;
        const total = (performance.now() - tTotalStart).toFixed(0);
        addLog('success', `    ${this.name} | Order #${order.id} selesai (setelah retry) [total: ${total}ms]`);
        bus.emit('order:completed', { order, zone: this.name });
        return { success: true, steps: ['check','pick','pack','ship'] };
      }

      zoneInventory[found][order.product] -= order.qty;
      zoneVersion[found][order.product]++;
      addLog('info', `    ${this.name} | Re-route ke ${found} (stok: ${zoneInventory[found][order.product] + order.qty} -> ${zoneInventory[found][order.product]})`);
    } else {
      zoneInventory[this.name][order.product] -= order.qty;
      zoneVersion[this.name][order.product]++;
      addLog('info', `    ${this.name} | Stok ${order.product}: ${currentStock} -> ${zoneInventory[this.name][order.product]}`);
    }

    // ——— Step 2: Pick ———
    const t2 = performance.now();
    await sleep(rand(15, 40));
    const t2Ms = (performance.now() - t2).toFixed(0);
    addLog('info', `    ${this.name} | Pick: ${order.product} x${order.qty} [${t2Ms}ms]`);

    // ——— Step 3: Pack ———
    const t3 = performance.now();
    await sleep(rand(10, 30));
    const t3Ms = (performance.now() - t3).toFixed(0);
    addLog('info', `    ${this.name} | Pack: ${order.product} x${order.qty} [${t3Ms}ms]`);

    // ——— Step 4: Ship ———
    const t4 = performance.now();
    await sleep(rand(5, 20));
    const t4Ms = (performance.now() - t4).toFixed(0);
    addLog('info', `    ${this.name} | Ship: ${order.product} x${order.qty} [${t4Ms}ms]`);

    this.processedCount++;
    const totalMs = (performance.now() - tTotalStart).toFixed(0);
    addLog('success', `    ${this.name} | Order #${order.id} selesai [total: ${totalMs}ms]`);
    bus.emit('order:completed', { order, zone: this.name });

    return { success: true, steps: ['check','pick','pack','ship'] };
  }

  async retryWithBackoff(order, maxRetries) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      const delay = Math.pow(2, attempt) * 15;
      await sleep(delay);
      this.retryCount++;
      addLog('info', `    ${this.name} | Retry #${attempt}/${maxRetries} (delay ${delay}ms), mencari ulang di semua zone...`);
      for (const z of ZONES) {
        if ((zoneInventory[z][order.product] || 0) >= order.qty) {
          zoneInventory[z][order.product] -= order.qty;
          zoneVersion[z][order.product]++;
          addLog('info', `    ${this.name} | Retry berhasil: ${order.product} ditemukan di ${z} (stok: ${zoneInventory[z][order.product] + order.qty} -> ${zoneInventory[z][order.product]})`);
          return true;
        }
      }
    }
    addLog('error', `    ${this.name} | Retry gagal setelah ${maxRetries}x percobaan`);
    return false;
  }

  handleReplication(data) {
    const { from, inventory, version } = data;
    if (from === this.name) return;
    for (const prod of PRODUCTS) {
      if ((version[prod] || 0) > (zoneVersion[this.name][prod] || 0)) {
        zoneInventory[this.name][prod] = inventory[prod];
        zoneVersion[this.name][prod] = version[prod];
      }
    }
  }
}

const zones = {};
ZONES.forEach(z => { zones[z] = new ZoneWorker(z); });
