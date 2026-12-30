import {
  state, saveState, replaceState, resetDemoData, clearAllData, nextId,
  productById, supplierById, warehouseById, purchaseById, saleById,
  fulfillSale, addActivity, addNotification, stockOf
} from './store.js';
import { renderRoute, routeTitles, filters, getCurrentReportRows } from './pages.js';
import {
  openProductForm, openCategoryForm, archiveProduct, deleteProduct,
  openStockForm, openPurchaseForm, openReceivePurchaseForm, openSaleForm,
  openSupplierForm, openWarehouseForm, openTransferForm, openAdminPasswordForm
} from './forms.js';
import { toast, confirmDialog } from './ui.js';
import { $, $$, esc, initials, downloadFile, toCSV, parseCSV, rupeesToPaise } from './utils.js';
import { initFirebaseSync } from './firebase-sync.js';
import { hydrateIcons, icon } from './icons.js';

let currentRoute = 'dashboard';
let currentId = null;
let routeAnimationTimer = null;
let routeTransitionToken = 0;
let searchController = null;

const THEMES = [
  { id: 'emerald', label: 'Emerald' },
  { id: 'emerald-dark', label: 'Emerald Night' },
  { id: 'ocean', label: 'Ocean Mist' },
  { id: 'midnight', label: 'Midnight Dark' }
];

function normalizeTheme(value) {
  if (value === 'light' || value === 'forest') return 'emerald';
  if (value === 'dark' || value === 'forest-dark') return 'emerald-dark';
  if (value === 'sunset') return 'midnight';
  return THEMES.some(theme => theme.id === value) ? value : 'emerald';
}

function currentTheme() {
  return normalizeTheme(state.settings.theme);
}

function applyTheme() {
  const theme = currentTheme();
  state.settings.theme = theme;
  document.documentElement.dataset.theme = theme;
  const label = THEMES.find(item => item.id === theme)?.label || 'Emerald';
  const profileLabel = $('#profile-theme-label');
  if (profileLabel) profileLabel.textContent = label;
  const themeButton = $('#theme-btn');
  if (themeButton) themeButton.title = `Theme: ${label}. Tap for next theme`;
  document.querySelectorAll('[data-theme-value]').forEach(button => {
    const active = button.dataset.themeValue === theme;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const themeSelect = document.querySelector('#settings-form [name="theme"]');
  if (themeSelect) themeSelect.value = theme;
}

function updateChrome() {
  const unread = state.notifications.filter(item => !item.isRead).length;
  ['#side-notification-count', '#top-notification-count'].forEach(selector => {
    const element = $(selector);
    element.hidden = unread === 0;
    element.textContent = unread;
  });
  $('#sidebar-business-name').textContent = state.settings.businessName || 'StockFlow Business';
  $('#sidebar-business-meta').textContent = `${state.settings.currency || 'INR'} · Tax ${state.settings.taxRate || 0}%`;
  $('#admin-name').textContent = state.settings.adminName || 'Admin';
  $('#admin-avatar').textContent = initials(state.settings.adminName || 'Admin');
  $('#profile-name').textContent = state.settings.adminName || 'Admin';
  $('#profile-avatar').textContent = initials(state.settings.adminName || 'Admin');
  $('#profile-business').textContent = state.settings.businessName || 'StockFlow Business';
  const title = routeTitles[currentRoute] || 'Dashboard';
  $('#page-title').textContent = title;
  $('#breadcrumb-page').textContent = title;
  document.title = `${title} | StockFlow`;
  $$('.nav-item[data-nav]').forEach(item => {
    const route = item.dataset.nav;
    const active = route === currentRoute || currentRoute.startsWith(`${route.slice(0, -1)}-detail`) ||
      (route === 'products' && currentRoute === 'product-detail') ||
      (route === 'purchases' && currentRoute === 'purchase-detail') ||
      (route === 'sales' && currentRoute === 'sale-detail') ||
      (route === 'suppliers' && currentRoute === 'supplier-detail') ||
      (route === 'warehouses' && currentRoute === 'warehouse-detail') ||
      (route === 'settings' && currentRoute === 'admin');
    item.classList.toggle('active', active);
  });
  $$('.mobile-nav button[data-nav]').forEach(item => {
    item.classList.toggle('active', item.dataset.nav === currentRoute);
  });
}

function render({ keepScroll = false, animate = false } = {}) {
  const scrollY = window.scrollY;
  const view = $('#view');
  applyTheme();
  view.dataset.route = currentRoute;
  view.classList.remove('route-leaving', 'route-entering', 'route-soft');
  view.innerHTML = renderRoute(currentRoute, currentId);
  hydrateIcons(view);
  applyTheme();
  updateChrome();
  bindPageInputs();
  if (animate) {
    clearTimeout(routeAnimationTimer);
    void view.offsetWidth;
    view.classList.add(animate === 'soft' ? 'route-soft' : 'route-entering');
    routeAnimationTimer = setTimeout(() => {
      view.classList.remove('route-entering', 'route-soft');
    }, animate === 'soft' ? 650 : 700);
  }
  if (keepScroll) window.scrollTo({ top: scrollY });
  else window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeProfile() {
  document.body.classList.remove('profile-open');
  $('#profile-btn')?.setAttribute('aria-expanded', 'false');
  $('#profile-panel')?.setAttribute('aria-hidden', 'true');
}

function toggleProfile() {
  const willOpen = !document.body.classList.contains('profile-open');
  if (willOpen) closeSearchPanel();
  document.body.classList.toggle('profile-open', willOpen);
  $('#profile-btn')?.setAttribute('aria-expanded', String(willOpen));
  $('#profile-panel')?.setAttribute('aria-hidden', String(!willOpen));
}

function closeSearchPanel({ blur = false } = {}) {
  const input = $('#global-search');
  const overlay = $('#search-overlay');
  document.body.classList.remove('search-open');
  $('#search-trigger')?.setAttribute('aria-expanded', 'false');
  if (blur) input?.blur();
  if (!overlay || !overlay.classList.contains('open')) return;
  overlay.classList.remove('open');
  overlay.classList.add('closing');
  setTimeout(() => {
    overlay.classList.remove('closing');
    overlay.setAttribute('aria-hidden', 'true');
  }, 540);
}

function openSearchPanel(query = '') {
  if (searchController) searchController.open(query);
}

function navigate(route, id = null) {
  const nextId = id ? Number(id) : null;
  document.body.classList.remove('sidebar-open');
  closeProfile();
  closeSearchPanel({ blur: true });

  if (route === currentRoute && nextId === currentId) {
    render({ animate: 'soft' });
    return;
  }

  currentRoute = route;
  currentId = nextId;
  const hash = currentId ? `#/${route}/${currentId}` : `#/${route}`;
  if (location.hash !== hash) history.pushState(null, '', hash);
  updateChrome();

  const view = $('#view');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || !view.innerHTML.trim()) {
    render({ animate: 'page' });
    return;
  }

  const token = ++routeTransitionToken;
  view.classList.remove('route-entering', 'route-soft');
  view.classList.add('route-leaving');
  setTimeout(() => {
    if (token !== routeTransitionToken) return;
    render({ animate: 'page' });
  }, 340);
}

function setTheme(nextTheme, sourceElement = $('#theme-btn')) {
  const theme = normalizeTheme(nextTheme);
  if (theme === currentTheme()) {
    applyTheme();
    return;
  }
  const rect = sourceElement?.getBoundingClientRect();
  if (rect) {
    document.documentElement.style.setProperty('--theme-x', `${rect.left + rect.width / 2}px`);
    document.documentElement.style.setProperty('--theme-y', `${rect.top + rect.height / 2}px`);
  }
  document.body.classList.add('theme-switching');

  const apply = () => {
    state.settings.theme = theme;
    applyTheme();
    saveState();
    updateChrome();
  };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (document.startViewTransition && !reduceMotion) {
    const transition = document.startViewTransition(apply);
    transition.finished.finally(() => document.body.classList.remove('theme-switching'));
  } else {
    document.documentElement.classList.add('theme-animating');
    apply();
    setTimeout(() => {
      document.documentElement.classList.remove('theme-animating');
      document.body.classList.remove('theme-switching');
    }, 700);
  }
}

function toggleTheme(sourceElement = $('#theme-btn')) {
  const index = THEMES.findIndex(theme => theme.id === currentTheme());
  const nextTheme = THEMES[(index + 1) % THEMES.length].id;
  setTheme(nextTheme, sourceElement);
}

function readHash() {
  const parts = location.hash.replace(/^#\//, '').split('/').filter(Boolean);
  if (parts.length) {
    currentRoute = parts[0];
    currentId = parts[1] ? Number(parts[1]) : null;
  }
}

function setFilter(path, value) {
  const parts = path.split('.');
  let target = filters;
  for (let i = 0; i < parts.length - 1; i++) target = target[parts[i]];
  const key = parts.at(-1);
  target[key] = path === 'dashboardMonths' ? Number(value) : value;
  if (parts[0] === 'products' && key !== 'page') filters.products.page = 1;
  if (parts[0] === 'stock' && key !== 'page') filters.stock.page = 1;
}

function bindPageInputs() {
  const csvInput = $('#product-csv-input');
  if (csvInput) csvInput.addEventListener('change', importProductsCSV);
  const backupInput = $('#backup-input');
  if (backupInput) backupInput.addEventListener('change', importBackup);
  const settingsForm = $('#settings-form');
  if (settingsForm) settingsForm.addEventListener('submit', saveSettings);
}

async function importProductsCSV(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const rows = parseCSV(await file.text());
    if (rows.length < 2) throw new Error('CSV file has no product rows.');
    const headers = rows[0].map(header => header.trim());
    const required = ['name','sku','category','brand','purchasePrice','sellingPrice','minStock','unit'];
    const missing = required.filter(header => !headers.includes(header));
    if (missing.length) throw new Error(`Missing CSV columns: ${missing.join(', ')}`);
    let imported = 0;
    let skipped = 0;
    rows.slice(1).forEach(row => {
      const data = Object.fromEntries(headers.map((header, index) => [header, row[index] || '']));
      if (!data.name || !data.sku || state.products.some(product => product.sku.toLowerCase() === data.sku.toLowerCase())) {
        skipped++;
        return;
      }
      if (!state.categories.some(category => category.name.toLowerCase() === data.category.toLowerCase())) {
        state.categories.push({ id: nextId('category'), name: data.category || 'General', archived: false });
      }
      state.products.unshift({
        id: nextId('product'), name: data.name, sku: data.sku, barcode: data.barcode || '',
        category: data.category || 'General', brand: data.brand || '', description: data.description || '',
        purchasePrice: rupeesToPaise(data.purchasePrice), sellingPrice: rupeesToPaise(data.sellingPrice),
        minStock: Number(data.minStock || 0), unit: data.unit || 'pcs', supplierId: null,
        status: 'active', image: '', createdAt: new Date().toISOString()
      });
      imported++;
    });
    addActivity('Products imported from CSV', `${imported} imported, ${skipped} skipped`);
    saveState();
    toast(`${imported} products imported. ${skipped} duplicate or invalid rows skipped.`);
    render({ keepScroll: true });
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    event.target.value = '';
  }
}

async function importBackup(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed.settings || !Array.isArray(parsed.products) || !Array.isArray(parsed.movements)) {
      throw new Error('This is not a valid StockFlow backup file.');
    }
    const ok = await confirmDialog('Restore backup?', 'Current StockFlow data in this browser will be replaced by the backup file.', 'Restore');
    if (!ok) return;
    replaceState(parsed);
    toast('Backup restored.');
    render();
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    event.target.value = '';
  }
}

function saveSettings(event) {
  event.preventDefault();
  const previousTheme = state.settings.theme;
  const data = new FormData(event.currentTarget);
  Object.assign(state.settings, {
    businessName: String(data.get('businessName')).trim(),
    adminName: String(data.get('adminName')).trim(),
    email: String(data.get('email') || '').trim(),
    phone: String(data.get('phone') || '').trim(),
    address: String(data.get('address') || '').trim(),
    currency: String(data.get('currency')),
    taxRate: Number(data.get('taxRate') || 0),
    defaultWarehouseId: data.get('defaultWarehouseId') ? Number(data.get('defaultWarehouseId')) : null,
    theme: normalizeTheme(String(data.get('theme'))),
    lowStockAlerts: data.get('lowStockAlerts') === 'on'
  });
  if (previousTheme !== state.settings.theme) {
    document.documentElement.classList.add('theme-animating');
    setTimeout(() => document.documentElement.classList.remove('theme-animating'), 700);
  }
  addActivity('Settings updated', state.settings.businessName);
  saveState();
  toast('Settings saved.');
  render({ keepScroll: true });
}

async function handleAction(action, element) {
  const id = element.dataset.id ? Number(element.dataset.id) : null;
  try {
    switch (action) {
      case 'add-product': openProductForm(); break;
      case 'edit-product': openProductForm(id); break;
      case 'archive-product': await archiveProduct(id); break;
      case 'delete-product': await deleteProduct(id); break;
      case 'add-category': openCategoryForm(); break;
      case 'archive-category': {
        const category = state.categories.find(item => item.id === id);
        if (category) {
          category.archived = true;
          addActivity('Category archived', category.name);
          saveState();
          toast('Category archived.');
          render({ keepScroll: true });
        }
        break;
      }
      case 'export-products': {
        const rows = [['name','sku','barcode','category','brand','purchasePrice','sellingPrice','minStock','unit','currentStock','status'],
          ...state.products.map(product => [product.name, product.sku, product.barcode, product.category, product.brand,
            product.purchasePrice / 100, product.sellingPrice / 100, product.minStock, product.unit, stockOf(product.id), product.status])];
        downloadFile('stockflow-products.csv', toCSV(rows), 'text/csv;charset=utf-8');
        toast('Products CSV downloaded.');
        break;
      }
      case 'stock-in': openStockForm('in', id); break;
      case 'stock-out': openStockForm('out', id); break;
      case 'stock-adjust': openStockForm('adjust', id); break;
      case 'transfer': openTransferForm(id); break;
      case 'add-purchase': openPurchaseForm(); break;
      case 'receive-purchase': openReceivePurchaseForm(id); break;
      case 'purchase-order': {
        const order = purchaseById(id);
        if (order?.status === 'draft') {
          order.status = 'ordered';
          addActivity('Purchase marked ordered', `PO-${order.id}`);
          addNotification('info', `Purchase ordered: PO-${order.id}`, 'Goods are awaiting delivery.', 'purchase', order.id);
          saveState();
          toast(`PO-${order.id} marked as ordered.`);
          render({ keepScroll: true });
        }
        break;
      }
      case 'purchase-cancel': {
        const order = purchaseById(id);
        if (order && await confirmDialog('Cancel purchase?', `PO-${order.id} will be cancelled. Already received stock will not be reversed.`, 'Cancel Purchase')) {
          order.status = 'cancelled';
          addActivity('Purchase cancelled', `PO-${order.id}`);
          saveState();
          toast('Purchase cancelled.');
          render({ keepScroll: true });
        }
        break;
      }
      case 'add-sale': openSaleForm(); break;
      case 'sale-confirm': {
        const order = saleById(id);
        if (order?.status === 'draft') {
          order.status = 'confirmed';
          addActivity('Sales order confirmed', `SO-${order.id} · ${order.customerName}`);
          saveState();
          toast(`SO-${order.id} confirmed. Stock will deduct on fulfilment.`);
          render({ keepScroll: true });
        }
        break;
      }
      case 'sale-fulfill': {
        const order = saleById(id);
        if (order && await confirmDialog('Fulfil sales order?', `Stock for SO-${order.id} will be deducted from ${warehouseById(order.warehouseId)?.name || 'selected warehouse'}.`, 'Fulfil Order')) {
          fulfillSale(id);
          toast('Order fulfilled. Stock deducted and reports updated.');
          render({ keepScroll: true });
        }
        break;
      }
      case 'sale-cancel': {
        const order = saleById(id);
        if (order && await confirmDialog('Cancel sales order?', `SO-${order.id} will be cancelled. No stock was deducted unless it was already fulfilled.`, 'Cancel Order')) {
          order.status = 'cancelled';
          addActivity('Sales order cancelled', `SO-${order.id} · ${order.customerName}`);
          saveState();
          toast('Sales order cancelled.');
          render({ keepScroll: true });
        }
        break;
      }
      case 'print-invoice': window.print(); break;
      case 'add-supplier': openSupplierForm(); break;
      case 'edit-supplier': openSupplierForm(id); break;
      case 'archive-supplier': {
        const supplier = supplierById(id);
        if (supplier && await confirmDialog('Archive supplier?', `${supplier.name} will remain in old purchase history.`, 'Archive')) {
          supplier.status = 'archived';
          addActivity('Supplier archived', supplier.name);
          saveState();
          toast('Supplier archived.');
          render({ keepScroll: true });
        }
        break;
      }
      case 'add-warehouse': openWarehouseForm(); break;
      case 'edit-warehouse': openWarehouseForm(id); break;
      case 'archive-warehouse': {
        const warehouse = warehouseById(id);
        if (warehouse && await confirmDialog('Archive warehouse?', `${warehouse.name} will remain in movement history.`, 'Archive')) {
          warehouse.status = 'archived';
          addActivity('Warehouse archived', warehouse.name);
          saveState();
          toast('Warehouse archived.');
          render({ keepScroll: true });
        }
        break;
      }
      case 'mark-all-notifications':
        state.notifications.forEach(item => { item.isRead = true; });
        saveState();
        toast('All notifications marked as read.');
        render({ keepScroll: true });
        break;
      case 'open-notification': {
        const item = state.notifications.find(notification => notification.id === id);
        if (!item) break;
        item.isRead = true;
        saveState();
        if (item.refType === 'product' && item.refId) navigate('product-detail', item.refId);
        else if (item.refType === 'purchase' && item.refId) navigate('purchase-detail', item.refId);
        else if (item.refType === 'warehouse' && item.refId) navigate('warehouse-detail', item.refId);
        else render({ keepScroll: true });
        break;
      }
      case 'open-search':
        openSearchPanel(element.dataset.query || '');
        break;
      case 'theme-toggle':
        toggleTheme(element);
        break;
      case 'theme-set':
        setTheme(element.dataset.themeValue, element);
        break;
      case 'open-admin':
        if (sessionStorage.getItem('stockflow_admin_unlocked') === 'yes') navigate('admin');
        else openAdminPasswordForm(() => navigate('admin'));
        break;
      case 'lock-admin':
        sessionStorage.removeItem('stockflow_admin_unlocked');
        toast('Admin Panel locked.');
        navigate('settings');
        break;
      case 'export-json':
        downloadFile('stockflow-backup.json', JSON.stringify(state, null, 2), 'application/json;charset=utf-8');
        toast('Backup JSON downloaded.');
        break;
      case 'reset-demo':
        if (await confirmDialog('Reset demo data?', 'Current data will be replaced with clearly labelled demo products, suppliers, warehouses, purchases and sales.', 'Reset Demo')) {
          resetDemoData();
          toast('Demo data loaded.');
          navigate('dashboard');
        }
        break;
      case 'clear-data':
        if (await confirmDialog('Clear all business data?', 'Products, stock, purchases, sales, suppliers and warehouses will be removed. Export a backup first if needed.', 'Clear All Data')) {
          clearAllData();
          toast('All business data cleared. Add warehouse, supplier and product to start.');
          navigate('settings');
        }
        break;
      case 'report-tab':
        filters.reports.type = element.dataset.report;
        render({ keepScroll: true, animate: 'soft' });
        break;
      case 'clear-report-dates':
        filters.reports.from = '';
        filters.reports.to = '';
        render({ keepScroll: true });
        break;
      case 'export-report':
        downloadFile(`stockflow-${filters.reports.type}-report.csv`, toCSV(getCurrentReportRows()), 'text/csv;charset=utf-8');
        toast('Report CSV downloaded.');
        break;
      case 'product-page':
        filters.products.page = Number(element.dataset.page);
        render({ keepScroll: true, animate: 'soft' });
        break;
      case 'movement-page':
        filters.stock.page = Number(element.dataset.page);
        render({ keepScroll: true, animate: 'soft' });
        break;
      default:
        break;
    }
  } catch (error) {
    toast(error.message || 'Something went wrong.', 'error');
  }
}

function setupGlobalSearch() {
  const trigger = $('#search-trigger');
  const mobileTrigger = $('#mobile-search-btn');
  const overlay = $('#search-overlay');
  const backdrop = $('#search-backdrop');
  const input = $('#global-search');
  const results = $('#search-results');
  let activeIndex = 0;

  const resultButton = item => `
    <button class="search-result" type="button" data-search-route="${item.route}" ${item.id ? `data-search-id="${item.id}"` : ''}>
      <span><strong>${esc(item.title)}</strong><br><span class="search-result-meta">${esc(item.meta)}</span></span>
      <span class="search-result-arrow">${icon('chevronRight')}</span>
    </button>`;

  const setActive = index => {
    const buttons = [...results.querySelectorAll('.search-result')];
    if (!buttons.length) return;
    activeIndex = (index + buttons.length) % buttons.length;
    buttons.forEach((button, buttonIndex) => button.classList.toggle('active', buttonIndex === activeIndex));
    buttons[activeIndex].scrollIntoView({ block: 'nearest' });
  };

  const renderResults = () => {
    const query = input.value.trim().toLowerCase();
    let matches = [];

    if (!query) {
      const low = state.products
        .filter(product => product.status === 'active' && stockOf(product.id) <= product.minStock)
        .slice(0, 3)
        .map(product => ({
          route: 'product-detail',
          id: product.id,
          title: product.name,
          meta: `Low stock · ${stockOf(product.id)} ${product.unit} left · ${product.sku}`
        }));
      matches = [
        { route: 'products', title: 'Products', meta: 'Open product catalogue' },
        { route: 'purchases', title: 'Purchases', meta: 'Purchase orders and receiving' },
        { route: 'sales', title: 'Sales & Orders', meta: 'Invoices and fulfilment' },
        { route: 'reports', title: 'Reports', meta: 'Stock, sales and profit reports' },
        ...low
      ];
    } else if (query === 'low' || query.includes('low stock')) {
      matches = state.products
        .filter(product => product.status === 'active' && stockOf(product.id) <= product.minStock)
        .slice(0, 8)
        .map(product => ({
          route: 'product-detail',
          id: product.id,
          title: product.name,
          meta: `${stockOf(product.id)} ${product.unit} left · minimum ${product.minStock} · ${product.sku}`
        }));
    } else {
      matches = [
        ...state.products
          .filter(product => [product.name, product.sku, product.barcode, product.brand, product.category]
            .some(value => String(value || '').toLowerCase().includes(query)))
          .slice(0, 6)
          .map(product => ({
            route: 'product-detail',
            id: product.id,
            title: product.name,
            meta: `Product · ${product.sku} · Stock ${stockOf(product.id)}`
          })),
        ...state.suppliers
          .filter(supplier => [supplier.name, supplier.company, supplier.phone]
            .some(value => String(value || '').toLowerCase().includes(query)))
          .slice(0, 3)
          .map(supplier => ({ route: 'supplier-detail', id: supplier.id, title: supplier.name, meta: `Supplier · ${supplier.company || supplier.phone || ''}` })),
        ...state.warehouses
          .filter(warehouse => [warehouse.name, warehouse.code, warehouse.address]
            .some(value => String(value || '').toLowerCase().includes(query)))
          .slice(0, 3)
          .map(warehouse => ({ route: 'warehouse-detail', id: warehouse.id, title: warehouse.name, meta: `Warehouse · ${warehouse.code}` })),
        ...state.purchases
          .filter(order => `po-${order.id}`.includes(query))
          .slice(0, 3)
          .map(order => ({ route: 'purchase-detail', id: order.id, title: `PO-${order.id}`, meta: `Purchase · ${order.status}` })),
        ...state.sales
          .filter(order => `so-${order.id}`.includes(query) || order.customerName.toLowerCase().includes(query) || String(order.phone || '').includes(query))
          .slice(0, 3)
          .map(order => ({ route: 'sale-detail', id: order.id, title: `SO-${order.id} · ${order.customerName}`, meta: `Sales · ${order.status}` }))
      ];
    }

    results.innerHTML = matches.length
      ? matches.map(resultButton).join('')
      : '<div class="search-empty"><strong>Nothing found.</strong><span>Try product name, SKU, supplier, PO or SO number.</span></div>';
    activeIndex = 0;
    setActive(0);
  };

  const open = (query = '') => {
    closeProfile();
    document.body.classList.add('search-open');
    overlay.classList.remove('closing');
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    trigger?.setAttribute('aria-expanded', 'true');
    if (query) input.value = query;
    renderResults();
    setTimeout(() => {
      input.focus();
      input.select();
    }, 90);
  };

  searchController = { open, renderResults };

  trigger?.addEventListener('click', () => open());
  mobileTrigger?.addEventListener('click', () => open());
  backdrop?.addEventListener('click', () => closeSearchPanel({ blur: true }));
  input.addEventListener('input', renderResults);

  overlay.querySelectorAll('[data-search-query]').forEach(button => {
    button.addEventListener('click', () => {
      input.value = button.dataset.searchQuery;
      renderResults();
      input.focus();
    });
  });

  results.addEventListener('click', event => {
    const button = event.target.closest('[data-search-route]');
    if (!button) return;
    closeSearchPanel({ blur: true });
    input.value = '';
    navigate(button.dataset.searchRoute, button.dataset.searchId || null);
  });

  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(activeIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(activeIndex - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      results.querySelectorAll('.search-result')[activeIndex]?.click();
    }
  });

  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (overlay.classList.contains('open')) closeSearchPanel({ blur: true });
      else open();
    }
  });
}

document.addEventListener('click', event => {
  if (!event.target.closest('#profile-panel, #profile-btn')) closeProfile();
  const nav = event.target.closest('[data-nav]');
  if (nav) {
    navigate(nav.dataset.nav, nav.dataset.id || null);
    return;
  }
  const action = event.target.closest('[data-action]');
  if (action) {
    if (action.closest('#profile-panel') && !['theme-toggle','theme-set'].includes(action.dataset.action)) closeProfile();
    handleAction(action.dataset.action, action);
  }
});

document.addEventListener('input', event => {
  const filter = event.target.closest('[data-filter]');
  if (!filter || filter.tagName === 'SELECT') return;
  const path = filter.dataset.filter;
  const cursor = filter.selectionStart;
  setFilter(path, filter.value);
  render({ keepScroll: true });
  const restored = document.querySelector(`[data-filter="${path}"]`);
  if (restored) {
    restored.focus();
    try { restored.setSelectionRange(cursor, cursor); } catch {}
  }
});

document.addEventListener('change', event => {
  const filter = event.target.closest('[data-filter]');
  if (filter) {
    setFilter(filter.dataset.filter, filter.value);
    render({ keepScroll: true });
    return;
  }
  const actionChange = event.target.closest('[data-action-change]');
  if (actionChange?.dataset.actionChange === 'sale-payment') {
    const order = saleById(actionChange.dataset.id);
    if (order) {
      order.paymentStatus = actionChange.value;
      addActivity('Payment status updated', `SO-${order.id} is now ${order.paymentStatus}`);
      saveState();
      toast('Payment status updated.');
      render({ keepScroll: true });
    }
  }
});

$('#menu-btn').addEventListener('click', () => {
  if (window.innerWidth <= 900) document.body.classList.toggle('sidebar-open');
  else document.body.classList.toggle('sidebar-collapsed');
});
$('#sidebar-backdrop').addEventListener('click', () => document.body.classList.remove('sidebar-open'));
$('#mobile-more-btn').addEventListener('click', () => document.body.classList.add('sidebar-open'));
$('#theme-btn').addEventListener('click', event => toggleTheme(event.currentTarget));
$('#profile-btn').addEventListener('click', toggleProfile);
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  closeProfile();
  closeSearchPanel({ blur: true });
  document.body.classList.remove('sidebar-open');
});

window.addEventListener('popstate', () => {
  readHash();
  closeProfile();
  closeSearchPanel({ blur: true });
  render({ animate: 'page' });
});
window.addEventListener('stockflow:rerender', () => render({ keepScroll: true }));
window.addEventListener('stockflow:state-changed', updateChrome);

hydrateIcons();
readHash();
render({ animate: 'page' });
initFirebaseSync();
setupGlobalSearch();
