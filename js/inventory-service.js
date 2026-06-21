// ═══════════════════════════════════════════════════════════
// DISTRIBUTED DATABASE — Per-Zone Inventory Shards
// Konsep: Database sharding + optimistic locking (version)
// Setiap zone punya data inventory lokal sendiri
// ═══════════════════════════════════════════════════════════

const PRODUCTS = ['Laptop','Monitor','Keyboard','Mouse','Headset','Charger','SSD 1TB','RAM 16GB','Webcam','Cable USB-C'];
const ZONES = ['Zone A','Zone B','Zone C','Zone D'];
const ZONE_COLORS = { 'Zone A': 'fill-a', 'Zone B': 'fill-b', 'Zone C': 'fill-c', 'Zone D': 'fill-d' };
const ZONE_BORDERS = { 'Zone A': 'border-a', 'Zone B': 'border-b', 'Zone C': 'border-c', 'Zone D': 'border-d' };

let zoneInventory = {};           // { 'Zone A': { Laptop: 100, ... }, ... }
let zoneVersion = {};             // version per item per zone (optimistic locking)

function initInventory() {
  ZONES.forEach(z => {
    zoneInventory[z] = {};
    zoneVersion[z] = {};
    PRODUCTS.forEach(p => {
      zoneInventory[z][p] = Math.floor(Math.random() * 80) + 40; // 40-119
      zoneVersion[z][p] = 0;
    });
  });
}
