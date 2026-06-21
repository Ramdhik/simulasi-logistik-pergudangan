// ═══════════════════════════════════════════════════════════
// MESSAGE BROKER — Pub/Sub Communication Bus
// Konsep: Kafka / RabbitMQ — asynchronous message passing
// Setiap service publish/subscribe lewat EventBus ini
// ═══════════════════════════════════════════════════════════

class EventBus {
  constructor() {
    this.listeners = {};       // event → [callback]
    this.messageQueue = [];    // pending messages (simulate network)
    this.latencyMs = 5;        // simulated network latency
  }
  on(event, callback) {
    (this.listeners[event] = this.listeners[event] || []).push(callback);
  }
  emit(event, data) {
    // Simulate network latency before delivering
    setTimeout(() => {
      (this.listeners[event] || []).forEach(cb => cb(data));
    }, this.latencyMs);
  }
}

const bus = new EventBus();
