import {
  state, saveState, nextId, productById, supplierById, warehouseById,
  purchaseById, saleById, stockOperation, receivePurchase, transferStock,
  orderTotals, addActivity, addNotification, hasProductHistory
} from './store.js';
import { openModal, toast, options, confirmDialog } from './ui.js';
import { esc, money, rupeesToPaise, paiseToRupees, todayInputValue } from './utils.js';

const rerender = () => window.dispatchEvent(new CustomEvent('stockflow:rerender'));
const activeProducts = () => state.products.filter(item => item.status === 'active');
const activeSuppliers = () => state.suppliers.filter(item => item.status === 'active');
const activeWarehouses = () => state.warehouses.filter(item => item.status === 'active');

function field(label, input, full = false, hint = '') {
  return `<div class="field ${full ? 'full' : ''}"><label>${esc(label)}</label>${input}${hint ? `<small>${esc(hint)}</small>` : ''}</div>`;
}

export function openProductForm(productId = null) {
  const product = productId ? productById(productId) : null;
  const categories = state.categories.filter(item => !item.archived);
  const form = openModal({
    title: product ? 'Edit product' : 'Add product',
    submitText: product ? 'Save changes' : 'Add product',
    wide: true,
    body: `
      <div class="form-grid">
        ${field('Product name *', `<input class="input" name="name" required value="${esc(product?.name || '')}" placeholder="Wireless Mouse">`)}
        ${field('Unique SKU *', `<input class="input" name="sku" required value="${esc(product?.sku || '')}" placeholder="ELEC-MOU-001">`)}
        ${field('Barcode', `<input class="input" name="barcode" value="${esc(product?.barcode || '')}" placeholder="890...">`)}
        ${field('Brand', `<input class="input" name="brand" value="${esc(product?.brand || '')}" placeholder="Brand name">`)}
        ${field('Category', `<select class="input" name="category">${categories.map(cat => `<option ${product?.category === cat.name ? 'selected' : ''}>${esc(cat.name)}</option>`).join('')}</select>`)}
        ${field('Or create new category', `<input class="input" name="newCategory" placeholder="Leave blank if not needed">`)}
        ${field('Purchase price ₹ *', `<input class="input" name="purchasePrice" type="number" min="0" step="0.01" required value="${product ? paiseToRupees(product.purchasePrice) : ''}">`)}
        ${field('Selling price ₹ *', `<input class="input" name="sellingPrice" type="number" min="0" step="0.01" required value="${product ? paiseToRupees(product.sellingPrice) : ''}">`)}
        ${field('Minimum stock *', `<input class="input" name="minStock" type="number" min="0" step="1" required value="${product?.minStock ?? 10}">`)}
        ${field('Unit *', `<input class="input" name="unit" required value="${esc(product?.unit || 'pcs')}" placeholder="pcs, packs, kg">`)}
        ${field('Preferred supplier', `<select class="input" name="supplierId">${options(activeSuppliers(), product?.supplierId, 'No supplier')}</select>`)}
        ${field('Status', `<select class="input" name="status"><option value="active" ${product?.status !== 'archived' ? 'selected' : ''}>Active</option><option value="archived" ${product?.status === 'archived' ? 'selected' : ''}>Archived</option></select>`)}
        ${field('Product photo', `<input class="input" name="imageFile" type="file" accept="image/*">`, false, 'Optional. Photo is saved with the product data.')}
        ${field('Description', `<textarea class="input" name="description" rows="3" placeholder="Short product description">${esc(product?.description || '')}</textarea>`, true)}
      </div>`,
    onSubmit: async data => {
      const sku = String(data.get('sku')).trim();
      const duplicate = state.products.some(item => item.sku.toLowerCase() === sku.toLowerCase() && item.id !== product?.id);
      if (duplicate) throw new Error(`SKU ${sku} already exists. SKU must be unique.`);
      let category = String(data.get('category') || '').trim();
      const newCategory = String(data.get('newCategory') || '').trim();
      if (newCategory) {
        category = newCategory;
        if (!state.categories.some(item => item.name.toLowerCase() === newCategory.toLowerCase())) {
          state.categories.push({ id: nextId('category'), name: newCategory, archived: false });
        }
      }
      if (!category) throw new Error('Create or select a category first.');
      let image = product?.image || '';
      const file = data.get('imageFile');
      if (file && file.size) {
        if (file.size > 900000) throw new Error('Product photo must be smaller than 900 KB.');
        image = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }
      const values = {
        name: String(data.get('name')).trim(), sku,
        barcode: String(data.get('barcode') || '').trim(),
        brand: String(data.get('brand') || '').trim(), category,
        description: String(data.get('description') || '').trim(),
        purchasePrice: rupeesToPaise(data.get('purchasePrice')),
        sellingPrice: rupeesToPaise(data.get('sellingPrice')),
        minStock: Number(data.get('minStock')),
        unit: String(data.get('unit')).trim(),
        supplierId: data.get('supplierId') ? Number(data.get('supplierId')) : null,
        status: String(data.get('status')), image
      };
      if (values.purchasePrice < 0 || values.sellingPrice < 0) throw new Error('Prices cannot be negative.');
      if (product) {
        Object.assign(product, values);
        addActivity('Product updated', `${product.name} (${product.sku})`);
        toast('Product updated.');
      } else {
        const created = { id: nextId('product'), ...values, createdAt: new Date().toISOString() };
        state.products.unshift(created);
        addActivity('Product created', `${created.name} (${created.sku})`);
        toast('Product added. Now use Stock In to add opening quantity.');
      }
      saveState();
      rerender();
    }
  });
  return form;
}

export function openCategoryForm() {
  openModal({
    title: 'Add category',
    submitText: 'Add category',
    body: `<div class="form-grid">${field('Category name *', '<input class="input" name="name" required placeholder="Mobile Accessories">', true)}</div>`,
    onSubmit: data => {
      const name = String(data.get('name')).trim();
      if (state.categories.some(item => item.name.toLowerCase() === name.toLowerCase())) {
        throw new Error('This category already exists.');
      }
      state.categories.push({ id: nextId('category'), name, archived: false });
      addActivity('Category created', name);
      saveState();
      toast('Category added.');
      rerender();
    }
  });
}

export async function archiveProduct(productId) {
  const product = productById(productId);
  if (!product) return;
  const ok = await confirmDialog('Archive product?', `${product.name} will stay in old reports and movement history, but will be marked archived.`, 'Archive');
  if (!ok) return;
  product.status = 'archived';
  addActivity('Product archived', `${product.name} (${product.sku})`);
  saveState();
  toast('Product archived.');
  rerender();
}

export async function deleteProduct(productId) {
  const product = productById(productId);
  if (!product) return;
  if (hasProductHistory(productId)) {
    toast('This product has transaction history, so it cannot be deleted. Archive it instead.', 'error');
    return;
  }
  const ok = await confirmDialog('Delete product?', `${product.name} has no transaction history and will be permanently deleted.`, 'Delete');
  if (!ok) return;
  state.products = state.products.filter(item => item.id !== product.id);
  state.inventory = state.inventory.filter(item => item.productId !== product.id);
  addActivity('Product deleted', `${product.name} (${product.sku})`);
  saveState();
  toast('Product deleted.');
  rerender();
}

export function openStockForm(type = 'in', productId = null) {
  const titles = { in: 'Stock In', out: 'Stock Out', adjust: 'Stock Adjustment' };
  openModal({
    title: titles[type],
    submitText: `Confirm ${titles[type]}`,
    body: `
      <div class="form-grid">
        ${field('Product *', `<select class="input" name="productId" required>${options(activeProducts(), productId, 'Select product')}</select>`, true)}
        ${field('Warehouse *', `<select class="input" name="warehouseId" required>${options(activeWarehouses(), state.settings.defaultWarehouseId, 'Select warehouse')}</select>`, true)}
        ${type === 'adjust'
          ? field('Physical stock counted *', '<input class="input" name="physicalQty" type="number" min="0" step="1" required placeholder="Example: 95">')
          : field('Quantity *', '<input class="input" name="qty" type="number" min="1" step="1" required placeholder="Example: 50">')}
        ${field('Unit cost ₹', '<input class="input" name="unitCost" type="number" min="0" step="0.01" placeholder="Optional">')}
        ${field('Reference number', '<input class="input" name="reference" placeholder="Invoice, challan or note number">')}
        ${field(type === 'out' ? 'Reason *' : 'Reason / notes', `
          ${type === 'out'
            ? '<select class="input" name="reason" required><option>Sales</option><option>Damaged goods</option><option>Internal use</option><option>Issued stock</option><option>Other approved reason</option></select>'
            : '<input class="input" name="reason" placeholder="Why is this stock changing?">'}`, true)}
      </div>
      <p class="kpi-note">This operation creates an immutable movement record. Stock quantity is never changed silently.</p>`,
    onSubmit: data => {
      stockOperation({
        type,
        productId: Number(data.get('productId')),
        warehouseId: Number(data.get('warehouseId')),
        qty: Number(data.get('qty') || 0),
        physicalQty: Number(data.get('physicalQty') || 0),
        unitCost: data.get('unitCost') ? rupeesToPaise(data.get('unitCost')) : 0,
        reference: String(data.get('reference') || '').trim(),
        reason: String(data.get('reason') || '').trim()
      });
      toast(`${titles[type]} completed. Dashboard and reports are updated.`);
      rerender();
    }
  });
}

function itemRow(kind) {
  const products = activeProducts();
  return `
    <div class="item-row" data-item-row>
      <select class="input item-product" required>${options(products, null, 'Select product')}</select>
      <input class="input item-qty" type="number" min="1" step="1" value="1" required aria-label="Quantity">
      <input class="input item-price" type="number" min="0" step="0.01" placeholder="Price ₹" required aria-label="Unit price in rupees">
      <button class="icon-btn" type="button" data-remove-row aria-label="Remove item">×</button>
    </div>`;
}

function bindItemRows(form, kind) {
  const container = form.querySelector('[data-items]');
  const addButton = form.querySelector('[data-add-row]');
  const syncPrice = row => {
    const product = productById(row.querySelector('.item-product').value);
    if (product) {
      row.querySelector('.item-price').value = paiseToRupees(kind === 'purchase' ? product.purchasePrice : product.sellingPrice);
    }
  };
  container.addEventListener('change', event => {
    if (event.target.classList.contains('item-product')) syncPrice(event.target.closest('[data-item-row]'));
  });
  container.addEventListener('click', event => {
    const button = event.target.closest('[data-remove-row]');
    if (!button) return;
    if (container.querySelectorAll('[data-item-row]').length === 1) {
      toast('At least one product is required.', 'error');
      return;
    }
    button.closest('[data-item-row]').remove();
  });
  addButton.addEventListener('click', () => {
    container.insertAdjacentHTML('beforeend', itemRow(kind));
  });
}

function collectItems(form, idKind) {
  const rows = [...form.querySelectorAll('[data-item-row]')];
  const items = rows.map(row => ({
    id: nextId(idKind),
    productId: Number(row.querySelector('.item-product').value),
    qty: Number(row.querySelector('.item-qty').value),
    unitPrice: rupeesToPaise(row.querySelector('.item-price').value)
  }));
  if (!items.length || items.some(item => !item.productId || item.qty <= 0 || item.unitPrice < 0)) {
    throw new Error('Add valid product, quantity and price for every row.');
  }
  return items;
}

export function openPurchaseForm() {
  if (!activeSuppliers().length) return toast('Add a supplier first.', 'error');
  if (!activeProducts().length) return toast('Add a product first.', 'error');
  const form = openModal({
    title: 'Create purchase order',
    submitText: 'Create purchase order',
    wide: true,
    body: `
      <div class="form-grid">
        ${field('Supplier *', `<select class="input" name="supplierId" required>${options(activeSuppliers(), null, 'Select supplier')}</select>`)}
        ${field('Expected delivery date', `<input class="input" name="expectedDate" type="date" min="${todayInputValue()}">`)}
        ${field('Status', '<select class="input" name="status"><option value="draft">Draft</option><option value="ordered" selected>Ordered</option></select>')}
        ${field('Discount ₹', '<input class="input" name="discount" type="number" min="0" step="0.01" value="0">')}
        ${field('Order notes', '<textarea class="input" name="notes" rows="2" placeholder="Delivery or payment notes"></textarea>', true)}
      </div>
      <h4>Products</h4>
      <div data-items>${itemRow('purchase')}</div>
      <button class="btn small" type="button" data-add-row>+ Add another product</button>
      <p class="kpi-note">Creating or ordering this purchase will not increase stock. Stock increases only when you receive goods.</p>`,
    onSubmit: (data, formElement) => {
      const items = collectItems(formElement, 'purchaseItem').map(item => ({ ...item, receivedQty: 0 }));
      const discount = rupeesToPaise(data.get('discount'));
      const totals = orderTotals(items, discount);
      const purchase = {
        id: nextId('purchase'),
        supplierId: Number(data.get('supplierId')),
        status: String(data.get('status')),
        expectedDate: String(data.get('expectedDate') || ''),
        notes: String(data.get('notes') || '').trim(),
        discount, tax: totals.tax, total: totals.total,
        createdAt: new Date().toISOString(), items
      };
      state.purchases.unshift(purchase);
      addActivity('Purchase order created', `PO-${purchase.id} · ${supplierById(purchase.supplierId)?.name || ''} · ${money(purchase.total, state.settings.currency)}`);
      if (purchase.status === 'ordered') {
        addNotification('info', `Purchase ordered: PO-${purchase.id}`, 'Goods are awaiting delivery.', 'purchase', purchase.id);
      }
      saveState();
      toast(`Purchase PO-${purchase.id} created. Stock has not changed yet.`);
      rerender();
    }
  });
  bindItemRows(form, 'purchase');
}

export function openReceivePurchaseForm(purchaseId) {
  const purchase = purchaseById(purchaseId);
  if (!purchase) return;
  const remainingItems = purchase.items.filter(item => item.receivedQty < item.qty);
  if (!remainingItems.length) return toast('All items are already received.', 'error');
  openModal({
    title: `Receive goods · PO-${purchase.id}`,
    submitText: 'Receive and update stock',
    wide: true,
    body: `
      <div class="form-grid">
        ${field('Receive into warehouse *', `<select class="input" name="warehouseId" required>${options(activeWarehouses(), state.settings.defaultWarehouseId, 'Select warehouse')}</select>`, true)}
      </div>
      <h4>Received quantity</h4>
      ${remainingItems.map(item => {
        const product = productById(item.productId);
        const remaining = item.qty - item.receivedQty;
        return `<div class="item-row receive">
          <div><strong>${esc(product?.name || 'Product')}</strong><small style="display:block;color:var(--muted)">Ordered ${item.qty} · Already received ${item.receivedQty} · Remaining ${remaining}</small></div>
          <input class="input" name="receive-${item.id}" type="number" min="0" max="${remaining}" step="1" value="${remaining}">
        </div>`;
      }).join('')}
      <p class="kpi-note">For partial delivery, reduce the quantity. Example: ordered 100, received today 60. Remaining 40 will stay pending.</p>`,
    onSubmit: data => {
      const lines = remainingItems.map(item => ({ itemId: item.id, qty: Number(data.get(`receive-${item.id}`) || 0) }));
      receivePurchase(purchase.id, Number(data.get('warehouseId')), lines);
      toast('Goods received. Inventory, dashboard and reports are updated.');
      rerender();
    }
  });
}

export function openSaleForm() {
  if (!activeProducts().length) return toast('Add a product first.', 'error');
  if (!activeWarehouses().length) return toast('Add a warehouse first.', 'error');
  const form = openModal({
    title: 'Create sales order',
    submitText: 'Create sales order',
    wide: true,
    body: `
      <div class="form-grid">
        ${field('Customer name *', '<input class="input" name="customerName" required placeholder="Customer or business name">')}
        ${field('Customer phone', '<input class="input" name="phone" placeholder="+91 ...">')}
        ${field('Customer email', '<input class="input" name="email" type="email" placeholder="customer@example.com">')}
        ${field('Fulfil from warehouse *', `<select class="input" name="warehouseId" required>${options(activeWarehouses(), state.settings.defaultWarehouseId, 'Select warehouse')}</select>`)}
        ${field('Order status', '<select class="input" name="status"><option value="draft">Draft</option><option value="confirmed" selected>Confirmed</option></select>')}
        ${field('Payment status', '<select class="input" name="paymentStatus"><option value="pending">Pending</option><option value="partial">Partially Paid</option><option value="paid">Paid</option><option value="refunded">Refunded</option></select>')}
        ${field('Payment method', '<select class="input" name="paymentMethod"><option>UPI</option><option>Cash</option><option>Bank Transfer</option><option>Card</option><option>Credit</option></select>')}
        ${field('Discount ₹', '<input class="input" name="discount" type="number" min="0" step="0.01" value="0">')}
        ${field('Order notes', '<textarea class="input" name="notes" rows="2" placeholder="Delivery or payment notes"></textarea>', true)}
      </div>
      <h4>Products</h4>
      <div data-items>${itemRow('sale')}</div>
      <button class="btn small" type="button" data-add-row>+ Add another product</button>
      <p class="kpi-note">Creating or confirming this order will not deduct stock. Stock deducts only when you fulfil it.</p>`,
    onSubmit: (data, formElement) => {
      const items = collectItems(formElement, 'saleItem');
      const discount = rupeesToPaise(data.get('discount'));
      const totals = orderTotals(items, discount);
      const sale = {
        id: nextId('sale'),
        customerName: String(data.get('customerName')).trim(),
        phone: String(data.get('phone') || '').trim(),
        email: String(data.get('email') || '').trim(),
        warehouseId: Number(data.get('warehouseId')),
        status: String(data.get('status')),
        paymentMethod: String(data.get('paymentMethod')),
        paymentStatus: String(data.get('paymentStatus')),
        discount, tax: totals.tax, total: totals.total,
        notes: String(data.get('notes') || '').trim(),
        createdAt: new Date().toISOString(), items
      };
      state.sales.unshift(sale);
      addActivity('Sales order created', `SO-${sale.id} · ${sale.customerName} · ${money(sale.total, state.settings.currency)}`);
      saveState();
      toast(`Sales order SO-${sale.id} created. Stock will deduct on fulfilment.`);
      rerender();
    }
  });
  bindItemRows(form, 'sale');
}

export function openSupplierForm(supplierId = null) {
  const supplier = supplierId ? supplierById(supplierId) : null;
  openModal({
    title: supplier ? 'Edit supplier' : 'Add supplier',
    submitText: supplier ? 'Save changes' : 'Add supplier',
    wide: true,
    body: `<div class="form-grid">
      ${field('Supplier name *', `<input class="input" name="name" required value="${esc(supplier?.name || '')}">`)}
      ${field('Company name', `<input class="input" name="company" value="${esc(supplier?.company || '')}">`)}
      ${field('Phone', `<input class="input" name="phone" value="${esc(supplier?.phone || '')}">`)}
      ${field('Email', `<input class="input" name="email" type="email" value="${esc(supplier?.email || '')}">`)}
      ${field('GST number', `<input class="input" name="gst" value="${esc(supplier?.gst || '')}">`)}
      ${field('Contact person', `<input class="input" name="contact" value="${esc(supplier?.contact || '')}">`)}
      ${field('Status', `<select class="input" name="status"><option value="active" ${supplier?.status !== 'archived' ? 'selected' : ''}>Active</option><option value="archived" ${supplier?.status === 'archived' ? 'selected' : ''}>Archived</option></select>`)}
      ${field('Address', `<textarea class="input" name="address" rows="2">${esc(supplier?.address || '')}</textarea>`, true)}
      ${field('Notes', `<textarea class="input" name="notes" rows="2">${esc(supplier?.notes || '')}</textarea>`, true)}
    </div>`,
    onSubmit: data => {
      const values = Object.fromEntries(['name','company','phone','email','gst','contact','status','address','notes'].map(key => [key, String(data.get(key) || '').trim()]));
      if (supplier) {
        Object.assign(supplier, values);
        addActivity('Supplier updated', supplier.name);
        toast('Supplier updated.');
      } else {
        const created = { id: nextId('supplier'), ...values, createdAt: new Date().toISOString() };
        state.suppliers.unshift(created);
        addActivity('Supplier created', created.name);
        toast('Supplier added.');
      }
      saveState();
      rerender();
    }
  });
}

export function openWarehouseForm(warehouseId = null) {
  const warehouse = warehouseId ? warehouseById(warehouseId) : null;
  openModal({
    title: warehouse ? 'Edit warehouse' : 'Add warehouse',
    submitText: warehouse ? 'Save changes' : 'Add warehouse',
    wide: true,
    body: `<div class="form-grid">
      ${field('Warehouse name *', `<input class="input" name="name" required value="${esc(warehouse?.name || '')}">`)}
      ${field('Warehouse code *', `<input class="input" name="code" required value="${esc(warehouse?.code || '')}" placeholder="WH-MAIN">`)}
      ${field('Contact person', `<input class="input" name="contact" value="${esc(warehouse?.contact || '')}">`)}
      ${field('Phone', `<input class="input" name="phone" value="${esc(warehouse?.phone || '')}">`)}
      ${field('Email', `<input class="input" name="email" type="email" value="${esc(warehouse?.email || '')}">`)}
      ${field('Status', `<select class="input" name="status"><option value="active" ${warehouse?.status !== 'archived' ? 'selected' : ''}>Active</option><option value="archived" ${warehouse?.status === 'archived' ? 'selected' : ''}>Archived</option></select>`)}
      ${field('Address', `<textarea class="input" name="address" rows="2">${esc(warehouse?.address || '')}</textarea>`, true)}
      ${field('Description', `<textarea class="input" name="description" rows="2">${esc(warehouse?.description || '')}</textarea>`, true)}
    </div>`,
    onSubmit: data => {
      const code = String(data.get('code')).trim().toUpperCase();
      if (state.warehouses.some(item => item.code.toLowerCase() === code.toLowerCase() && item.id !== warehouse?.id)) {
        throw new Error(`Warehouse code ${code} already exists.`);
      }
      const values = {
        name: String(data.get('name')).trim(), code,
        contact: String(data.get('contact') || '').trim(),
        phone: String(data.get('phone') || '').trim(),
        email: String(data.get('email') || '').trim(),
        status: String(data.get('status')),
        address: String(data.get('address') || '').trim(),
        description: String(data.get('description') || '').trim()
      };
      if (warehouse) {
        Object.assign(warehouse, values);
        addActivity('Warehouse updated', warehouse.name);
        toast('Warehouse updated.');
      } else {
        const created = { id: nextId('warehouse'), ...values };
        state.warehouses.unshift(created);
        if (!state.settings.defaultWarehouseId) state.settings.defaultWarehouseId = created.id;
        addActivity('Warehouse created', created.name);
        toast('Warehouse added.');
      }
      saveState();
      rerender();
    }
  });
}

export function openTransferForm(productId = null) {
  if (activeWarehouses().length < 2) return toast('Add at least two active warehouses for transfer.', 'error');
  openModal({
    title: 'Transfer stock between warehouses',
    submitText: 'Transfer stock',
    body: `<div class="form-grid">
      ${field('Product *', `<select class="input" name="productId" required>${options(activeProducts(), productId, 'Select product')}</select>`, true)}
      ${field('From warehouse *', `<select class="input" name="fromId" required>${options(activeWarehouses(), state.settings.defaultWarehouseId, 'Select source')}</select>`)}
      ${field('To warehouse *', `<select class="input" name="toId" required>${options(activeWarehouses(), null, 'Select destination')}</select>`)}
      ${field('Quantity *', '<input class="input" name="qty" type="number" min="1" step="1" required>')}
      ${field('Notes', '<input class="input" name="notes" placeholder="Reason for transfer">')}
    </div>
    <p class="kpi-note">Both warehouses update together. If source stock is insufficient, neither warehouse changes.</p>`,
    onSubmit: data => {
      transferStock({
        productId: Number(data.get('productId')),
        fromId: Number(data.get('fromId')),
        toId: Number(data.get('toId')),
        qty: Number(data.get('qty')),
        notes: String(data.get('notes') || '').trim()
      });
      toast('Warehouse transfer completed.');
      rerender();
    }
  });
}

export function openAdminPasswordForm(onSuccess) {
  openModal({
    title: 'Admin Panel',
    submitText: 'Unlock Admin Panel',
    body: `
      <div class="form-grid">
        ${field('Admin password *', '<input class="input" name="password" type="password" required autocomplete="current-password" placeholder="Enter admin password">', true, 'This panel is hidden inside Settings and Developer Options.')}
      </div>`,
    onSubmit: data => {
      if (String(data.get('password')) !== 'Haziqsi3034B') {
        throw new Error('Wrong admin password.');
      }
      sessionStorage.setItem('stockflow_admin_unlocked', 'yes');
      addActivity('Admin panel unlocked', 'Hidden admin panel opened from Developer Options');
      saveState();
      toast('Admin Panel unlocked.');
      onSuccess();
    }
  });
}
