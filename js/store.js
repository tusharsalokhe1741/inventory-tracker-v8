import { createEmptyState, createSeedState } from './seed.js';

const STORAGE_KEY = 'stockflow_state_v2';
let applyingRemoteState = false;

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && Array.isArray(parsed.products) && parsed.settings) return parsed;
    }
  } catch (error) {
    console.warn('Could not read saved StockFlow data. Demo data will load.', error);
  }
  return createSeedState();
}

export let state = loadState();

export function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  window.dispatchEvent(new CustomEvent('stockflow:state-changed'));
  if (!applyingRemoteState && typeof window.__stockflowFirebaseSave === 'function') {
    window.__stockflowFirebaseSave(state);
  }
}

export function replaceState(nextState, { remote = false } = {}) {
  applyingRemoteState = remote;
  state = nextState;
  saveState();
  applyingRemoteState = false;
  window.dispatchEvent(new CustomEvent('stockflow:rerender'));
}

export function resetDemoData() {
  replaceState(createSeedState());
}

export function clearAllData() {
  replaceState(createEmptyState());
}

export function nextId(kind) {
  const id = state.next[kind] || 1;
  state.next[kind] = id + 1;
  return id;
}

export const productById = id => state.products.find(item => item.id === Number(id));
export const supplierById = id => state.suppliers.find(item => item.id === Number(id));
export const warehouseById = id => state.warehouses.find(item => item.id === Number(id));
export const purchaseById = id => state.purchases.find(item => item.id === Number(id));
export const saleById = id => state.sales.find(item => item.id === Number(id));

export function inventoryRecord(productId, warehouseId, create = false) {
  let record = state.inventory.find(item =>
    item.productId === Number(productId) && item.warehouseId === Number(warehouseId)
  );
  if (!record && create) {
    const product = productById(productId);
    record = {
      productId: Number(productId),
      warehouseId: Number(warehouseId),
      qty: 0,
      wac: product?.purchasePrice || 0
    };
    state.inventory.push(record);
  }
  return record;
}

export function stockOf(productId, warehouseId = null) {
  return state.inventory
    .filter(item => item.productId === Number(productId) && (warehouseId === null || item.warehouseId === Number(warehouseId)))
    .reduce((sum, item) => sum + item.qty, 0);
}

export function totalStockQuantity() {
  return state.inventory.reduce((sum, item) => sum + item.qty, 0);
}

export function inventoryValue(warehouseId = null) {
  return state.inventory
    .filter(item => warehouseId === null || item.warehouseId === Number(warehouseId))
    .reduce((sum, item) => sum + item.qty * item.wac, 0);
}

export function stockStatus(product) {
  const qty = stockOf(product.id);
  if (qty <= 0) return 'out';
  if (qty <= product.minStock) return 'low';
  return 'healthy';
}

export function lowStockProducts() {
  return state.products.filter(product => product.status === 'active' && stockStatus(product) === 'low');
}

export function outOfStockProducts() {
  return state.products.filter(product => product.status === 'active' && stockStatus(product) === 'out');
}

export function addActivity(event, detail = '') {
  state.activity.unshift({
    id: nextId('activity'),
    event,
    detail,
    createdAt: new Date().toISOString()
  });
  state.activity = state.activity.slice(0, 500);
}

export function addNotification(kind, title, body, refType = '', refId = null) {
  const duplicate = state.notifications.some(item =>
    !item.isRead && item.kind === kind && item.title === title && item.refId === refId
  );
  if (duplicate) return;
  state.notifications.unshift({
    id: nextId('notification'), kind, title, body, refType, refId,
    isRead: false, createdAt: new Date().toISOString()
  });
}

export function checkStockAlert(productId) {
  if (!state.settings.lowStockAlerts) return;
  const product = productById(productId);
  if (!product || product.status !== 'active') return;
  const qty = stockOf(productId);
  if (qty <= 0) {
    addNotification('out', `Out of stock: ${product.name}`, `${product.sku} has reached zero stock.`, 'product', product.id);
  } else if (qty <= product.minStock) {
    addNotification('low', `Low stock: ${product.name}`, `${product.sku} has ${qty} ${product.unit} left. Minimum level is ${product.minStock}.`, 'product', product.id);
  }
}

function applyMovement({ productId, warehouseId, type, delta, unitCost = 0, reference = '', reason = '' }) {
  const product = productById(productId);
  const warehouse = warehouseById(warehouseId);
  if (!product) throw new Error('Product not found.');
  if (!warehouse) throw new Error('Warehouse not found.');
  if (!Number.isFinite(delta) || delta === 0) throw new Error('Quantity must not be zero.');

  const record = inventoryRecord(productId, warehouseId, true);
  const before = record.qty;
  const after = before + delta;
  if (after < 0) {
    throw new Error(`Only ${before} ${product.unit} available in ${warehouse.name}. Stock cannot become negative.`);
  }

  if (delta > 0 && unitCost > 0) {
    record.wac = before > 0
      ? Math.round(((before * record.wac) + (delta * unitCost)) / after)
      : unitCost;
  }
  record.qty = after;

  const movement = {
    id: nextId('movement'),
    productId: Number(productId),
    warehouseId: Number(warehouseId),
    type,
    qty: Math.abs(delta),
    before,
    after,
    unitCost: unitCost || record.wac,
    reference,
    reason,
    createdAt: new Date().toISOString()
  };
  state.movements.unshift(movement);
  return movement;
}

export function stockOperation({ type, productId, warehouseId, qty, physicalQty, unitCost, reference, reason }) {
  const product = productById(productId);
  if (!product) throw new Error('Select a valid product.');
  let delta;
  let movementType;
  if (type === 'in') {
    delta = Number(qty);
    movementType = 'stock_in';
  } else if (type === 'out') {
    delta = -Number(qty);
    movementType = 'stock_out';
  } else if (type === 'adjust') {
    const current = stockOf(productId, warehouseId);
    delta = Number(physicalQty) - current;
    movementType = 'adjustment';
    if (delta === 0) throw new Error('Physical stock is same as system stock. No adjustment needed.');
  } else {
    throw new Error('Invalid stock operation.');
  }
  if ((type === 'in' || type === 'out') && (!Number.isInteger(delta) || Math.abs(delta) <= 0)) {
    throw new Error('Enter a valid whole quantity.');
  }
  const movement = applyMovement({
    productId, warehouseId, type: movementType, delta,
    unitCost: Number(unitCost || product.purchasePrice),
    reference: reference || `STK-${Date.now().toString().slice(-6)}`,
    reason: reason || movementType.replaceAll('_', ' ')
  });
  addActivity(
    type === 'in' ? 'Stock received' : type === 'out' ? 'Stock issued' : 'Inventory adjusted',
    `${product.name}: ${movement.before} to ${movement.after} in ${warehouseById(warehouseId)?.name || 'warehouse'}`
  );
  if (type === 'adjust') {
    addNotification('info', `Inventory adjusted: ${product.name}`, reason || 'Physical stock correction recorded.', 'product', product.id);
  }
  checkStockAlert(productId);
  saveState();
  return movement;
}

export function receivePurchase(purchaseId, warehouseId, lines) {
  const purchase = purchaseById(purchaseId);
  if (!purchase) throw new Error('Purchase order not found.');
  if (['received', 'cancelled'].includes(purchase.status)) throw new Error('This purchase cannot be received.');

  const validLines = lines
    .map(line => ({ item: purchase.items.find(item => item.id === Number(line.itemId)), qty: Number(line.qty) }))
    .filter(line => line.item && line.qty > 0);
  if (!validLines.length) throw new Error('Enter received quantity for at least one product.');

  for (const { item, qty } of validLines) {
    const remaining = item.qty - item.receivedQty;
    if (!Number.isInteger(qty) || qty > remaining) {
      throw new Error(`${productById(item.productId)?.name || 'Product'}: only ${remaining} remaining to receive.`);
    }
  }

  for (const { item, qty } of validLines) {
    applyMovement({
      productId: item.productId,
      warehouseId,
      type: 'purchase_in',
      delta: qty,
      unitCost: item.unitPrice,
      reference: `PO-${purchase.id}`,
      reason: 'Purchase received'
    });
    item.receivedQty += qty;
    checkStockAlert(item.productId);
  }

  const fullyReceived = purchase.items.every(item => item.receivedQty >= item.qty);
  purchase.status = fullyReceived ? 'received' : 'partially_received';
  addActivity('Purchase received', `PO-${purchase.id} is now ${purchase.status.replaceAll('_', ' ')}`);
  addNotification('success', `Stock received: PO-${purchase.id}`, `Purchase is now ${purchase.status.replaceAll('_', ' ')}.`, 'purchase', purchase.id);
  saveState();
  return purchase;
}

export function fulfillSale(saleId) {
  const sale = saleById(saleId);
  if (!sale) throw new Error('Sales order not found.');
  if (sale.status === 'fulfilled') throw new Error('This order is already fulfilled.');
  if (sale.status === 'cancelled') throw new Error('Cancelled order cannot be fulfilled.');
  if (!sale.warehouseId) throw new Error('Select a warehouse for this order.');

  const required = new Map();
  sale.items.forEach(item => required.set(item.productId, (required.get(item.productId) || 0) + item.qty));
  for (const [productId, qty] of required.entries()) {
    const available = stockOf(productId, sale.warehouseId);
    if (available < qty) {
      const product = productById(productId);
      throw new Error(`${product?.name || 'Product'}: need ${qty}, only ${available} available in selected warehouse.`);
    }
  }

  for (const item of sale.items) {
    const record = inventoryRecord(item.productId, sale.warehouseId, true);
    applyMovement({
      productId: item.productId,
      warehouseId: sale.warehouseId,
      type: 'sale_out',
      delta: -item.qty,
      unitCost: record.wac,
      reference: `SO-${sale.id}`,
      reason: `Sale to ${sale.customerName}`
    });
    checkStockAlert(item.productId);
  }
  sale.status = 'fulfilled';
  addActivity('Sales order fulfilled', `SO-${sale.id} for ${sale.customerName}`);
  saveState();
  return sale;
}

export function transferStock({ productId, fromId, toId, qty, notes }) {
  if (Number(fromId) === Number(toId)) throw new Error('Source and destination warehouse must be different.');
  const quantity = Number(qty);
  if (!Number.isInteger(quantity) || quantity <= 0) throw new Error('Enter a valid whole quantity.');
  const source = inventoryRecord(productId, fromId, true);
  if (source.qty < quantity) {
    throw new Error(`Only ${source.qty} available in ${warehouseById(fromId)?.name || 'source warehouse'}.`);
  }
  const unitCost = source.wac;
  const reference = `TRF-${state.next.transfer}`;
  applyMovement({
    productId, warehouseId: fromId, type: 'transfer_out', delta: -quantity,
    unitCost, reference, reason: notes || 'Warehouse transfer'
  });
  try {
    applyMovement({
      productId, warehouseId: toId, type: 'transfer_in', delta: quantity,
      unitCost, reference, reason: notes || 'Warehouse transfer'
    });
  } catch (error) {
    applyMovement({
      productId, warehouseId: fromId, type: 'adjustment', delta: quantity,
      unitCost, reference, reason: 'Transfer rollback'
    });
    throw error;
  }
  const transfer = {
    id: nextId('transfer'), productId: Number(productId), fromId: Number(fromId),
    toId: Number(toId), qty: quantity, notes: notes || '', status: 'completed',
    createdAt: new Date().toISOString()
  };
  state.transfers.unshift(transfer);
  addActivity('Warehouse transfer completed', `${productById(productId)?.name}: ${quantity} units`);
  addNotification('success', 'Warehouse transfer completed', `${productById(productId)?.name}: ${quantity} units transferred.`, 'warehouse', Number(toId));
  checkStockAlert(productId);
  saveState();
  return transfer;
}

export function orderTotals(items, discount = 0) {
  const subtotal = items.reduce((sum, item) => sum + Number(item.qty) * Number(item.unitPrice), 0);
  const taxable = Math.max(0, subtotal - Number(discount || 0));
  const tax = Math.round(taxable * Number(state.settings.taxRate || 0) / 100);
  return { subtotal, tax, total: taxable + tax };
}

export function hasProductHistory(productId) {
  return state.movements.some(item => item.productId === Number(productId)) ||
    state.purchases.some(order => order.items.some(item => item.productId === Number(productId))) ||
    state.sales.some(order => order.items.some(item => item.productId === Number(productId)));
}
