import {
  state, productById, supplierById, warehouseById, purchaseById, saleById,
  stockOf, totalStockQuantity, inventoryValue, lowStockProducts, outOfStockProducts
} from './store.js';
import { badge, stockBadge, emptyState, pageHead, statCard, barChart, donutChart, productThumb, options } from './ui.js';
import { esc, money, fmtDate, fmtDateTime } from './utils.js';
import { isFirebaseConfigured } from './firebase-config.js';

export const filters = {
  dashboardMonths: 6,
  products: { search:'', category:'', status:'', stock:'', sort:'name', page:1 },
  stock: { search:'', type:'', warehouse:'', page:1 },
  purchases: { search:'', status:'' },
  sales: { search:'', status:'', payment:'' },
  suppliers: { search:'', status:'' },
  warehouses: { search:'' },
  reports: { type:'stock', from:'', to:'' }
};

let currentReportRows = [];
export const getCurrentReportRows = () => currentReportRows;

const m = value => money(value, state.settings.currency);
const productName = id => productById(id)?.name || 'Deleted product';
const supplierName = id => supplierById(id)?.name || '-';
const warehouseName = id => warehouseById(id)?.name || '-';
const orderSubtotal = order => order.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
const includes = (value, search) => String(value || '').toLowerCase().includes(search.trim().toLowerCase());

function table(headers, rows, emptyTitle = 'No records found', emptyMessage = 'Try changing filters or add a new record.') {
  if (!rows.length) return emptyState(emptyTitle, emptyMessage);
  return `<div class="table-wrap"><table>
    <thead><tr>${headers.map(header => `<th>${esc(header)}</th>`).join('')}</tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table></div>`;
}

function pagination(action, page, totalPages, totalItems) {
  if (totalPages <= 1) return `<div class="pagination"><span>${totalItems} records</span></div>`;
  return `<div class="pagination">
    <button class="btn small" data-action="${action}" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>← Previous</button>
    <span>Page ${page} of ${totalPages} · ${totalItems} records</span>
    <button class="btn small" data-action="${action}" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>Next →</button>
  </div>`;
}

function monthlySeries(months) {
  const now = new Date();
  return Array.from({ length: months }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (months - 1 - index), 1);
    const sameMonth = value => {
      const itemDate = new Date(value);
      return itemDate.getFullYear() === date.getFullYear() && itemDate.getMonth() === date.getMonth();
    };
    return {
      label: date.toLocaleDateString('en-IN', { month: 'short' }),
      purchase: state.purchases.filter(order => order.status !== 'cancelled' && sameMonth(order.createdAt)).reduce((sum, order) => sum + order.total, 0),
      sales: state.sales.filter(order => order.status !== 'cancelled' && sameMonth(order.createdAt)).reduce((sum, order) => sum + order.total, 0)
    };
  });
}

function categoryValues() {
  const totals = new Map();
  state.inventory.forEach(record => {
    const product = productById(record.productId);
    if (!product) return;
    totals.set(product.category, (totals.get(product.category) || 0) + record.qty * record.wac);
  });
  return [...totals.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

function soldQuantities() {
  const totals = new Map();
  state.sales.filter(sale => sale.status === 'fulfilled').forEach(sale => {
    sale.items.forEach(item => totals.set(item.productId, (totals.get(item.productId) || 0) + item.qty));
  });
  return totals;
}

function dashboardPage() {
  const low = lowStockProducts();
  const out = outOfStockProducts();
  const sold = soldQuantities();
  const top = [...sold.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const activeProducts = state.products.filter(product => product.status === 'active');
  const categories = new Set(activeProducts.map(product => product.category).filter(Boolean));
  const alertCount = low.length + out.length;
  return `
    <section class="dashboard-hero">
      <span class="hero-eyebrow">Products · Stock · Purchases · Sales</span>
      <h2>Stock worth tracking.</h2>
      <p>${esc(state.settings.businessName || 'Your business')} inventory, purchases, sales and warehouse stock in one calm workspace. Every movement is recorded, every alert is visible.</p>
      <button class="hero-search" type="button" data-action="open-search">
        <span class="hero-search-icon" data-icon="search" aria-hidden="true"></span>
        <span>Search products, SKU, suppliers, orders...</span>
        <strong>Search</strong>
      </button>
      <div class="hero-chips">
        <span>Quick:</span>
        <button type="button" data-action="open-search" data-query="low"><span class="chip-icon" data-icon="alert"></span>Low stock</button>
        <button type="button" data-nav="products"><span class="chip-icon" data-icon="box"></span>Products</button>
        <button type="button" data-nav="purchases"><span class="chip-icon" data-icon="download"></span>Purchases</button>
        <button type="button" data-nav="sales"><span class="chip-icon" data-icon="trending"></span>Sales</button>
        <button type="button" data-nav="reports"><span class="chip-icon" data-icon="chart"></span>Reports</button>
      </div>
      <div class="hero-stats">
        <div><strong>${activeProducts.length}</strong><span>Products</span></div>
        <div><strong>${categories.size}</strong><span>Categories</span></div>
        <div><strong>${state.warehouses.filter(warehouse => warehouse.status === 'active').length}</strong><span>Warehouses</span></div>
        <div><strong>${alertCount}</strong><span>Alerts</span></div>
      </div>
      <div class="hero-live"><i></i>${isFirebaseConfigured ? 'Live server connected, stock updates sync for your business.' : 'Local workspace connected, your stock data saves in this browser.'}</div>
    </section>
    <div class="dashboard-actions">
      <h3>Business overview</h3>
      <div class="actions">
        <select class="input" style="width:auto" data-filter="dashboardMonths" aria-label="Chart range">
          <option value="3" ${filters.dashboardMonths === 3 ? 'selected' : ''}>Last 3 months</option>
          <option value="6" ${filters.dashboardMonths === 6 ? 'selected' : ''}>Last 6 months</option>
          <option value="12" ${filters.dashboardMonths === 12 ? 'selected' : ''}>Last 12 months</option>
        </select>
        <button class="btn" data-action="stock-in">+ Stock In</button>
        <button class="btn primary" data-action="add-sale">+ New Sale</button>
      </div>
    </div>
    <section class="grid stats-grid">
      ${statCard({ label:'Total Products', value:state.products.filter(p => p.status === 'active').length, hint:'Active catalogue items', icon:'◈', nav:'products' })}
      ${statCard({ label:'Total Stock', value:totalStockQuantity().toLocaleString('en-IN'), hint:'Units in all warehouses', icon:'▤', nav:'stock' })}
      ${statCard({ label:'Inventory Value', value:m(inventoryValue()), hint:'Weighted average cost', icon:'₹', nav:'reports' })}
      ${statCard({ label:'Low Stock', value:low.length, hint:'At or below minimum level', icon:'!', nav:'products' })}
      ${statCard({ label:'Out of Stock', value:out.length, hint:'Needs immediate purchase', icon:'×', nav:'purchases' })}
      ${statCard({ label:'Suppliers', value:state.suppliers.filter(s => s.status === 'active').length, hint:'Active suppliers', icon:'◎', nav:'suppliers' })}
    </section>
    <section class="grid dashboard-grid">
      <article class="card">
        <h3>Purchase vs Sales</h3><p class="sub">Monthly order value. Cancelled orders are excluded.</p>
        ${barChart(monthlySeries(Number(filters.dashboardMonths)))}
      </article>
      <article class="card">
        <h3>Category Inventory</h3><p class="sub">Current stock value by product category.</p>
        ${donutChart(categoryValues())}
      </article>
    </section>
    <section class="grid three-grid" style="margin-top:16px">
      <article class="card"><h3>Top-Selling Products</h3><p class="sub">Fulfilled sales quantity.</p>
        <div class="list">${top.length ? top.map(([id, qty]) => `<div class="list-row"><span><strong>${esc(productName(id))}</strong><small>${esc(productById(id)?.sku || '')}</small></span>${badge(`${qty} sold`)}</div>`).join('') : emptyState('No fulfilled sales yet','Fulfil a sales order to see top products.')}</div>
      </article>
      <article class="card"><h3>Low Stock Attention</h3><p class="sub">Products that need reordering.</p>
        <div class="list">${[...out, ...low].slice(0, 6).map(product => `<div class="list-row"><span><strong>${esc(product.name)}</strong><small>${stockOf(product.id)} ${esc(product.unit)} left · minimum ${product.minStock}</small></span>${stockBadge(product, stockOf(product.id))}</div>`).join('') || emptyState('Stock looks healthy','No low or out of stock products.')}</div>
      </article>
      <article class="card"><h3>Recent Activity</h3><p class="sub">Latest important business events.</p>
        <div class="list">${state.activity.slice(0, 6).map(item => `<div class="list-row"><span><strong>${esc(item.event)}</strong><small>${esc(item.detail)}</small></span><small>${fmtDate(item.createdAt)}</small></div>`).join('') || emptyState('No activity yet','Operations will appear here.')}</div>
      </article>
    </section>
    <section class="grid three-grid" style="margin-top:16px">
      <article class="card"><h3>Recent Stock Movements</h3><div class="list">
        ${state.movements.slice(0, 5).map(move => `<div class="list-row"><span><strong>${esc(productName(move.productId))}</strong><small>${esc(move.type.replaceAll('_',' '))} · ${esc(warehouseName(move.warehouseId))}</small></span><strong>${move.qty}</strong></div>`).join('') || emptyState('No movements','Stock operations will appear here.')}
      </div></article>
      <article class="card"><h3>Recent Purchases</h3><div class="list">
        ${state.purchases.slice(0, 5).map(order => `<button class="list-row" style="border:0;border-bottom:1px solid var(--border);background:transparent;color:var(--text);width:100%;text-align:left" data-nav="purchase-detail" data-id="${order.id}"><span><strong>PO-${order.id}</strong><small>${esc(supplierName(order.supplierId))}</small></span>${badge(order.status)}</button>`).join('') || emptyState('No purchases','Create a purchase order.')}
      </div></article>
      <article class="card"><h3>Recent Sales</h3><div class="list">
        ${state.sales.slice(0, 5).map(order => `<button class="list-row" style="border:0;border-bottom:1px solid var(--border);background:transparent;color:var(--text);width:100%;text-align:left" data-nav="sale-detail" data-id="${order.id}"><span><strong>SO-${order.id} · ${esc(order.customerName)}</strong><small>${m(order.total)} · ${esc(order.paymentStatus)}</small></span>${badge(order.status)}</button>`).join('') || emptyState('No sales','Create a sales order.')}
      </div></article>
    </section>`;
}

function productsPage() {
  const f = filters.products;
  let products = state.products.filter(product => {
    const qty = stockOf(product.id);
    const searchMatch = !f.search || [product.name, product.sku, product.barcode, product.brand, product.category, supplierName(product.supplierId)].some(value => includes(value, f.search));
    const stockMatch = !f.stock || (f.stock === 'out' ? qty <= 0 : f.stock === 'low' ? qty > 0 && qty <= product.minStock : qty > product.minStock);
    return searchMatch && (!f.category || product.category === f.category) && (!f.status || product.status === f.status) && stockMatch;
  });
  products.sort((a, b) => {
    if (f.sort === 'stock-low') return stockOf(a.id) - stockOf(b.id);
    if (f.sort === 'stock-high') return stockOf(b.id) - stockOf(a.id);
    if (f.sort === 'price-low') return a.sellingPrice - b.sellingPrice;
    if (f.sort === 'price-high') return b.sellingPrice - a.sellingPrice;
    return a.name.localeCompare(b.name);
  });
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(products.length / pageSize));
  f.page = Math.min(Math.max(1, f.page), totalPages);
  const pageProducts = products.slice((f.page - 1) * pageSize, f.page * pageSize);
  const rows = pageProducts.map(product => {
    const qty = stockOf(product.id);
    return `<tr>
      <td><div class="product-cell">${productThumb(product)}<span><strong>${esc(product.name)}</strong><small>${esc(product.brand || 'No brand')}</small></span></div></td>
      <td><strong>${esc(product.sku)}</strong><small>${esc(product.barcode || 'No barcode')}</small></td>
      <td>${esc(product.category)}<small>${esc(supplierName(product.supplierId))}</small></td>
      <td><strong>${qty} ${esc(product.unit)}</strong><small>Minimum ${product.minStock}</small></td>
      <td>${m(product.purchasePrice)}<small>Selling ${m(product.sellingPrice)}</small></td>
      <td>${stockBadge(product, qty)}<small style="margin-top:5px">${badge(product.status)}</small></td>
      <td><div class="row-actions">
        <button class="btn small" data-nav="product-detail" data-id="${product.id}">View</button>
        <button class="btn small" data-action="edit-product" data-id="${product.id}">Edit</button>
        <button class="btn small" data-action="stock-in" data-id="${product.id}">Stock In</button>
        <button class="btn small" data-action="archive-product" data-id="${product.id}">Archive</button>
        <button class="btn small danger" data-action="delete-product" data-id="${product.id}">Delete</button>
      </div></td>
    </tr>`;
  });
  return `
    ${pageHead('Products', 'Manage catalogue, SKU, barcode, category, brand, prices, minimum stock and preferred supplier.', `
      <label class="btn">Import CSV<input id="product-csv-input" type="file" accept=".csv,text/csv" hidden></label>
      <button class="btn" data-action="export-products">Export CSV</button>
      <button class="btn" data-action="add-category">+ Category</button>
      <button class="btn primary" data-action="add-product">+ Add Product</button>`)}
    <section class="card">
      <div class="toolbar">
        <input class="input search-input" data-filter="products.search" value="${esc(f.search)}" placeholder="Search name, SKU, barcode, brand or supplier...">
        <select class="input" data-filter="products.category"><option value="">All categories</option>${state.categories.map(cat => `<option ${f.category === cat.name ? 'selected' : ''}>${esc(cat.name)}</option>`).join('')}</select>
        <select class="input" data-filter="products.stock"><option value="">All stock</option><option value="healthy" ${f.stock === 'healthy' ? 'selected' : ''}>Healthy</option><option value="low" ${f.stock === 'low' ? 'selected' : ''}>Low stock</option><option value="out" ${f.stock === 'out' ? 'selected' : ''}>Out of stock</option></select>
        <select class="input" data-filter="products.status"><option value="">All status</option><option value="active" ${f.status === 'active' ? 'selected' : ''}>Active</option><option value="archived" ${f.status === 'archived' ? 'selected' : ''}>Archived</option></select>
        <select class="input" data-filter="products.sort">
          <option value="name" ${f.sort === 'name' ? 'selected' : ''}>Sort: Name</option>
          <option value="stock-low" ${f.sort === 'stock-low' ? 'selected' : ''}>Sort: Stock low first</option>
          <option value="stock-high" ${f.sort === 'stock-high' ? 'selected' : ''}>Sort: Stock high first</option>
          <option value="price-low" ${f.sort === 'price-low' ? 'selected' : ''}>Sort: Price low first</option>
          <option value="price-high" ${f.sort === 'price-high' ? 'selected' : ''}>Sort: Price high first</option>
        </select>
      </div>
      ${table(['Product','SKU / Barcode','Category / Supplier','Stock','Prices','Status','Actions'], rows, 'No products found', 'Add a product or change search and filters.')}
      ${pagination('product-page', f.page, totalPages, products.length)}
      <p class="kpi-note">CSV import columns: name, sku, category, brand, purchasePrice, sellingPrice, minStock, unit. Duplicate SKUs are skipped.</p>
    </section>
    <section class="card" style="margin-top:16px">
      <h3>Categories</h3><p class="sub">Archive a category when it is no longer used. Existing product history remains safe.</p>
      <div class="list">${state.categories.map(cat => {
        const count = state.products.filter(product => product.category === cat.name).length;
        return `<div class="list-row"><span><strong>${esc(cat.name)}</strong><small>${count} products</small></span><span>${badge(cat.archived ? 'archived' : 'active')} ${cat.archived ? '' : `<button class="btn small" data-action="archive-category" data-id="${cat.id}">Archive</button>`}</span></div>`;
      }).join('') || emptyState('No categories','Add your first category.')}</div>
    </section>`;
}

function productDetailPage(id) {
  const product = productById(id);
  if (!product) return emptyState('Product not found', 'This product may have been deleted.', '<button class="btn primary" data-nav="products">Back to Products</button>');
  const movements = state.movements.filter(move => move.productId === product.id);
  return `
    ${pageHead(product.name, `${product.sku} · ${product.category} · ${product.brand || 'No brand'}`, `
      <button class="btn" data-nav="products">← Products</button>
      <button class="btn" data-action="edit-product" data-id="${product.id}">Edit</button>
      <button class="btn" data-action="stock-in" data-id="${product.id}">Stock In</button>
      <button class="btn primary" data-action="transfer" data-id="${product.id}">Transfer</button>`)}
    <section class="detail-grid">
      <div class="detail-item"><span>Current stock</span><strong>${stockOf(product.id)} ${esc(product.unit)}</strong></div>
      <div class="detail-item"><span>Minimum stock</span><strong>${product.minStock} ${esc(product.unit)}</strong></div>
      <div class="detail-item"><span>Purchase / Selling</span><strong>${m(product.purchasePrice)} / ${m(product.sellingPrice)}</strong></div>
      <div class="detail-item"><span>Preferred supplier</span><strong>${esc(supplierName(product.supplierId))}</strong></div>
      <div class="detail-item"><span>Barcode</span><strong>${esc(product.barcode || '-')}</strong></div>
      <div class="detail-item"><span>Status</span><strong>${esc(product.status)}</strong></div>
      <div class="detail-item"><span>Created</span><strong>${fmtDate(product.createdAt)}</strong></div>
      <div class="detail-item"><span>Stock health</span><strong>${stockOf(product.id) <= 0 ? 'Out of stock' : stockOf(product.id) <= product.minStock ? 'Low stock' : 'Healthy'}</strong></div>
    </section>
    <section class="grid two-grid">
      <article class="card"><h3>Warehouse Distribution</h3><p class="sub">${esc(product.description || 'No description added.')}</p>
        <div class="list">${state.warehouses.map(warehouse => {
          const record = state.inventory.find(item => item.productId === product.id && item.warehouseId === warehouse.id);
          return `<div class="list-row"><span><strong>${esc(warehouse.name)}</strong><small>${esc(warehouse.code)} · WAC ${m(record?.wac || product.purchasePrice)}</small></span><strong>${record?.qty || 0} ${esc(product.unit)}</strong></div>`;
        }).join('')}</div>
      </article>
      <article class="card"><h3>Product Photo</h3><p class="sub">Upload or change photo from Edit Product.</p>
        ${product.image ? `<img src="${esc(product.image)}" alt="${esc(product.name)}" style="width:100%;max-height:280px;object-fit:cover;border-radius:16px;margin-top:14px">` : emptyState('No photo uploaded','Edit this product to add a photo.')}
      </article>
    </section>
    <section class="card" style="margin-top:16px"><h3>Complete Movement History</h3><p class="sub">Movement records are not edited silently. Corrections use adjustment entries.</p>
      ${table(['Date','Warehouse','Type','Quantity','Before → After','Reference','Reason'], movements.map(move => `<tr><td>${fmtDateTime(move.createdAt)}</td><td>${esc(warehouseName(move.warehouseId))}</td><td>${badge(move.type)}</td><td>${move.qty}</td><td>${move.before} → ${move.after}</td><td>${esc(move.reference || '-')}</td><td>${esc(move.reason || '-')}</td></tr>`), 'No movement history', 'Use Stock In to add opening quantity.')}
    </section>`;
}

function stockPage() {
  const f = filters.stock;
  let movements = state.movements.filter(move => {
    const product = productById(move.productId);
    return (!f.search || [product?.name, product?.sku, move.reference, move.reason].some(value => includes(value, f.search))) &&
      (!f.type || move.type === f.type) && (!f.warehouse || move.warehouseId === Number(f.warehouse));
  });
  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(movements.length / pageSize));
  f.page = Math.min(Math.max(1, f.page), totalPages);
  const pageMovements = movements.slice((f.page - 1) * pageSize, f.page * pageSize);
  return `
    ${pageHead('Stock Management', 'Every quantity change needs a reason and creates a permanent movement record.', `
      <button class="btn" data-action="transfer">Transfer Stock</button>
      <button class="btn" data-action="stock-adjust">Adjustment</button>
      <button class="btn" data-action="stock-out">Stock Out</button>
      <button class="btn primary" data-action="stock-in">+ Stock In</button>`)}
    <section class="grid three-grid" style="margin-bottom:16px">
      <article class="card"><h3>Stock In</h3><p class="sub">Receive new goods into a warehouse. Weighted average cost updates from unit cost.</p><button class="btn primary" data-action="stock-in" style="margin-top:14px">Receive Stock</button></article>
      <article class="card"><h3>Stock Out</h3><p class="sub">Issue stock for damage, internal use or another approved reason. Negative stock is blocked.</p><button class="btn" data-action="stock-out" style="margin-top:14px">Issue Stock</button></article>
      <article class="card"><h3>Adjustment</h3><p class="sub">Enter physical counted stock. Example system 100, physical 95, adjustment becomes minus 5.</p><button class="btn" data-action="stock-adjust" style="margin-top:14px">Correct Stock</button></article>
    </section>
    <section class="card">
      <h3>Stock Movement History</h3><p class="sub">Search and filter every stock in, stock out, purchase, sale, transfer and adjustment.</p>
      <div class="toolbar" style="margin-top:15px">
        <input class="input search-input" data-filter="stock.search" value="${esc(f.search)}" placeholder="Search product, SKU, reference or reason...">
        <select class="input" data-filter="stock.type"><option value="">All movement types</option>${['stock_in','stock_out','adjustment','purchase_in','sale_out','transfer_in','transfer_out'].map(type => `<option value="${type}" ${f.type === type ? 'selected' : ''}>${type.replaceAll('_',' ')}</option>`).join('')}</select>
        <select class="input" data-filter="stock.warehouse"><option value="">All warehouses</option>${state.warehouses.map(warehouse => `<option value="${warehouse.id}" ${Number(f.warehouse) === warehouse.id ? 'selected' : ''}>${esc(warehouse.name)}</option>`).join('')}</select>
      </div>
      ${table(['Movement','Product','Warehouse','Type','Qty','Before → After','Unit Cost','Reference / Reason','Date'], pageMovements.map(move => `<tr>
        <td>#${move.id}</td><td><strong>${esc(productName(move.productId))}</strong><small>${esc(productById(move.productId)?.sku || '')}</small></td>
        <td>${esc(warehouseName(move.warehouseId))}</td><td>${badge(move.type)}</td><td><strong>${move.qty}</strong></td>
        <td>${move.before} → ${move.after}</td><td>${m(move.unitCost)}</td>
        <td>${esc(move.reference || '-')}<small>${esc(move.reason || '')}</small></td><td>${fmtDateTime(move.createdAt)}</td>
      </tr>`), 'No movements found', 'Change filters or record a stock operation.')}
      ${pagination('movement-page', f.page, totalPages, movements.length)}
    </section>`;
}

function purchasesPage() {
  const f = filters.purchases;
  const purchases = state.purchases.filter(order =>
    (!f.search || [`PO-${order.id}`, supplierName(order.supplierId), order.notes].some(value => includes(value, f.search))) &&
    (!f.status || order.status === f.status)
  );
  return `
    ${pageHead('Purchases', 'Purchase order creation does not change stock. Inventory increases only when goods are received, including partial delivery.', '<button class="btn primary" data-action="add-purchase">+ Create Purchase Order</button>')}
    <section class="card">
      <div class="toolbar">
        <input class="input search-input" data-filter="purchases.search" value="${esc(f.search)}" placeholder="Search PO number or supplier...">
        <select class="input" data-filter="purchases.status"><option value="">All status</option>${['draft','ordered','partially_received','received','cancelled'].map(status => `<option value="${status}" ${f.status === status ? 'selected' : ''}>${status.replaceAll('_',' ')}</option>`).join('')}</select>
      </div>
      ${table(['Purchase','Supplier','Items','Received Progress','Expected','Total','Status','Actions'], purchases.map(order => {
        const ordered = order.items.reduce((sum, item) => sum + item.qty, 0);
        const received = order.items.reduce((sum, item) => sum + item.receivedQty, 0);
        const percent = ordered ? Math.round(received / ordered * 100) : 0;
        return `<tr><td><strong>PO-${order.id}</strong><small>${fmtDate(order.createdAt)}</small></td>
          <td>${esc(supplierName(order.supplierId))}</td><td>${order.items.length} products<small>${ordered} units ordered</small></td>
          <td><div class="progress"><i style="width:${percent}%"></i></div><small>${received}/${ordered} received · ${percent}%</small></td>
          <td>${order.expectedDate ? fmtDate(order.expectedDate) : '-'}</td><td><strong>${m(order.total)}</strong></td><td>${badge(order.status)}</td>
          <td><div class="row-actions"><button class="btn small" data-nav="purchase-detail" data-id="${order.id}">View</button>
          ${order.status === 'draft' ? `<button class="btn small" data-action="purchase-order" data-id="${order.id}">Mark Ordered</button>` : ''}
          ${['ordered','partially_received'].includes(order.status) ? `<button class="btn small primary" data-action="receive-purchase" data-id="${order.id}">Receive</button>` : ''}
          </div></td></tr>`;
      }), 'No purchase orders', 'Create your first purchase order.')}
    </section>`;
}

function purchaseDetailPage(id) {
  const order = purchaseById(id);
  if (!order) return emptyState('Purchase not found','This purchase may not exist.','<button class="btn primary" data-nav="purchases">Back to Purchases</button>');
  const subtotal = orderSubtotal(order);
  return `
    ${pageHead(`Purchase Order PO-${order.id}`, `${supplierName(order.supplierId)} · Created ${fmtDate(order.createdAt)}`, `
      <button class="btn" data-nav="purchases">← Purchases</button>
      ${order.status === 'draft' ? `<button class="btn" data-action="purchase-order" data-id="${order.id}">Mark Ordered</button>` : ''}
      ${['ordered','partially_received'].includes(order.status) ? `<button class="btn primary" data-action="receive-purchase" data-id="${order.id}">Receive Goods</button>` : ''}
      ${!['received','cancelled'].includes(order.status) ? `<button class="btn danger" data-action="purchase-cancel" data-id="${order.id}">Cancel</button>` : ''}`)}
    <section class="detail-grid">
      <div class="detail-item"><span>Status</span><strong>${esc(order.status.replaceAll('_',' '))}</strong></div>
      <div class="detail-item"><span>Supplier</span><strong>${esc(supplierName(order.supplierId))}</strong></div>
      <div class="detail-item"><span>Expected delivery</span><strong>${order.expectedDate ? fmtDate(order.expectedDate) : 'Not set'}</strong></div>
      <div class="detail-item"><span>Total</span><strong>${m(order.total)}</strong></div>
    </section>
    <section class="card"><h3>Ordered Products</h3><p class="sub">${esc(order.notes || 'No order notes.')}</p>
      ${table(['Product','SKU','Ordered','Received','Remaining','Unit Price','Line Total'], order.items.map(item => `<tr>
        <td><strong>${esc(productName(item.productId))}</strong></td><td>${esc(productById(item.productId)?.sku || '')}</td>
        <td>${item.qty}</td><td>${item.receivedQty}</td><td><strong>${item.qty - item.receivedQty}</strong></td>
        <td>${m(item.unitPrice)}</td><td>${m(item.qty * item.unitPrice)}</td></tr>`))}
      <div class="totals"><div><span>Subtotal</span><strong>${m(subtotal)}</strong></div><div><span>Discount</span><strong>- ${m(order.discount)}</strong></div><div><span>Tax</span><strong>${m(order.tax)}</strong></div><div class="grand"><span>Total</span><span>${m(order.total)}</span></div></div>
    </section>`;
}

function salesPage() {
  const f = filters.sales;
  const sales = state.sales.filter(order =>
    (!f.search || [`SO-${order.id}`, order.customerName, order.phone].some(value => includes(value, f.search))) &&
    (!f.status || order.status === f.status) && (!f.payment || order.paymentStatus === f.payment)
  );
  return `
    ${pageHead('Sales & Orders', 'Stock deducts only when an order is fulfilled. Insufficient warehouse stock blocks fulfilment.', '<button class="btn primary" data-action="add-sale">+ Create Sales Order</button>')}
    <section class="card">
      <div class="toolbar">
        <input class="input search-input" data-filter="sales.search" value="${esc(f.search)}" placeholder="Search order, customer or phone...">
        <select class="input" data-filter="sales.status"><option value="">All order status</option>${['draft','confirmed','fulfilled','cancelled'].map(status => `<option value="${status}" ${f.status === status ? 'selected' : ''}>${status}</option>`).join('')}</select>
        <select class="input" data-filter="sales.payment"><option value="">All payment status</option>${['pending','partial','paid','refunded'].map(status => `<option value="${status}" ${f.payment === status ? 'selected' : ''}>${status === 'partial' ? 'partially paid' : status}</option>`).join('')}</select>
      </div>
      ${table(['Order','Customer','Warehouse','Items','Payment','Total','Status','Actions'], sales.map(order => `<tr>
        <td><strong>SO-${order.id}</strong><small>${fmtDate(order.createdAt)}</small></td>
        <td><strong>${esc(order.customerName)}</strong><small>${esc(order.phone || order.email || '')}</small></td>
        <td>${esc(warehouseName(order.warehouseId))}</td><td>${order.items.length} products<small>${order.items.reduce((s,i)=>s+i.qty,0)} units</small></td>
        <td>${badge(order.paymentStatus)}<small>${esc(order.paymentMethod)}</small></td><td><strong>${m(order.total)}</strong></td><td>${badge(order.status)}</td>
        <td><div class="row-actions"><button class="btn small" data-nav="sale-detail" data-id="${order.id}">Invoice</button>
        ${order.status === 'draft' ? `<button class="btn small" data-action="sale-confirm" data-id="${order.id}">Confirm</button>` : ''}
        ${['draft','confirmed'].includes(order.status) ? `<button class="btn small primary" data-action="sale-fulfill" data-id="${order.id}">Fulfil</button>` : ''}
        </div></td></tr>`), 'No sales orders', 'Create your first sales order.')}
    </section>`;
}

function saleDetailPage(id) {
  const order = saleById(id);
  if (!order) return emptyState('Sales order not found','This order may not exist.','<button class="btn primary" data-nav="sales">Back to Sales</button>');
  const subtotal = orderSubtotal(order);
  return `
    ${pageHead(`Sales Order SO-${order.id}`, `${order.customerName} · ${fmtDate(order.createdAt)} · ${warehouseName(order.warehouseId)}`, `
      <button class="btn" data-nav="sales">← Sales</button>
      <button class="btn" data-action="print-invoice">Print Invoice</button>
      ${order.status === 'draft' ? `<button class="btn" data-action="sale-confirm" data-id="${order.id}">Confirm</button>` : ''}
      ${['draft','confirmed'].includes(order.status) ? `<button class="btn primary" data-action="sale-fulfill" data-id="${order.id}">Fulfil Order</button>` : ''}
      ${!['fulfilled','cancelled'].includes(order.status) ? `<button class="btn danger" data-action="sale-cancel" data-id="${order.id}">Cancel</button>` : ''}`)}
    <section class="invoice">
      <div class="invoice-head">
        <div><h2 style="margin:0">${esc(state.settings.businessName)}</h2><p class="sub">${esc(state.settings.address || '')}<br>${esc(state.settings.phone || '')} ${esc(state.settings.email || '')}</p></div>
        <div style="text-align:right"><strong>Invoice SO-${order.id}</strong><p class="sub">${fmtDate(order.createdAt)}<br>${badge(order.status)} ${badge(order.paymentStatus)}</p></div>
      </div>
      <div class="grid two-grid" style="margin-bottom:18px">
        <div><span class="sub">Bill to</span><h3>${esc(order.customerName)}</h3><p class="sub">${esc(order.phone || '')}<br>${esc(order.email || '')}</p></div>
        <div><span class="sub">Payment</span><h3>${esc(order.paymentMethod)}</h3>
          <select class="input" style="max-width:230px" data-action-change="sale-payment" data-id="${order.id}">
            ${['pending','partial','paid','refunded'].map(status => `<option value="${status}" ${order.paymentStatus === status ? 'selected' : ''}>${status === 'partial' ? 'Partially Paid' : status}</option>`).join('')}
          </select>
        </div>
      </div>
      ${table(['Product','SKU','Quantity','Unit Price','Line Total'], order.items.map(item => `<tr><td><strong>${esc(productName(item.productId))}</strong></td><td>${esc(productById(item.productId)?.sku || '')}</td><td>${item.qty}</td><td>${m(item.unitPrice)}</td><td>${m(item.qty * item.unitPrice)}</td></tr>`))}
      <div class="totals"><div><span>Subtotal</span><strong>${m(subtotal)}</strong></div><div><span>Discount</span><strong>- ${m(order.discount)}</strong></div><div><span>Tax</span><strong>${m(order.tax)}</strong></div><div class="grand"><span>Total</span><span>${m(order.total)}</span></div></div>
      ${order.notes ? `<p class="kpi-note">Notes: ${esc(order.notes)}</p>` : ''}
    </section>`;
}

function suppliersPage() {
  const f = filters.suppliers;
  const suppliers = state.suppliers.filter(supplier =>
    (!f.search || [supplier.name, supplier.company, supplier.phone, supplier.email, supplier.gst].some(value => includes(value, f.search))) &&
    (!f.status || supplier.status === f.status)
  );
  return `
    ${pageHead('Suppliers', 'Manage supplier contacts, GST details, supplied products and purchase history.', '<button class="btn primary" data-action="add-supplier">+ Add Supplier</button>')}
    <section class="card">
      <div class="toolbar"><input class="input search-input" data-filter="suppliers.search" value="${esc(f.search)}" placeholder="Search supplier, company, phone or GST...">
      <select class="input" data-filter="suppliers.status"><option value="">All status</option><option value="active" ${f.status === 'active' ? 'selected' : ''}>Active</option><option value="archived" ${f.status === 'archived' ? 'selected' : ''}>Archived</option></select></div>
      ${table(['Supplier','Contact','Products','Purchases','Total Purchase','Latest Purchase','Status','Actions'], suppliers.map(supplier => {
        const orders = state.purchases.filter(order => order.supplierId === supplier.id && order.status !== 'cancelled');
        const latest = orders.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
        return `<tr><td><strong>${esc(supplier.name)}</strong><small>${esc(supplier.company || '')}</small></td>
        <td>${esc(supplier.contact || '-')}<small>${esc(supplier.phone || '')} · ${esc(supplier.email || '')}</small></td>
        <td>${state.products.filter(product => product.supplierId === supplier.id).length}</td><td>${orders.length}</td>
        <td><strong>${m(orders.reduce((sum, order) => sum + order.total, 0))}</strong></td><td>${latest ? fmtDate(latest.createdAt) : '-'}</td><td>${badge(supplier.status)}</td>
        <td><div class="row-actions"><button class="btn small" data-nav="supplier-detail" data-id="${supplier.id}">View</button><button class="btn small" data-action="edit-supplier" data-id="${supplier.id}">Edit</button><button class="btn small" data-action="archive-supplier" data-id="${supplier.id}">Archive</button></div></td></tr>`;
      }), 'No suppliers found', 'Add a supplier or change filters.')}
    </section>`;
}

function supplierDetailPage(id) {
  const supplier = supplierById(id);
  if (!supplier) return emptyState('Supplier not found','This supplier may not exist.','<button class="btn primary" data-nav="suppliers">Back to Suppliers</button>');
  const orders = state.purchases.filter(order => order.supplierId === supplier.id);
  const products = state.products.filter(product => product.supplierId === supplier.id);
  return `
    ${pageHead(supplier.name, `${supplier.company || ''} · ${supplier.contact || ''}`, `<button class="btn" data-nav="suppliers">← Suppliers</button><button class="btn primary" data-action="edit-supplier" data-id="${supplier.id}">Edit Supplier</button>`)}
    <section class="detail-grid">
      <div class="detail-item"><span>Phone</span><strong>${esc(supplier.phone || '-')}</strong></div>
      <div class="detail-item"><span>Email</span><strong>${esc(supplier.email || '-')}</strong></div>
      <div class="detail-item"><span>GST</span><strong>${esc(supplier.gst || '-')}</strong></div>
      <div class="detail-item"><span>Total purchases</span><strong>${m(orders.filter(o=>o.status!=='cancelled').reduce((s,o)=>s+o.total,0))}</strong></div>
    </section>
    <section class="grid two-grid">
      <article class="card"><h3>Supplied Products</h3><div class="list">${products.map(product => `<div class="list-row"><span><strong>${esc(product.name)}</strong><small>${esc(product.sku)} · stock ${stockOf(product.id)}</small></span>${stockBadge(product, stockOf(product.id))}</div>`).join('') || emptyState('No linked products','Set this supplier as preferred supplier in product edit.')}</div></article>
      <article class="card"><h3>Supplier Details</h3><p class="sub">${esc(supplier.address || 'No address added.')}<br><br>${esc(supplier.notes || 'No notes added.')}</p></article>
    </section>
    <section class="card" style="margin-top:16px"><h3>Purchase History</h3>
      ${table(['Purchase','Date','Items','Total','Status','Action'], orders.map(order => `<tr><td><strong>PO-${order.id}</strong></td><td>${fmtDate(order.createdAt)}</td><td>${order.items.length}</td><td>${m(order.total)}</td><td>${badge(order.status)}</td><td><button class="btn small" data-nav="purchase-detail" data-id="${order.id}">View</button></td></tr>`), 'No purchases yet', 'Create a purchase order for this supplier.')}
    </section>`;
}

function warehousesPage() {
  const f = filters.warehouses;
  const warehouses = state.warehouses.filter(warehouse =>
    !f.search || [warehouse.name, warehouse.code, warehouse.address, warehouse.contact].some(value => includes(value, f.search))
  );
  return `
    ${pageHead('Warehouses', 'Track stock and value in every warehouse. Transfers update source and destination together.', `
      <button class="btn" data-action="transfer">Transfer Stock</button>
      <button class="btn primary" data-action="add-warehouse">+ Add Warehouse</button>`)}
    <section class="card" style="margin-bottom:16px"><div class="toolbar" style="margin:0"><input class="input search-input" data-filter="warehouses.search" value="${esc(f.search)}" placeholder="Search warehouse name, code or address..."></div></section>
    <section class="grid three-grid">
      ${warehouses.map(warehouse => {
        const records = state.inventory.filter(item => item.warehouseId === warehouse.id && item.qty > 0);
        return `<article class="card">
          <div style="display:flex;justify-content:space-between;gap:12px"><div><h3>${esc(warehouse.name)}</h3><p class="sub">${esc(warehouse.code)} · ${esc(warehouse.address || '')}</p></div>${badge(warehouse.status)}</div>
          <div class="detail-grid" style="grid-template-columns:1fr 1fr;margin:16px 0">
            <div class="detail-item"><span>Stock units</span><strong>${records.reduce((s,i)=>s+i.qty,0)}</strong></div>
            <div class="detail-item"><span>Stock value</span><strong>${m(inventoryValue(warehouse.id))}</strong></div>
          </div>
          <p class="sub">${esc(warehouse.contact || '')} ${esc(warehouse.phone || '')}<br>${records.length} products in stock</p>
          <div class="row-actions" style="margin-top:15px"><button class="btn small primary" data-nav="warehouse-detail" data-id="${warehouse.id}">View Inventory</button><button class="btn small" data-action="edit-warehouse" data-id="${warehouse.id}">Edit</button><button class="btn small" data-action="archive-warehouse" data-id="${warehouse.id}">Archive</button></div>
        </article>`;
      }).join('') || emptyState('No warehouses found','Add a warehouse to start storing stock.')}
    </section>
    <section class="card" style="margin-top:16px"><h3>Transfer History</h3>
      ${table(['Transfer','Product','From','To','Quantity','Date','Status'], state.transfers.map(transfer => `<tr><td>TRF-${transfer.id}</td><td><strong>${esc(productName(transfer.productId))}</strong><small>${esc(transfer.notes || '')}</small></td><td>${esc(warehouseName(transfer.fromId))}</td><td>${esc(warehouseName(transfer.toId))}</td><td>${transfer.qty}</td><td>${fmtDateTime(transfer.createdAt)}</td><td>${badge(transfer.status)}</td></tr>`), 'No transfers yet', 'Transfer stock between two warehouses.')}
    </section>`;
}

function warehouseDetailPage(id) {
  const warehouse = warehouseById(id);
  if (!warehouse) return emptyState('Warehouse not found','This warehouse may not exist.','<button class="btn primary" data-nav="warehouses">Back to Warehouses</button>');
  const records = state.inventory.filter(item => item.warehouseId === warehouse.id);
  const rows = records.map(record => {
    const product = productById(record.productId);
    if (!product) return '';
    return `<tr><td><div class="product-cell">${productThumb(product)}<span><strong>${esc(product.name)}</strong><small>${esc(product.category)}</small></span></div></td>
      <td>${esc(product.sku)}</td><td><strong>${record.qty} ${esc(product.unit)}</strong></td><td>${product.minStock}</td>
      <td>${m(record.wac)}</td><td><strong>${m(record.qty * record.wac)}</strong></td><td>${stockBadge(product, stockOf(product.id))}</td></tr>`;
  }).filter(Boolean);
  return `
    ${pageHead(warehouse.name, `${warehouse.code} · ${warehouse.address || ''}`, `<button class="btn" data-nav="warehouses">← Warehouses</button><button class="btn" data-action="transfer">Transfer Stock</button><button class="btn primary" data-action="edit-warehouse" data-id="${warehouse.id}">Edit</button>`)}
    <section class="detail-grid">
      <div class="detail-item"><span>Total units</span><strong>${records.reduce((s,i)=>s+i.qty,0)}</strong></div>
      <div class="detail-item"><span>Stock value</span><strong>${m(inventoryValue(warehouse.id))}</strong></div>
      <div class="detail-item"><span>Contact</span><strong>${esc(warehouse.contact || '-')}</strong></div>
      <div class="detail-item"><span>Phone</span><strong>${esc(warehouse.phone || '-')}</strong></div>
    </section>
    <section class="card"><h3>Warehouse Inventory</h3><p class="sub">${esc(warehouse.description || '')}</p>
      ${table(['Product','SKU','Available','Minimum','WAC','Stock Value','Overall Status'], rows, 'No stock in this warehouse', 'Use Stock In or transfer stock here.')}
    </section>`;
}

function inDateRange(value) {
  const { from, to } = filters.reports;
  const date = new Date(value);
  if (from && date < new Date(`${from}T00:00:00`)) return false;
  if (to && date > new Date(`${to}T23:59:59`)) return false;
  return true;
}

function reportData(type) {
  if (type === 'stock' || type === 'low' || type === 'out' || type === 'valuation') {
    let products = state.products;
    if (type === 'low') products = lowStockProducts();
    if (type === 'out') products = outOfStockProducts();
    const headers = ['Product','SKU','Category','Stock','Minimum','WAC Value','Selling Value','Status'];
    const rows = products.map(product => {
      const records = state.inventory.filter(item => item.productId === product.id);
      const qty = stockOf(product.id);
      const value = records.reduce((sum, item) => sum + item.qty * item.wac, 0);
      return [product.name, product.sku, product.category, qty, product.minStock, m(value), m(qty * product.sellingPrice), qty <= 0 ? 'Out of stock' : qty <= product.minStock ? 'Low' : 'Healthy'];
    });
    return { headers, rows, note:'Inventory valuation uses weighted average cost from actual stock receipts. Selling value is shown separately and is not used as cost.' };
  }
  if (type === 'purchases') {
    const headers = ['Purchase','Date','Supplier','Status','Subtotal','Discount','Tax','Total'];
    const rows = state.purchases.filter(order => inDateRange(order.createdAt)).map(order => [`PO-${order.id}`, fmtDate(order.createdAt), supplierName(order.supplierId), order.status, m(orderSubtotal(order)), m(order.discount), m(order.tax), m(order.total)]);
    return { headers, rows, note:'Purchase report uses saved purchase orders in the selected date range.' };
  }
  if (type === 'sales') {
    const headers = ['Order','Date','Customer','Warehouse','Status','Payment','Subtotal','Total'];
    const rows = state.sales.filter(order => inDateRange(order.createdAt)).map(order => [`SO-${order.id}`, fmtDate(order.createdAt), order.customerName, warehouseName(order.warehouseId), order.status, order.paymentStatus, m(orderSubtotal(order)), m(order.total)]);
    return { headers, rows, note:'Sales report uses saved sales orders in the selected date range.' };
  }
  if (type === 'movements') {
    const headers = ['Movement','Date','Product','SKU','Warehouse','Type','Qty','Before','After','Reference'];
    const rows = state.movements.filter(move => inDateRange(move.createdAt)).map(move => [move.id, fmtDateTime(move.createdAt), productName(move.productId), productById(move.productId)?.sku || '', warehouseName(move.warehouseId), move.type, move.qty, move.before, move.after, move.reference || '']);
    return { headers, rows, note:'Every stock change is recorded here. Movement records are not silently edited.' };
  }
  if (type === 'suppliers') {
    const headers = ['Supplier','Company','Orders','Total Purchase','Latest Purchase','Status'];
    const rows = state.suppliers.map(supplier => {
      const orders = state.purchases.filter(order => order.supplierId === supplier.id && order.status !== 'cancelled' && inDateRange(order.createdAt));
      const latest = [...orders].sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
      return [supplier.name, supplier.company || '', orders.length, m(orders.reduce((s,o)=>s+o.total,0)), latest ? fmtDate(latest.createdAt) : '-', supplier.status];
    });
    return { headers, rows, note:'Supplier purchase totals exclude cancelled purchase orders.' };
  }
  if (type === 'warehouses') {
    const headers = ['Warehouse','Code','Products In Stock','Total Units','Stock Value','Status'];
    const rows = state.warehouses.map(warehouse => {
      const records = state.inventory.filter(item => item.warehouseId === warehouse.id && item.qty > 0);
      return [warehouse.name, warehouse.code, records.length, records.reduce((s,i)=>s+i.qty,0), m(inventoryValue(warehouse.id)), warehouse.status];
    });
    return { headers, rows, note:'Warehouse stock value uses weighted average cost.' };
  }
  if (type === 'profitability') {
    const totals = new Map();
    state.sales.filter(sale => sale.status === 'fulfilled' && inDateRange(sale.createdAt)).forEach(sale => {
      sale.items.forEach(item => {
        const product = productById(item.productId);
        const records = state.inventory.filter(record => record.productId === item.productId && record.qty > 0);
        const wac = records.length ? Math.round(records.reduce((s,r)=>s+r.qty*r.wac,0) / records.reduce((s,r)=>s+r.qty,0)) : product?.purchasePrice || 0;
        const current = totals.get(item.productId) || { qty:0, revenue:0, cogs:0 };
        current.qty += item.qty;
        current.revenue += item.qty * item.unitPrice;
        current.cogs += item.qty * wac;
        totals.set(item.productId, current);
      });
    });
    const headers = ['Product','SKU','Units Sold','Revenue Excluding Tax','COGS by WAC','Gross Profit','Margin'];
    const rows = [...totals.entries()].map(([productId, value]) => {
      const profit = value.revenue - value.cogs;
      return [productName(productId), productById(productId)?.sku || '', value.qty, m(value.revenue), m(value.cogs), m(profit), value.revenue ? `${(profit / value.revenue * 100).toFixed(1)}%` : '0%'];
    }).sort((a,b) => b[2] - a[2]);
    return { headers, rows, note:'Profitability uses fulfilled sales only. Revenue excludes tax and order discount allocation. COGS uses current weighted average cost, so treat it as a management estimate.' };
  }
  return { headers:[], rows:[], note:'' };
}

function reportsPage() {
  const types = [
    ['stock','Stock'],['purchases','Purchases'],['sales','Sales'],['low','Low Stock'],['out','Out of Stock'],
    ['movements','Movements'],['valuation','Valuation'],['suppliers','Supplier Purchases'],
    ['warehouses','Warehouse Stock'],['profitability','Profitability']
  ];
  const report = reportData(filters.reports.type);
  currentReportRows = [report.headers, ...report.rows];
  const sold = soldQuantities();
  const top = [...sold.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5);
  const slow = state.products.filter(product => stockOf(product.id) > 0)
    .sort((a,b) => (sold.get(a.id)||0) - (sold.get(b.id)||0) || stockOf(b.id)-stockOf(a.id)).slice(0,5);
  return `
    ${pageHead('Reports & Analytics', 'Business decisions from actual saved transactions, not hardcoded demo statistics.', '<button class="btn primary" data-action="export-report">Export Current Report CSV</button>')}
    <section class="grid dashboard-grid" style="margin-bottom:16px">
      <article class="card"><h3>Purchase vs Sales Trend</h3><p class="sub">Last 6 months order value.</p>${barChart(monthlySeries(6))}</article>
      <article class="card"><h3>Category Inventory Value</h3><p class="sub">Weighted average cost valuation.</p>${donutChart(categoryValues())}</article>
    </section>
    <section class="grid two-grid" style="margin-bottom:16px">
      <article class="card"><h3>Top-Selling Products</h3><div class="list">${top.map(([id,qty])=>`<div class="list-row"><span><strong>${esc(productName(id))}</strong><small>${esc(productById(id)?.sku||'')}</small></span>${badge(`${qty} sold`)}</div>`).join('') || emptyState('No fulfilled sales','Fulfil sales to calculate top products.')}</div></article>
      <article class="card"><h3>Slow-Moving Stock</h3><div class="list">${slow.map(product=>`<div class="list-row"><span><strong>${esc(product.name)}</strong><small>${stockOf(product.id)} in stock · ${sold.get(product.id)||0} fulfilled sold</small></span>${stockBadge(product,stockOf(product.id))}</div>`).join('') || emptyState('No stock','Add stock to identify slow-moving items.')}</div></article>
    </section>
    <section class="card">
      <div class="tabs">${types.map(([value,label]) => `<button class="tab ${filters.reports.type === value ? 'active' : ''}" data-action="report-tab" data-report="${value}">${label}</button>`).join('')}</div>
      <div class="toolbar">
        <label>From <input class="input" type="date" data-filter="reports.from" value="${esc(filters.reports.from)}"></label>
        <label>To <input class="input" type="date" data-filter="reports.to" value="${esc(filters.reports.to)}"></label>
        <button class="btn" data-action="clear-report-dates">Clear Dates</button>
      </div>
      ${table(report.headers, report.rows.map(row => `<tr>${row.map(cell => `<td>${esc(cell)}</td>`).join('')}</tr>`), 'No report data', 'No records match this report and date range.')}
      <p class="kpi-note">${esc(report.note)}</p>
    </section>`;
}

function notificationsPage() {
  const icons = { low:'!', out:'×', success:'✓', info:'i' };
  return `
    ${pageHead('Notifications', 'Low stock, out of stock, purchase, transfer and adjustment alerts.', '<button class="btn primary" data-action="mark-all-notifications">Mark All as Read</button>')}
    <section>
      ${state.notifications.map(item => `
        <button class="notification ${item.isRead ? '' : 'unread'}" data-action="open-notification" data-id="${item.id}">
          <span class="notification-icon">${icons[item.kind] || 'i'}</span>
          <span style="flex:1"><strong>${esc(item.title)}</strong><small style="display:block;color:var(--muted);margin-top:3px">${esc(item.body)}</small><small style="color:var(--muted)">${fmtDateTime(item.createdAt)}</small></span>
          ${item.isRead ? badge('read') : badge('unread')}
        </button>`).join('') || emptyState('No notifications','Alerts will appear here automatically.')}
    </section>`;
}

function settingsPage() {
  const s = state.settings;
  const themeValue = (s.theme === 'dark' || s.theme === 'forest-dark') ? 'emerald-dark' : (s.theme === 'sunset' ? 'midnight' : (['emerald','emerald-dark','ocean','midnight'].includes(s.theme) ? s.theme : 'emerald'));
  return `
    ${pageHead('Settings', 'Business profile, currency, tax, default warehouse and developer options.')}
    <section class="settings-layout">
      <form class="card" id="settings-form">
        <h3>Business Settings</h3><p class="sub">These details appear on invoices and across the dashboard.</p>
        <div class="form-grid" style="margin-top:16px">
          <div class="field"><label>Business name *</label><input class="input" name="businessName" required value="${esc(s.businessName)}"></div>
          <div class="field"><label>Admin name *</label><input class="input" name="adminName" required value="${esc(s.adminName)}"></div>
          <div class="field"><label>Business email</label><input class="input" name="email" type="email" value="${esc(s.email || '')}"></div>
          <div class="field"><label>Phone</label><input class="input" name="phone" value="${esc(s.phone || '')}"></div>
          <div class="field full"><label>Business address</label><textarea class="input" name="address" rows="2">${esc(s.address || '')}</textarea></div>
          <div class="field"><label>Currency</label><select class="input" name="currency">${['INR','USD','EUR','GBP','AED'].map(code => `<option ${s.currency === code ? 'selected' : ''}>${code}</option>`).join('')}</select></div>
          <div class="field"><label>Tax rate %</label><input class="input" name="taxRate" type="number" min="0" max="100" step="0.01" value="${s.taxRate}"></div>
          <div class="field"><label>Default warehouse</label><select class="input" name="defaultWarehouseId">${options(state.warehouses, s.defaultWarehouseId, 'No default warehouse')}</select></div>
          <div class="field"><label>Theme</label><select class="input" name="theme">
            <option value="emerald" ${themeValue === 'emerald' ? 'selected' : ''}>Emerald</option>
            <option value="emerald-dark" ${themeValue === 'emerald-dark' ? 'selected' : ''}>Emerald Night</option>
            <option value="ocean" ${themeValue === 'ocean' ? 'selected' : ''}>Ocean Mist</option>
            <option value="midnight" ${themeValue === 'midnight' ? 'selected' : ''}>Midnight Dark</option>
          </select></div>
          <div class="field full">
            <label>Theme palette</label>
            <div class="theme-picker">
              <button type="button" class="theme-option ${themeValue === 'emerald' ? 'active' : ''}" data-action="theme-set" data-theme-value="emerald"><span class="theme-preview emerald"><i></i><i></i><i></i></span><strong>Emerald</strong><small>Palette mint light</small></button>
              <button type="button" class="theme-option ${themeValue === 'emerald-dark' ? 'active' : ''}" data-action="theme-set" data-theme-value="emerald-dark"><span class="theme-preview emerald-dark"><i></i><i></i><i></i></span><strong>Emerald Night</strong><small>Palette deep dark</small></button>
              <button type="button" class="theme-option ${themeValue === 'ocean' ? 'active' : ''}" data-action="theme-set" data-theme-value="ocean"><span class="theme-preview ocean"><i></i><i></i><i></i></span><strong>Ocean Mist</strong><small>Teal, seafoam, sand</small></button>
              <button type="button" class="theme-option ${themeValue === 'midnight' ? 'active' : ''}" data-action="theme-set" data-theme-value="midnight"><span class="theme-preview midnight"><i></i><i></i><i></i></span><strong>Midnight Dark</strong><small>Black, slate, silver</small></button>
            </div>
          </div>
          <div class="field full"><label style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="lowStockAlerts" ${s.lowStockAlerts ? 'checked' : ''}> Enable low stock and out of stock alerts</label></div>
        </div>
        <button class="btn primary" type="submit" style="margin-top:17px">Save Settings</button>
      </form>
      <div class="grid">
        <article class="card">
          <h3>Data Mode</h3>
          <p class="sub">${isFirebaseConfigured
            ? 'Firebase config is added. StockFlow will sync the business state document with Cloud Firestore.'
            : 'Local demo mode is active. Data saves in this browser. Add Firebase config in js/firebase-config.js to sync the same data across devices.'}</p>
          <p class="kpi-note">GitHub Pages can host this full frontend. Firebase is optional and only needed for multi-device live sync.</p>
        </article>
        <article class="card developer-card">
          <h3>Developer Options</h3>
          <p class="sub">Advanced system controls stay hidden inside Settings, away from daily business screens.</p>
          <details class="developer-details">
            <summary>
              <span>Developer Options<small>Tap to reveal system controls</small></span>
              <span class="developer-chevron" data-icon="chevronDown"></span>
            </summary>
            <div class="developer-body">
              <button class="hidden-admin-entry" data-action="open-admin">
                <span><strong>Admin Panel</strong><small>Password protected system management</small></span><span class="menu-chevron" data-icon="chevronRight"></span>
              </button>
            </div>
          </details>
        </article>
      </div>
    </section>`;
}

function adminPage() {
  if (sessionStorage.getItem('stockflow_admin_unlocked') !== 'yes') {
    return `${pageHead('Admin Panel','This area is password protected.')}
      <section class="card" style="max-width:620px">${emptyState('Admin Panel is locked','Open it from Settings, then Developer Options, then Admin Panel.', '<button class="btn primary" data-nav="settings">Go to Settings</button>')}</section>`;
  }
  return `
    ${pageHead('Admin & System Management', 'Hidden system controls, activity logs, backup, demo reset and data safety.', '<button class="btn" data-action="lock-admin">Lock Admin Panel</button>')}
    <section class="grid stats-grid" style="grid-template-columns:repeat(4,minmax(0,1fr))">
      ${statCard({label:'Products',value:state.products.length,hint:'Including archived',icon:'◈'})}
      ${statCard({label:'Movements',value:state.movements.length,hint:'Immutable stock records',icon:'⇄'})}
      ${statCard({label:'Purchases',value:state.purchases.length,hint:'All purchase orders',icon:'↓'})}
      ${statCard({label:'Sales',value:state.sales.length,hint:'All sales orders',icon:'↑'})}
    </section>
    <section class="grid two-grid">
      <article class="card">
        <h3>Backup and Restore</h3><p class="sub">Export a JSON backup before resetting or clearing data. Import restores a StockFlow backup file.</p>
        <div class="actions" style="justify-content:flex-start;margin-top:16px">
          <button class="btn primary" data-action="export-json">Export Backup JSON</button>
          <label class="btn">Import Backup<input id="backup-input" type="file" accept=".json,application/json" hidden></label>
        </div>
        <p class="kpi-note">Security note: a password written in frontend code is only a hidden lock. If this GitHub repository is public, anyone can read the code. Use a private repository or Firebase Authentication before giving this to a real shop.</p>
      </article>
      <article class="card danger-zone">
        <h3>Danger Zone</h3><p class="sub">Reset loads clearly labelled demo data. Clear removes business records and keeps the app ready for real setup.</p>
        <div class="actions" style="justify-content:flex-start;margin-top:16px">
          <button class="btn" data-action="reset-demo">Reset Demo Data</button>
          <button class="btn danger" data-action="clear-data">Clear All Business Data</button>
        </div>
      </article>
    </section>
    <section class="card" style="margin-top:16px"><h3>Activity Logs</h3><p class="sub">Important operations recorded with date and time.</p>
      ${table(['Date','Event','Details'], state.activity.slice(0,100).map(item => `<tr><td>${fmtDateTime(item.createdAt)}</td><td><strong>${esc(item.event)}</strong></td><td>${esc(item.detail)}</td></tr>`), 'No activity logs', 'Business operations will be recorded here.')}
    </section>`;
}

export function renderRoute(route, id = null) {
  switch (route) {
    case 'products': return productsPage();
    case 'product-detail': return productDetailPage(id);
    case 'stock': return stockPage();
    case 'purchases': return purchasesPage();
    case 'purchase-detail': return purchaseDetailPage(id);
    case 'sales': return salesPage();
    case 'sale-detail': return saleDetailPage(id);
    case 'suppliers': return suppliersPage();
    case 'supplier-detail': return supplierDetailPage(id);
    case 'warehouses': return warehousesPage();
    case 'warehouse-detail': return warehouseDetailPage(id);
    case 'reports': return reportsPage();
    case 'notifications': return notificationsPage();
    case 'settings': return settingsPage();
    case 'admin': return adminPage();
    case 'dashboard':
    default: return dashboardPage();
  }
}

export const routeTitles = {
  dashboard:'Dashboard', products:'Products', 'product-detail':'Product Details',
  stock:'Stock Management', purchases:'Purchases', 'purchase-detail':'Purchase Details',
  sales:'Sales & Orders', 'sale-detail':'Sales Invoice', suppliers:'Suppliers',
  'supplier-detail':'Supplier Details', warehouses:'Warehouses', 'warehouse-detail':'Warehouse Inventory',
  reports:'Reports & Analytics', notifications:'Notifications', settings:'Settings', admin:'Admin Panel'
};
