const paths = {
  home: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9.5V20.5h13V9.5"/><path d="M9.5 20.5v-6h5v6"/>',
  box: '<path d="M12 3.5 4.5 7.5v9L12 20.5l7.5-4v-9L12 3.5Z"/><path d="m4.5 7.5 7.5 4 7.5-4"/><path d="M12 11.5v9"/>',
  exchange: '<path d="M6.5 7h11"/><path d="m14.5 4 3 3-3 3"/><path d="M17.5 17h-11"/><path d="m9.5 14-3 3 3 3"/>',
  download: '<path d="M12 3.5v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 20.5h14"/>',
  trending: '<path d="M4 17.5 9.5 12l3.5 3.5L19.5 9"/><path d="M14.5 9h5v5"/>',
  users: '<circle cx="9" cy="8" r="3.4"/><path d="M3.8 20c.6-3.1 2.6-4.8 5.2-4.8s4.6 1.7 5.2 4.8"/><path d="M15.8 5.1a3.4 3.4 0 0 1 0 6.2"/><path d="M17.3 15.5c1.6.6 2.6 2 2.9 4.5"/>',
  warehouse: '<path d="M4 20.5V9.5L12 4l8 5.5v11"/><path d="M8 20.5v-8h8v8"/><path d="M8 16.5h8"/>',
  chart: '<path d="M5 20.5v-9"/><path d="M12 20.5V4.5"/><path d="M19 20.5v-6.5"/><path d="M3.5 20.5h17"/>',
  bell: '<path d="M6 16.5v-5a6 6 0 1 1 12 0v5l1.4 2.8H4.6L6 16.5Z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/>',
  sliders: '<path d="M4.5 7h9"/><path d="M17.5 7h2"/><circle cx="15.5" cy="7" r="2"/><path d="M4.5 12h3"/><path d="M11.5 12h8"/><circle cx="9.5" cy="12" r="2"/><path d="M4.5 17h10"/><path d="M18.5 17h1"/><circle cx="16.5" cy="17" r="2"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  palette: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-.8-.6-1.3-.6-2.1 0-.9.7-1.5 1.7-1.5H17a4.5 4.5 0 0 0 4.5-4.5C21.5 6.2 17.2 3.5 12 3.5Z"/><circle cx="7.5" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="11" cy="7" r="1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1" fill="currentColor" stroke="none"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  menu: '<path d="M4.5 7h15"/><path d="M4.5 12h15"/><path d="M4.5 17h15"/>',
  chevronDown: '<path d="m6 9.5 6 6 6-6"/>',
  chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
  alert: '<path d="M12 4 3.8 19h16.4L12 4Z"/><path d="M12 10v4"/><circle cx="12" cy="17" r=".8" fill="currentColor" stroke="none"/>',
  rupee: '<path d="M7 5h10"/><path d="M7 9h10"/><path d="M9 5c4.5 0 6.5 1.7 6.5 4S13.5 13 9 13l6.5 7"/>',
  layers: '<path d="m12 3.5 8.5 4.5L12 12.5 3.5 8 12 3.5Z"/><path d="m4.5 12.5 7.5 4 7.5-4"/><path d="m4.5 16.5 7.5 4 7.5-4"/>',
  truck: '<path d="M3.5 7h10.5v9.5H3.5z"/><path d="M14 10h3.5l3 3v3.5H14z"/><circle cx="7.5" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
  receipt: '<path d="M7 3.5h10v17l-1.7-1.3L13.7 20.5 12 19.2l-1.7 1.3-1.6-1.3L7 20.5v-17Z"/><path d="M10 8h4"/><path d="M10 12h4"/>',
  shield: '<path d="M12 3.5 19 6v5.5c0 4.4-2.8 7.4-7 9-4.2-1.6-7-4.6-7-9V6l7-2.5Z"/><path d="m9 11.8 2 2 4-4.3"/>',
  database: '<ellipse cx="12" cy="5.5" rx="7" ry="2.8"/><path d="M5 5.5v13c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8v-13"/><path d="M5 12c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8"/>',
  sparkles: '<path d="M12 4l1.4 4.1L17.5 9.5l-4.1 1.4L12 15l-1.4-4.1L6.5 9.5l4.1-1.4L12 4Z"/><path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/>',
  more: '<circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="m6 6 12 12"/><path d="M18 6 6 18"/>',
  leaf: '<path d="M5 19C5 11 10.5 5.5 19 5c.5 8.5-5 14-13 14"/><path d="M5 19c2.5-5 6-8.5 10.5-10.5"/>',
  waves: '<path d="M3 9c2.5-2.5 5-2.5 7.5 0S15.5 11.5 18 9l3-2.5"/><path d="M3 15c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0l3-2.5"/>',
  sun: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18"/>',
  moon: '<path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/>'
};

export function icon(name, className = '') {
  const body = paths[name] || paths.sparkles;
  return `<svg class="sf-icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(element => {
    if (element.dataset.iconReady === 'yes') return;
    element.innerHTML = icon(element.dataset.icon);
    element.dataset.iconReady = 'yes';
  });
}
