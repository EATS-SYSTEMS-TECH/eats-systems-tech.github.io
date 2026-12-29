const paths = {
  all: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  new: '<path d="M4 4h16v16H4zM4 13h4l2 3h4l2-3h4M8 8h8"/>',
  contacted: '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-2 2V11.5a9.5 9.5 0 1 1 19 0ZM7 10h10M7 14h6"/>',
  confirmed: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="m8 12 3 3 5-6"/>',
  shipped: '<path d="M2 17V5h12v12H8m-5 0H2m12-9h4l4 5v4h-1m-5 0h-2"/><circle cx="5.5" cy="18" r="2.5"/><circle cx="18.5" cy="18" r="2.5"/>',
  delivered: '<path d="m3 7 9-5 9 5v5m-9 1v-1L3 7v10l8 4M12 12l9-5m-4.5 2.5-9-5M14 18l2.5 2.5L22 15"/>',
  cancelled: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>',
  refresh: '<path d="M20 4v6h-6m6-1a8 8 0 1 0 0 7"/>',
  waiting: '<rect x="7" y="2" width="8" height="4" rx="1"/><path d="M7 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5M15 3h2a2 2 0 0 1 2 2v3M7 10h4m-4 4h1"/><circle cx="17" cy="16.5" r="5.5"/><path d="M17 14v3l2 1"/>',
  box: '<path d="m3 7 9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5m-9 5v10M7.5 4.5l9 5V14"/>',
  arrow: '<path d="m9 5 7 7-7 7"/>',
  grip: '<path stroke-width="3.5" d="M8 5h.01M16 5h.01M8 12h.01M16 12h.01M8 19h.01M16 19h.01"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  sales: '<path d="M4 5h16a1 1 0 0 1 1 1v3a3 3 0 0 0 0 6v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a3 3 0 0 0 0-6V6a1 1 0 0 1 1-1ZM15 9l-6 6M9.5 9.5h.01M14.5 14.5h.01"/>',
  income: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  edit: '<path d="m4 20 1-5L16 4l4 4L9 19l-5 1ZM13.5 6.5l4 4"/>',
  erase: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
};

export function reservationAdminIcon(name) {
  const icon = document.createElement("span");
  icon.className = "reservation-admin-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    (paths[name] ?? paths.all) + "</svg>";
  return icon;
}
