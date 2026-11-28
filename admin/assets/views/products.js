/**
 * Products: searchable catalogue with stock health and a full detail drawer.
 */

import { getLoaded, isLiveProduct } from "../data.js";
import { formatDateTime, money, plainNumber } from "../format.js";
import {
  detailList,
  esc,
  exportCsv,
  moneyCell,
  openDrawer,
  paginate,
  pagerMarkup,
  renderTable,
  stockBadge
} from "../ui.js";

const PAGE_SIZE = 20;
const taka = (paise) => (Number(paise) || 0) / 100;

export const productsView = {
  id: "products",
  label: "Products",
  title: "Products",
  icon: "products",
  subtitle: "Catalogue, stock levels and pricing uploaded from the app",

  render(root) {
    const products = getLoaded("products").filter(isLiveProduct);
    const sections = [...new Set(products.map((product) => product.section).filter(Boolean))].sort();

    root.innerHTML = `
      <div class="toolbar">
        <input id="p-search" class="grow" type="search"
               placeholder="Name, brand, model, barcode or code" aria-label="Search products" />
        <select id="p-section" aria-label="Section">
          <option value="">All sections</option>
          ${sections.map((section) => `<option value="${esc(section)}">${esc(section)}</option>`).join("")}
        </select>
        <label class="check"><input id="p-low" type="checkbox" /> Low stock only</label>
        <button id="p-export" class="btn btn-soft" type="button">Export CSV</button>
      </div>
      <div id="p-summary" class="toolbar" style="gap:8px"></div>
      <div id="p-rows"></div>`;

    const rowsHost = root.querySelector("#p-rows");
    const summaryHost = root.querySelector("#p-summary");
    const searchInput = root.querySelector("#p-search");
    const sectionInput = root.querySelector("#p-section");
    const lowInput = root.querySelector("#p-low");
    let page = 1;

    const filtered = () => {
      const term = searchInput.value.trim().toLowerCase();
      return products
        .filter((product) => {
          if (sectionInput.value && product.section !== sectionInput.value) return false;
          if (lowInput.checked) {
            const stock = Number(product.stockQuantity) || 0;
            if (stock > Math.max(Number(product.minStockThreshold) || 0, 1)) return false;
          }
          if (!term) return true;
          return ["name", "brand", "model", "barcode", "productCode", "category", "subcategory"]
            .some((field) => String(product[field] ?? "").toLowerCase().includes(term));
        })
        .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
    };

    function paint() {
      const rows = filtered();
      const stockValue = rows.reduce(
        (sum, product) => sum + (Number(product.buyPrice) || 0) * (Number(product.stockQuantity) || 0),
        0
      );
      const units = rows.reduce((sum, product) => sum + (Number(product.stockQuantity) || 0), 0);

      summaryHost.innerHTML = `
        <span class="pill">${plainNumber(rows.length)} products</span>
        <span class="pill">${plainNumber(units)} units in stock</span>
        <span class="pill">Stock value ${esc(money(stockValue))}</span>`;

      const pageData = paginate(rows, page, PAGE_SIZE);
      page = pageData.page;

      rowsHost.innerHTML =
        renderTable({
          columns: [
            {
              label: "Product",
              html: true,
              cell: (product) => `
                <div class="cell-title">${esc(product.name)}</div>
                <div class="cell-sub">${esc(
                  [product.brand, product.model, product.ram, product.storage]
                    .filter(Boolean)
                    .join(" · ")
                )}</div>`
            },
            {
              label: "Section",
              html: true,
              cell: (product) => `
                <div>${esc(product.section || "—")}</div>
                <div class="cell-sub">${esc(product.category || "")}</div>`
            },
            { label: "Stock", html: true, cell: (product) => stockBadge(product) },
            { label: "Buy", align: "right", html: true, cell: (product) => moneyCell(product.buyPrice) },
            { label: "Sell", align: "right", html: true, cell: (product) => moneyCell(product.defaultSellPrice) },
            {
              label: "Margin",
              align: "right",
              html: true,
              cell: (product) => {
                const buy = Number(product.buyPrice) || 0;
                const sell = Number(product.defaultSellPrice) || 0;
                const margin = sell - buy;
                const pct = buy ? ((margin / buy) * 100).toFixed(0) + "%" : "—";
                return `<span class="${margin < 0 ? "neg" : "pos"}">${esc(money(margin))}</span>
                        <div class="cell-sub">${esc(pct)}</div>`;
              }
            },
            { label: "Sold", align: "right", html: true, cell: (product) => esc(plainNumber(product.soldQuantity)) }
          ],
          rows: pageData.items,
          empty: "No products match these filters."
        }) + pagerMarkup({ ...pageData, pageSize: PAGE_SIZE });
    }

    const resetAndPaint = () => {
      page = 1;
      paint();
    };

    searchInput.addEventListener("input", resetAndPaint);
    sectionInput.addEventListener("change", resetAndPaint);
    lowInput.addEventListener("change", resetAndPaint);

    rowsHost.addEventListener("click", (event) => {
      const pagerButton = event.target.closest("[data-page]");
      if (pagerButton) {
        page += pagerButton.dataset.page === "next" ? 1 : -1;
        paint();
        return;
      }
      const row = event.target.closest("tr[data-id]");
      if (row) openProductDrawer(products.find((product) => product.id === row.dataset.id));
    });

    root.querySelector("#p-export").addEventListener("click", () => {
      exportCsv(
        "products.csv",
        ["Name", "Section", "Category", "Brand", "Model", "Stock", "Buy (BDT)", "Sell (BDT)", "Sold", "Barcode"],
        filtered().map((product) => [
          product.name,
          product.section || "",
          product.category || "",
          product.brand || "",
          product.model || "",
          product.stockQuantity ?? 0,
          taka(product.buyPrice).toFixed(2),
          taka(product.defaultSellPrice).toFixed(2),
          product.soldQuantity ?? 0,
          product.barcode || ""
        ])
      );
    });

    paint();
  }
};

export function openProductDrawer(product) {
  if (!product) return;
  openDrawer({
    title: product.name || "Product",
    body: `
      <div>
        <div class="section-label">Identity</div>
        ${detailList([
          ["Type", esc(product.productType || "")],
          ["Section", esc(product.section || "")],
          ["Category", esc(product.category || "")],
          ["Subcategory", esc(product.subcategory || "")],
          ["Brand", esc(product.brand || "")],
          ["Model", esc(product.model || "")],
          ["Variant", esc([product.ram, product.storage, product.color].filter(Boolean).join(" · "))],
          ["Barcode", esc(product.barcode || "")],
          ["Product code", esc(product.productCode || "")]
        ])}
      </div>
      <div>
        <div class="section-label">Stock</div>
        ${detailList([
          ["In stock", stockBadge(product)],
          ["Minimum", esc(plainNumber(product.minStockThreshold))],
          ["Total purchased", esc(plainNumber(product.totalPurchasedQty))],
          ["Sold", esc(plainNumber(product.soldQuantity))],
          ["Battery code", esc(product.batteryCode || "")],
          ["Power bank", esc(product.powerBankCapacity || "")],
          ["Input", esc(product.inputSpec || "")],
          ["Output", esc(product.outputSpec || "")],
          ["Wattage", esc(product.chargingWattage || "")],
          ["Warranty", esc(product.warranty || "")]
        ])}
      </div>
      <div>
        <div class="section-label">Money</div>
        ${detailList([
          ["Buy price", `<strong>${esc(money(product.buyPrice))}</strong>`],
          ["Sell price", `<strong>${esc(money(product.defaultSellPrice))}</strong>`],
          ["Margin", esc(money((Number(product.defaultSellPrice) || 0) - (Number(product.buyPrice) || 0)))]
        ])}
      </div>
      <div>
        <div class="section-label">Traceability</div>
        ${detailList([
          ["Supplier", esc(product.supplierName || "")],
          ["Last updated by", esc(product.updatedBy || "")],
          ["Last updated", esc(formatDateTime(product.updatedAt))],
          ["Description", esc(product.description || "")],
          ["Notes", esc(product.notes || "")]
        ])}
      </div>`,
  });
}
