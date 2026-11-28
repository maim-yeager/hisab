/**
 * Small rendering helpers shared by every view. Everything is plain strings +
 * innerHTML, so every interpolated value goes through esc() first.
 */

import { formatDate, money } from "./format.js";

const ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
};

export function esc(value) {
  if (value == null) return "";
  return String(value).replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

/* ---------- icons ---------- */

const ICONS = {
  overview:
    '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  products:
    '<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="M3 8l9 5 9-5"/><path d="M12 13v8"/>',
  sales:
    '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6"/><path d="M9 12h6"/>',
  customers:
    '<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1"/><path d="M16 5.5a3 3 0 0 1 0 5.6"/><path d="M18 20v-1a5.6 5.6 0 0 0-2.4-4.6"/>',
  suppliers:
    '<path d="M3 7h10v9H3z"/><path d="M13 10h4l3 3v3h-7z"/><circle cx="7" cy="18.5" r="1.6"/><circle cx="17" cy="18.5" r="1.6"/>',
  expenses:
    '<path d="M3 7.5h15a3 3 0 0 1 3 3v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9Z"/><path d="M3 7.5V6a2 2 0 0 1 2-2h10"/><circle cx="17" cy="13.5" r="1.4"/>',
  repairs:
    '<path d="M14.5 3.5a4.5 4.5 0 0 0-5.9 5.7L3.5 14.3l4.2 4.2 5.1-5.1a4.5 4.5 0 0 0 5.7-5.9l-2.9 2.9-2.1-2.1 2.9-2.9Z"/>',
  account:
    '<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-1.2a7 7 0 0 1 14 0V21"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
  download: '<path d="M12 4v10"/><path d="M8 11l4 4 4-4"/><path d="M4 19h16"/>',
  box: '<path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7Z"/>',
  analytics:
    '<path d="M4 20V6"/><path d="M4 20h16"/><rect x="7" y="12" width="3" height="5" rx="1"/><rect x="12" y="8" width="3" height="9" rx="1"/><rect x="17" y="4" width="3" height="13" rx="1"/>',
  dues: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1.3"/>',
  inventory:
    '<path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7Z"/><path d="M8 10.5v4"/><path d="M16 10.5v4"/>',
  report:
    '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M9 17h4"/>',
  printer:
    '<path d="M7 8V4h10v4"/><rect x="4" y="8" width="16" height="7" rx="2"/><path d="M7 15h10v5H7z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="M5 5l1.5 1.5"/><path d="M17.5 17.5L19 19"/><path d="M19 5l-1.5 1.5"/><path d="M6.5 17.5L5 19"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/>',
  alert: '<path d="M12 4 3 20h18L12 4Z"/><path d="M12 10v4"/><path d="M12 17h.01"/>'
};

export function icon(name, className = "") {
  const body = ICONS[name] || ICONS.box;
  const cls = className ? ` class="${esc(className)}"` : "";
  return `<svg${cls} viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
}

/* ---------- building blocks ---------- */

export function kpiCard({ label, value, note, accent = "var(--indigo-light)" }) {
  return `
    <article class="kpi" style="--accent:${accent}">
      <span class="kpi-label">${esc(label)}</span>
      <span class="kpi-value">${esc(value)}</span>
      ${note ? `<span class="kpi-note">${esc(note)}</span>` : ""}
    </article>`;
}

export function badge(text, tone = "") {
  return `<span class="badge${tone ? " " + tone : ""}">${esc(text)}</span>`;
}

const SALE_TONES = {
  PAID: "profit",
  PARTIAL: "warn",
  DUE: "loss",
  RETURNED: "info"
};

export function saleBadge(status) {
  return badge(status || "—", SALE_TONES[status] || "");
}

const REPAIR_TONES = {
  RECEIVED: "info",
  CHECKING: "purple",
  REPAIRING: "warn",
  READY: "cyan",
  DELIVERED: "profit",
  CANCELLED: "loss"
};

export function repairBadge(status) {
  return badge(String(status || "—").replace(/_/g, " "), REPAIR_TONES[status] || "");
}

export function stockBadge(product) {
  const stock = Number(product.stockQuantity) || 0;
  const min = Number(product.minStockThreshold) || 0;
  if (stock <= 0) return badge("Out of stock", "loss");
  if (stock <= Math.max(min, 1)) return badge(`${stock} left`, "warn");
  return badge(String(stock), "profit");
}

export function emptyState(text) {
  return `<div class="empty">${icon("box")}<span>${esc(text)}</span></div>`;
}

/**
 * columns: [{ label, align, cell(row) }]
 * Rows become click-through when `rowId` returns a value.
 */
export function renderTable({ columns, rows, rowId = (row) => row.id, empty = "No data yet." }) {
  if (!rows.length) return emptyState(empty);
  const head = columns
    .map(
      (col) =>
        `<th${col.align === "right" ? ' class="num"' : ""}>${esc(col.label)}</th>`
    )
    .join("");
  const body = rows
    .map((row) => {
      const id = rowId(row);
      const attr = id ? ` data-id="${esc(id)}" tabindex="0"` : "";
      const cells = columns
        .map((col) => {
          const value = col.cell(row);
          const right = col.align === "right";
          // cell() may return pre-rendered markup flagged with html: true.
          const inner = col.html ? value : esc(value);
          return `<td${right ? ' class="num"' : ""}>${inner ?? ""}</td>`;
        })
        .join("");
      return `<tr${attr}>${cells}</tr>`;
    })
    .join("");
  return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

export function paginate(rows, page, pageSize) {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * pageSize;
  return {
    page: current,
    totalPages,
    total: rows.length,
    start,
    items: rows.slice(start, start + pageSize)
  };
}

export function pagerMarkup({ page, totalPages, total, start, pageSize }) {
  const first = total === 0 ? 0 : start + 1;
  const last = Math.min(start + pageSize, total);
  return `
    <div class="pager">
      <span>${first}–${last} of ${total}</span>
      <span class="field-inline">
        <button class="btn btn-soft" type="button" data-page="prev" ${page <= 1 ? "disabled" : ""}>Previous</button>
        <span class="muted">Page ${page} / ${totalPages}</span>
        <button class="btn btn-soft" type="button" data-page="next" ${page >= totalPages ? "disabled" : ""}>Next</button>
      </span>
    </div>`;
}

/* ---------- drawer ---------- */

const drawer = () => document.getElementById("drawer");
const drawerTitle = () => document.getElementById("drawer-title");
const drawerBody = () => document.getElementById("drawer-body");

export function openDrawer({ title, body }) {
  drawerTitle().textContent = title;
  drawerBody().innerHTML = body;
  drawerBody().scrollTop = 0;
  drawer().hidden = false;
}

export function closeDrawer() {
  drawer().hidden = true;
  drawerBody().innerHTML = "";
}

export function wireDrawer() {
  document.querySelectorAll("[data-close-drawer]").forEach((node) => {
    node.addEventListener("click", closeDrawer);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !drawer().hidden) closeDrawer();
  });
}

/** Definition list helper for drawer bodies. */
export function detailList(pairs) {
  const items = pairs
    .filter(([, value]) => value !== null && value !== undefined && value !== "")
    .map(([label, value]) => `<dt>${esc(label)}</dt><dd>${value}</dd>`)
    .join("");
  return `<dl class="kv">${items}</dl>`;
}

export function moneyCell(paise) {
  return money(paise);
}

export function dateCell(value) {
  return formatDate(value);
}

/* ---------- feedback ---------- */

let toastTimer = 0;

export function toast(message, { error = false, duration = 3200 } = {}) {
  const node = document.getElementById("toast");
  node.textContent = message;
  node.classList.toggle("is-error", error);
  node.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    node.hidden = true;
  }, duration);
}

export function loadingState(label = "Loading shop data…") {
  return `
    <div class="empty">
      <div class="spinner" aria-hidden="true"></div>
      <span>${esc(label)}</span>
    </div>`;
}

export function errorState(message) {
  return `
    <div class="card">
      <h3>Could not load data</h3>
      <p class="muted" style="margin-top:6px">${esc(message)}</p>
      <p class="muted" style="margin-top:8px">
        Check that Email/Password sign-in is enabled and that firestore.rules has
        been deployed. Press Refresh to try again.
      </p>
    </div>`;
}

/* ---------- printing ---------- */

/**
 * Fills the print-only sheet and opens the browser dialog. The sheet is the
 * only element visible under @media print (see styles.css).
 */
export function printSheet(title, body) {
  const sheet = document.getElementById("print-area");
  const stamp = new Date().toLocaleString("en-GB");
  sheet.innerHTML = `
    <header class="print-head">
      <h1>${esc(title)}</h1>
      <span>${esc(stamp)}</span>
    </header>
    ${body}`;
  const cleanup = () => {
    sheet.innerHTML = "";
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
}

/* ---------- CSV ---------- */

function csvCell(value) {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function exportCsv(filename, headers, rows) {
  const lines = [headers.map(csvCell).join(",")];
  rows.forEach((row) => lines.push(row.map(csvCell).join(",")));
  // BOM keeps Bengali text readable when the file is opened in Excel.
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
