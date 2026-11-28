/**
 * Suppliers: what has been bought and what is still owed.
 */

import { getLoaded, matchesSearch } from "../data.js";
import { formatDateTime, money, plainNumber } from "../format.js";
import {
  detailList,
  esc,
  exportCsv,
  moneyCell,
  openDrawer,
  paginate,
  pagerMarkup,
  renderTable
} from "../ui.js";

const PAGE_SIZE = 20;
const taka = (paise) => (Number(paise) || 0) / 100;

export const suppliersView = {
  id: "suppliers",
  label: "Suppliers",
  title: "Suppliers",
  icon: "suppliers",
  subtitle: "Purchase accounts and payables",

  render(root) {
    const suppliers = getLoaded("suppliers");

    root.innerHTML = `
      <div class="toolbar">
        <input id="sp-search" class="grow" type="search"
               placeholder="Name, company or phone" aria-label="Search suppliers" />
        <button id="sp-export" class="btn btn-soft" type="button">Export CSV</button>
      </div>
      <div id="sp-summary" class="toolbar" style="gap:8px"></div>
      <div id="sp-rows"></div>`;

    const rowsHost = root.querySelector("#sp-rows");
    const summaryHost = root.querySelector("#sp-summary");
    const searchInput = root.querySelector("#sp-search");
    let page = 1;

    const filtered = () =>
      suppliers.filter((supplier) =>
        matchesSearch(supplier, ["name", "company", "phone"], searchInput.value)
      );

    function paint() {
      const rows = filtered();
      const due = rows.reduce((sum, supplier) => sum + (Number(supplier.currentDue) || 0), 0);
      const purchased = rows.reduce((sum, supplier) => sum + (Number(supplier.totalPurchased) || 0), 0);

      summaryHost.innerHTML = `
        <span class="pill">${plainNumber(rows.length)} suppliers</span>
        <span class="pill">Payable ${esc(money(due))}</span>
        <span class="pill">Total purchased ${esc(money(purchased))}</span>`;

      const pageData = paginate(rows, page, PAGE_SIZE);
      page = pageData.page;

      rowsHost.innerHTML =
        renderTable({
          columns: [
            {
              label: "Supplier",
              html: true,
              cell: (supplier) => `
                <div class="cell-title">${esc(supplier.name)}</div>
                <div class="cell-sub">${esc(supplier.company || "—")}</div>`
            },
            { label: "Phone", html: true, cell: (supplier) => esc(supplier.phone || "—") },
            { label: "Purchased", align: "right", html: true, cell: (supplier) => moneyCell(supplier.totalPurchased) },
            { label: "Paid", align: "right", html: true, cell: (supplier) => moneyCell(supplier.totalPaid) },
            {
              label: "Due",
              align: "right",
              html: true,
              cell: (supplier) =>
                Number(supplier.currentDue) > 0
                  ? `<span class="neg">${esc(money(supplier.currentDue))}</span>`
                  : `<span class="muted">—</span>`
            }
          ],
          rows: pageData.items,
          empty: "No suppliers yet."
        }) + pagerMarkup({ ...pageData, pageSize: PAGE_SIZE });
    }

    searchInput.addEventListener("input", () => {
      page = 1;
      paint();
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
      const supplier = suppliers.find((item) => item.id === row.dataset.id);
      if (!supplier) return;
      openDrawer({
        title: supplier.name || "Supplier",
        body: `
          <div>
            <div class="section-label">Contact</div>
            ${detailList([
              ["Company", esc(supplier.company || "")],
              ["Phone", esc(supplier.phone || "")],
              ["Address", esc(supplier.address || "")],
              ["Notes", esc(supplier.notes || "")]
            ])}
          </div>
          <div>
            <div class="section-label">Account</div>
            ${detailList([
              ["Current due", `<strong>${esc(money(supplier.currentDue))}</strong>`],
              ["Total purchased", esc(money(supplier.totalPurchased))],
              ["Total paid", esc(money(supplier.totalPaid))],
              ["Last synced", esc(formatDateTime(supplier.updatedAt))]
            ])}
          </div>`
      });
    });

    root.querySelector("#sp-export").addEventListener("click", () => {
      exportCsv(
        "suppliers.csv",
        ["Name", "Company", "Phone", "Purchased (BDT)", "Paid (BDT)", "Due (BDT)"],
        filtered().map((supplier) => [
          supplier.name,
          supplier.company || "",
          supplier.phone || "",
          taka(supplier.totalPurchased).toFixed(2),
          taka(supplier.totalPaid).toFixed(2),
          taka(supplier.currentDue).toFixed(2)
        ])
      );
    });

    paint();
  }
};
