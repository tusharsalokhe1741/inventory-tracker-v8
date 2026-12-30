import { $, esc, money } from './utils.js';
import { state } from './store.js';
import { icon as svgIcon } from './icons.js';

export function toast(message, type = 'success') {
  const root = $('#toast-root');
  const element = document.createElement('div');
  element.className = `toast ${type}`;
  element.textContent = message;
  root.appendChild(element);
  setTimeout(() => {
    element.classList.add('leaving');
    setTimeout(() => element.remove(), 620);
  }, 3400);
}

export function closeModal() {
  const root = $('#modal-root');
  const backdrop = root.querySelector('.modal-backdrop');
  if (!backdrop) {
    root.innerHTML = '';
    return;
  }
  if (backdrop.classList.contains('closing')) return;
  backdrop.classList.add('closing');
  setTimeout(() => {
    if (root.firstElementChild === backdrop) root.innerHTML = '';
  }, 520);
}

export function openModal({ title, body, submitText = 'Save', wide = false, onSubmit }) {
  const root = $('#modal-root');
  root.innerHTML = `
    <div class="modal-backdrop" data-close-modal>
      <form class="modal ${wide ? 'wide' : ''}" id="modal-form">
        <div class="modal-head">
          <h3>${esc(title)}</h3>
          <button class="icon-btn" type="button" data-close-modal-btn aria-label="Close"><span class="btn-icon">${svgIcon('x')}</span></button>
        </div>
        <div class="modal-body">${body}</div>
        <div class="modal-foot">
          <button class="btn" type="button" data-close-modal-btn>Cancel</button>
          <button class="btn primary" type="submit">${esc(submitText)}</button>
        </div>
      </form>
    </div>`;

  const form = $('#modal-form');
  root.querySelectorAll('[data-close-modal-btn]').forEach(button => {
    button.addEventListener('click', closeModal);
  });
  root.querySelector('[data-close-modal]').addEventListener('mousedown', event => {
    if (event.target === event.currentTarget) closeModal();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submitButton = form.querySelector('[type="submit"]');
    submitButton.disabled = true;
    try {
      const result = await onSubmit(new FormData(form), form);
      if (result !== false) closeModal();
    } catch (error) {
      toast(error.message || 'Something went wrong.', 'error');
    } finally {
      submitButton.disabled = false;
    }
  });
  setTimeout(() => form.querySelector('input,select,textarea')?.focus(), 260);
  return form;
}

export function confirmDialog(title, message, confirmText = 'Confirm') {
  return new Promise(resolve => {
    const root = $('#confirm-root');
    root.innerHTML = `
      <div class="modal-backdrop" style="z-index:110">
        <div class="modal confirm-modal" role="alertdialog" aria-modal="true">
          <div class="modal-head"><h3>${esc(title)}</h3></div>
          <div class="modal-body"><p class="sub" style="margin:0">${esc(message)}</p></div>
          <div class="modal-foot">
            <button class="btn" id="confirm-cancel">Cancel</button>
            <button class="btn danger" id="confirm-ok">${esc(confirmText)}</button>
          </div>
        </div>
      </div>`;
    const backdrop = root.querySelector('.modal-backdrop');
    const finish = value => {
      if (backdrop.classList.contains('closing')) return;
      backdrop.classList.add('closing');
      setTimeout(() => {
        if (root.firstElementChild === backdrop) root.innerHTML = '';
        resolve(value);
      }, 520);
    };
    $('#confirm-cancel').addEventListener('click', () => finish(false));
    $('#confirm-ok').addEventListener('click', () => finish(true));
  });
}

export function badge(text) {
  const value = String(text || '-').replaceAll('_', ' ');
  const key = value.toLowerCase();
  let tone = '';
  if (['active','healthy','received','fulfilled','paid','completed','success','in stock'].includes(key)) tone = 'green';
  if (['low','partially received','partial','confirmed','ordered','pending','draft'].includes(key)) tone = 'amber';
  if (['out','out of stock','cancelled','refunded','archived'].includes(key)) tone = 'red';
  if (['grey','inactive'].includes(key)) tone = 'grey';
  return `<span class="badge ${tone}">${esc(value)}</span>`;
}

export function stockBadge(product, qty) {
  if (qty <= 0) return badge('out of stock');
  if (qty <= product.minStock) return badge('low');
  return badge('healthy');
}

export function emptyState(title, message, actionHtml = '') {
  return `<div class="empty"><strong>${esc(title)}</strong><span>${esc(message)}</span>${actionHtml ? `<div style="margin-top:16px">${actionHtml}</div>` : ''}</div>`;
}

export function pageHead(title, description, actions = '') {
  return `
    <div class="page-head">
      <div><span class="page-eyebrow">StockFlow Workspace</span><h2>${esc(title)}</h2><p>${esc(description)}</p></div>
      <div class="actions">${actions}</div>
    </div>`;
}

const statIconByLabel = [
  [/product|inventory/i, 'box'],
  [/stock|unit|movement|exchange/i, 'exchange'],
  [/purchase/i, 'download'],
  [/sale|revenue|order/i, 'trending'],
  [/supplier/i, 'users'],
  [/warehouse/i, 'warehouse'],
  [/alert|low|out/i, 'alert'],
  [/value|profit|amount|tax|₹/i, 'rupee'],
  [/report/i, 'chart'],
  [/categor/i, 'layers'],
  [/notification/i, 'bell'],
  [/admin|system|security/i, 'shield'],
  [/data|backup/i, 'database']
];

function statIconName(label, icon) {
  const text = `${label || ''} ${icon || ''}`;
  return statIconByLabel.find(([pattern]) => pattern.test(text))?.[1] || 'sparkles';
}

export function statCard({ label, value, hint, icon, nav }) {
  return `
    <button class="card stat-card" ${nav ? `data-nav="${nav}"` : ''}>
      <span class="stat-icon">${svgIcon(statIconName(label, icon))}</span>
      <span class="label">${esc(label)}</span>
      <div class="value">${esc(value)}</div>
      <span class="hint">${esc(hint)}</span>
    </button>`;
}

export function barChart(series) {
  const max = Math.max(1, ...series.flatMap(item => [item.purchase, item.sales]));
  return `
    <div class="chart" role="img" aria-label="Monthly purchase and sales chart">
      ${series.map(item => `
        <div class="bar-wrap" title="${esc(item.label)} purchase ${money(item.purchase, state.settings.currency)}, sales ${money(item.sales, state.settings.currency)}">
          <div style="display:flex;align-items:flex-end;gap:4px;height:82%">
            <div class="bar" style="height:${Math.max(3, item.purchase / max * 100)}%"></div>
            <div class="bar sales" style="height:${Math.max(3, item.sales / max * 100)}%"></div>
          </div>
          <span class="bar-label">${esc(item.label)}</span>
        </div>`).join('')}
    </div>
    <div class="legend"><span><i></i>Purchases</span><span><i class="sales-dot"></i>Sales</span></div>`;
}

const donutColors = ['var(--chart-1)','var(--chart-2)','var(--chart-3)','var(--chart-4)','var(--chart-5)','var(--chart-6)','var(--chart-7)'];

export function donutChart(items) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (!total) return emptyState('No inventory value yet', 'Add products and stock to see category distribution.');
  let start = 0;
  const segments = items.map((item, index) => {
    const percent = item.value / total * 100;
    const segment = `${donutColors[index % donutColors.length]} ${start}% ${start + percent}%`;
    start += percent;
    return segment;
  }).join(',');
  return `
    <div class="donut-layout">
      <div class="donut" style="background:conic-gradient(${segments})">
        <div class="donut-hole">${money(total, state.settings.currency)}<br><small style="color:var(--muted)">stock value</small></div>
      </div>
      <div class="list">
        ${items.map((item, index) => `
          <div class="list-row">
            <span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${donutColors[index % donutColors.length]};margin-right:8px"></i>${esc(item.label)}</span>
            <strong>${money(item.value, state.settings.currency)}</strong>
          </div>`).join('')}
      </div>
    </div>`;
}

export function options(items, selectedId, placeholder = 'Select') {
  return `<option value="">${esc(placeholder)}</option>` + items.map(item =>
    `<option value="${item.id}" ${Number(selectedId) === item.id ? 'selected' : ''}>${esc(item.name)}</option>`
  ).join('');
}

export function productThumb(product) {
  if (product.image) return `<span class="thumb"><img src="${esc(product.image)}" alt=""></span>`;
  return `<span class="thumb thumb-icon">${svgIcon('box')}<small>${esc(product.name.slice(0, 1).toUpperCase())}</small></span>`;
}
