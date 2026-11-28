/**
 * Command palette (Ctrl/⌘ + K): one search box across everything the panel
 * has already loaded. Results open the matching drawer or jump to a page.
 */

import { getLoaded } from "./data.js";
import { formatDate, money } from "./format.js";
import { esc } from "./ui.js";
import { openProductDrawer } from "./views/products.js";
import { openSaleDrawer } from "./views/sales.js";

const MAX_PER_SOURCE = 5;
const MAX_TOTAL = 18;

const SOURCES = [
  {
    kind: "sale",
    label: "Invoices",
    route: "#/sales",
    rows: () => getLoaded("sales"),
    fields: (sale) => [sale.invoiceNumber, sale.customerName, sale.customerPhone],
    title: (sale) => `Invoice ${sale.invoiceNumber || "—"}`,
    meta: (sale) => [sale.customerName || "Walk-in", formatDate(sale.saleDate)].join(" · "),
    right: (sale) => money(sale.grandTotal)
  },
  {
    kind: "product",
    label: "Products",
    route: "#/products",
    rows: () => getLoaded("products").filter((product) => !product.deleted),
    fields: (product) => [
      product.name,
      product.brand,
      product.model,
      product.barcode,
      product.productCode,
      product.category
    ],
    title: (product) => product.name || "Unnamed product",
    meta: (product) =>
      [product.brand, product.model, `${product.stockQuantity ?? 0} in stock`].filter(Boolean).join(" · "),
    right: (product) => money(product.defaultSellPrice)
  },
  {
    kind: "customer",
    label: "Customers",
    route: "#/customers",
    rows: () => getLoaded("customers"),
    fields: (customer) => [customer.name, customer.phone, customer.address],
    title: (customer) => customer.name || "Unnamed customer",
    meta: (customer) =>
      [customer.phone, customer.currentDue > 0 ? "has due" : "clear"].filter(Boolean).join(" · "),
    right: (customer) => money(customer.currentDue)
  },
  {
    kind: "repair",
    label: "Repairs",
    route: "#/repairs",
    rows: () => getLoaded("repairs"),
    fields: (repair) => [repair.jobId, repair.customerName, repair.deviceName, repair.imeiOrSerial],
    title: (repair) => `${repair.jobId || "Job"} · ${repair.deviceName || "device"}`,
    meta: (repair) => [repair.customerName, String(repair.status || "").replace(/_/g, " ")].join(" · "),
    right: (repair) => money(repair.finalCost || repair.estimatedCost)
  },
  {
    kind: "battery",
    label: "Battery units",
    route: "#/products",
    rows: () => getLoaded("battery_units"),
    fields: (unit) => [unit.batteryCode, unit.batteryName, unit.brand, unit.model, unit.capacity],
    title: (unit) => unit.batteryCode || unit.batteryName || "Battery",
    meta: (unit) => [unit.brand, unit.model, unit.status].filter(Boolean).join(" · "),
    right: (unit) => money(unit.sellingPrice)
  },
  {
    kind: "supplier",
    label: "Suppliers",
    route: "#/suppliers",
    rows: () => getLoaded("suppliers"),
    fields: (supplier) => [supplier.name, supplier.company, supplier.phone],
    title: (supplier) => supplier.name || supplier.company || "Supplier",
    meta: (supplier) => [supplier.company, supplier.phone].filter(Boolean).join(" · "),
    right: (supplier) => money(supplier.currentDue)
  }
];

let activeRows = [];
let activeIndex = -1;
let onNavigate = () => {};

const node = (id) => document.getElementById(id);

export function wirePalette({ navigate }) {
  onNavigate = navigate || (() => {});

  document.querySelectorAll("[data-open-palette]").forEach((button) => {
    button.addEventListener("click", () => openPalette());
  });

  document.addEventListener("keydown", (event) => {
    const isShortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
    if (isShortcut) {
      event.preventDefault();
      if (node("palette").hidden) openPalette();
      else closePalette();
      return;
    }
    if (node("palette").hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closePalette();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const row = activeRows[activeIndex];
      if (row) activate(row);
    }
  });

  document.querySelectorAll("[data-close-palette]").forEach((element) => {
    element.addEventListener("click", closePalette);
  });

  node("palette-field").addEventListener("input", (event) => paint(event.target.value));

  node("palette-results").addEventListener("click", (event) => {
    const item = event.target.closest("[data-index]");
    if (item) activate(activeRows[Number(item.dataset.index)]);
  });

  node("palette-results").addEventListener("mousemove", (event) => {
    const item = event.target.closest("[data-index]");
    if (item) setIndex(Number(item.dataset.index));
  });
}

export function openPalette(initialQuery = "") {
  node("palette").hidden = false;
  const field = node("palette-field");
  field.value = initialQuery;
  paint(initialQuery);
  field.focus();
  field.select();
}

export function closePalette() {
  node("palette").hidden = true;
  node("palette-results").innerHTML = "";
  activeRows = [];
  activeIndex = -1;
}

function activate(row) {
  if (!row) return;
  closePalette();
  if (row.kind === "sale") {
    openSaleDrawer(row.record);
    return;
  }
  if (row.kind === "product") {
    openProductDrawer(row.record);
    return;
  }
  const target = row.route.replace(/^#\/?/, "");
  const current = (window.location.hash || "").replace(/^#\/?/, "");
  if (current === target) onNavigate();
  else window.location.hash = "#/" + target;
}

function move(delta) {
  if (!activeRows.length) return;
  setIndex((activeIndex + delta + activeRows.length) % activeRows.length);
}

function setIndex(index) {
  activeIndex = index;
  node("palette-results")
    .querySelectorAll("[data-index]")
    .forEach((item) => item.classList.toggle("is-active", Number(item.dataset.index) === index));
}

function collect(term) {
  const picked = [];
  SOURCES.forEach((source) => {
    if (picked.length >= MAX_TOTAL) return;
    let rows = source.rows();
    if (term) {
      rows = rows.filter((row) =>
        source.fields(row).some((value) => String(value ?? "").toLowerCase().includes(term))
      );
    } else if (source.kind !== "sale") {
      return; // An empty box shows the most recent invoices only.
    }
    rows.slice(0, MAX_PER_SOURCE).forEach((row) => {
      if (picked.length >= MAX_TOTAL) return;
      picked.push({ label: source.label, kind: source.kind, route: source.route, def: source, record: row });
    });
  });
  return picked;
}

function paint(query) {
  const term = String(query || "").trim().toLowerCase();
  const picked = collect(term);
  activeRows = picked.map(({ kind, route, def, record }) => ({ kind, route, def, record }));

  if (!picked.length) {
    node("palette-results").innerHTML = `
      <div class="empty"><span>Nothing matches “${esc(query)}”.</span></div>`;
    activeIndex = -1;
    return;
  }

  let markup = "";
  let lastLabel = "";
  picked.forEach((entry, index) => {
    if (entry.label !== lastLabel) {
      if (lastLabel) markup += "</div>";
      markup += `<div class="palette-group">
        <div class="palette-group-label">${esc(entry.label)}</div>`;
      lastLabel = entry.label;
    }
    markup += `
      <button class="palette-row" type="button" data-index="${index}">
        <span class="palette-row-main">
          <span class="cell-title">${esc(entry.def.title(entry.record))}</span>
          <span class="cell-sub">${esc(entry.def.meta(entry.record))}</span>
        </span>
        <span class="palette-row-side">${esc(entry.def.right(entry.record))}</span>
      </button>`;
  });
  if (lastLabel) markup += "</div>";

  node("palette-results").innerHTML = markup;
  setIndex(0);
}
