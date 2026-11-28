/**
 * Inventory: what is on the shelf, what it is worth, and what is not moving.
 */

import { getLoaded, matchesSearch } from "../data.js";
import { inventoryRows, sumBy } from "../metrics.js";
import { money, plainNumber } from "../format.js";
import {
  emptyState,
  esc,
  exportCsv,
  kpiCard,
  paginate,
  pagerMarkup,
  renderTable,
  stockBadge
} from "../ui.js";
import { openProductDrawer } from "./products.js";

const PAGE_SIZE = 20;
const taka = (paise) => (Number(paise) || 0) / 100;

const TABS = [
  { id: "all", label: "All products" },
  { id: "low", label: "Low stock" },
  { id: "out", label: "Out of stock" },
  { id: "dead", label: "Never sold" }
];

const SORTS = [
  { id: "value", label: "Stock value" },
  { id: "stock", label: "Quantity" },
  { id: "margin", label: "Margin %" },
  { id: "name", label: "Name" }
];

export const inventoryView = {
  id: "inventory",
  label: "Inventory",
  title: "Inventory",
  icon: "inventory",
  subtitle: "Stock value, reorder list and dead stock",

  render(root) {
    const sales = getLoaded("sales");
    const rows = inventoryRows(getLoaded("products"), sales);

    let tab = "all";
    let sort = "value";
    let page = 1;

    const costValue = sumBy(rows, (row) => row.costValue);
    const retailValue = sumBy(rows, (row) => row.retailValue);
    const low = rows.filter((row) => row.low);
    const out = rows.filter((row) => row.out);
    const dead = rows.filter((row) => row.dead);

    root.innerHTML = `
      <div class="kpi-grid">
        ${kpiCard({ label: "Products", value: plainNumber(rows.length), note: "Live products in cloud", accent: "var(--indigo-variant)" })}
        ${kpiCard({ label: "Stock at cost", value: money(costValue), note: "buyPrice × quantity", accent: "var(--cyan)" })}
        ${kpiCard({ label: "Stock at retail", value: money(retailValue), note: `Potential margin ${money(retailValue - costValue)}`, accent: "var(--profit)" })}
        ${kpiCard({ label: "Reorder now", value: plainNumber(low.length + out.length), note: `${out.length} out · ${low.length} low`, accent: "var(--warning)" })}
        ${kpiCard({ label: "Never sold", value: plainNumber(dead.length), note: "Has stock, zero sales", accent: "var(--loss)" })}
      </div>

      <section class="card">
        <div class="toolbar">
          <div class="segmented" role="group" aria-label="Filter">
            ${TABS.map(
              (item) =>
                `<button type="button" data-tab="${item.id}"${item.id === tab ? ' aria-pressed="true"' : ""}>${esc(item.label)}</button>`
            ).join("")}
          </div>
          <input id="i-search" class="grow" type="search" placeholder="Name, brand, category or barcode" aria-label="Search products" />
          <select id="i-sort" aria-label="Sort by">
            ${SORTS.map((item) => `<option value="${item.id}">Sort: ${esc(item.label)}</option>`).join("")}
          </select>
          <button id="i-export" class="btn btn-soft" type="button">Export CSV</button>
        </div>
        <div id="i-rows"></div>
      </section>`;

    const rowsHost = root.querySelector("#i-rows");
    const searchInput = root.querySelector("#i-search");
    const sortInput = root.querySelector("#i-sort");

    const filtered = () => {
      let list = rows.filter((row) =>
        matchesSearch(row, ["name", "brand", "model", "category", "section", "barcode", "productCode"], searchInput.value)
      );
      if (tab === "low") list = list.filter((row) => row.low);
      if (tab === "out") list = list.filter((row) => row.out);
      if (tab === "dead") list = list.filter((row) => row.dead);
      const sorters = {
        value: (a, b) => b.costValue - a.costValue,
        stock: (a, b) => b.stock - a.stock,
        margin: (a, b) => b.marginPct - a.marginPct,
        name: (a, b) => String(a.name).localeCompare(String(b.name))
      };
      return [...list].sort(sorters[sort] || sorters.value);
    };

    function paint() {
      const list = filtered();
      const pageData = paginate(list, page, PAGE_SIZE);
      page = pageData.page;

      if (!rows.length) {
        rowsHost.innerHTML = emptyState("No products in the cloud copy yet.");
        return;
      }

      rowsHost.innerHTML =
        renderTable({
          columns: [
            {
              label: "Product",
              html: true,
              cell: (row) => `
                <div class="cell-title">${esc(row.name)}</div>
                <div class="cell-sub">${esc(
                  [row.brand, row.model, row.category].filter(Boolean).join(" · ") || "—"
                )}</div>`
            },
            { label: "Stock", html: true, cell: (row) => stockBadge(row) },
            { label: "Min", align: "right", cell: (row) => plainNumber(row.minStockThreshold) },
            { label: "Cost", align: "right", html: true, cell: (row) => money(row.buyPrice) },
            { label: "Sell", align: "right", html: true, cell: (row) => money(row.defaultSellPrice) },
            {
              label: "Margin",
              align: "right",
              html: true,
              cell: (row) =>
                `<span class="${row.unitMargin < 0 ? "neg" : "pos"}">${row.marginPct.toFixed(1)}%</span>`
            },
            {
              label: "Value (cost)",
              align: "right",
              html: true,
              cell: (row) => `<strong>${money(row.costValue)}</strong>`
            },
            {
              label: "Sold",
              align: "right",
              html: true,
              cell: (row) =>
                row.soldCount ? plainNumber(row.soldCount) : '<span class="muted">never</span>'
            }
          ],
          rows: pageData.items,
          empty: "No product matches this filter."
        }) + pagerMarkup({ ...pageData, pageSize: PAGE_SIZE });
    }

    const resetAndPaint = () => {
      page = 1;
      paint();
    };

    searchInput.addEventListener("input", resetAndPaint);
    sortInput.addEventListener("change", () => {
      sort = sortInput.value;
      resetAndPaint();
    });

    root.querySelectorAll("[data-tab]").forEach((button) => {
      button.addEventListener("click", () => {
        tab = button.dataset.tab;
        root.querySelectorAll("[data-tab]").forEach((other) => {
          other.setAttribute("aria-pressed", String(other.dataset.tab === tab));
        });
        resetAndPaint();
      });
    });

    rowsHost.addEventListener("click", (event) => {
      const pagerButton = event.target.closest("[data-page]");
      if (pagerButton) {
        page += pagerButton.dataset.page === "next" ? 1 : -1;
        paint();
        return;
      }
      const row = event.target.closest("tr[data-id]");
      if (!row) return;
      const product = rows.find((item) => item.id === row.dataset.id);
      if (product) openProductDrawer(product);
    });

    root.querySelector("#i-export").addEventListener("click", () => {
      exportCsv(
        "inventory.csv",
        [
          "Product", "Brand", "Model", "Category", "Section", "Stock", "Min",
          "Cost (BDT)", "Sell (BDT)", "Margin %", "Value at cost (BDT)",
          "Value at retail (BDT)", "Sold"
        ],
        filtered().map((row) => [
          row.name,
          row.brand || "",
          row.model || "",
          row.category || "",
          row.section || "",
          row.stock,
          row.minStockThreshold || 0,
          taka(row.buyPrice).toFixed(2),
          taka(row.defaultSellPrice).toFixed(2),
          row.marginPct.toFixed(1),
          taka(row.costValue).toFixed(2),
          taka(row.retailValue).toFixed(2),
          row.soldCount
        ])
      );
    });

    paint();
  }
};
