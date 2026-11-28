/**
 * Customers: balances and purchase history.
 */

import { getLoaded, matchesSearch, sortNewest } from "../data.js";
import { formatDate, formatDateTime, money, plainNumber, timeValue } from "../format.js";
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

export const customersView = {
  id: "customers",
  label: "Customers",
  title: "Customers",
  icon: "customers",
  subtitle: "Due balances and lifetime purchase value",

  render(root) {
    const customers = sortNewest(getLoaded("customers"), "lastPurchaseDate");

    root.innerHTML = `
      <div class="toolbar">
        <input id="c-search" class="grow" type="search"
               placeholder="Name or phone" aria-label="Search customers" />
        <button id="c-export" class="btn btn-soft" type="button">Export CSV</button>
      </div>
      <div id="c-summary" class="toolbar" style="gap:8px"></div>
      <div id="c-rows"></div>`;

    const rowsHost = root.querySelector("#c-rows");
    const summaryHost = root.querySelector("#c-summary");
    const searchInput = root.querySelector("#c-search");
    let page = 1;

    const filtered = () =>
      customers.filter((customer) => matchesSearch(customer, ["name", "phone"], searchInput.value));

    function paint() {
      const rows = filtered();
      const due = rows.reduce((sum, customer) => sum + (Number(customer.currentDue) || 0), 0);
      const business = rows.reduce((sum, customer) => sum + (Number(customer.totalPurchase) || 0), 0);

      summaryHost.innerHTML = `
        <span class="pill">${plainNumber(rows.length)} customers</span>
        <span class="pill">Total due ${esc(money(due))}</span>
        <span class="pill">Lifetime sales ${esc(money(business))}</span>`;

      const pageData = paginate(rows, page, PAGE_SIZE);
      page = pageData.page;

      rowsHost.innerHTML =
        renderTable({
          columns: [
            {
              label: "Customer",
              html: true,
              cell: (customer) => `
                <div class="cell-title">${esc(customer.name)}</div>
                <div class="cell-sub">${esc(customer.phone || "No phone")}</div>`
            },
            {
              label: "Due",
              align: "right",
              html: true,
              cell: (customer) =>
                Number(customer.currentDue) > 0
                  ? `<span class="neg">${esc(money(customer.currentDue))}</span>`
                  : `<span class="muted">—</span>`
            },
            { label: "Purchased", align: "right", html: true, cell: (customer) => moneyCell(customer.totalPurchase) },
            { label: "Paid", align: "right", html: true, cell: (customer) => moneyCell(customer.totalPaid) },
            { label: "Last purchase", html: true, cell: (customer) => esc(formatDate(customer.lastPurchaseDate)) }
          ],
          rows: pageData.items,
          empty: "No customers yet."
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
      const customer = customers.find((item) => item.id === row.dataset.id);
      if (!customer) return;
      openDrawer({
        title: customer.name || "Customer",
        body: `
          <div>
            <div class="section-label">Contact</div>
            ${detailList([
              ["Phone", esc(customer.phone || "")],
              ["Address", esc(customer.address || "")],
              ["Notes", esc(customer.notes || "")]
            ])}
          </div>
          <div>
            <div class="section-label">Account</div>
            ${detailList([
              ["Current due", `<strong>${esc(money(customer.currentDue))}</strong>`],
              ["Total purchased", esc(money(customer.totalPurchase))],
              ["Total paid", esc(money(customer.totalPaid))],
              ["Last purchase", esc(formatDate(customer.lastPurchaseDate))],
              ["Last synced", esc(formatDateTime(customer.updatedAt))]
            ])}
          </div>`
      });
    });

    root.querySelector("#c-export").addEventListener("click", () => {
      exportCsv(
        "customers.csv",
        ["Name", "Phone", "Address", "Due (BDT)", "Purchased (BDT)", "Paid (BDT)", "Last purchase"],
        filtered().map((customer) => [
          customer.name,
          customer.phone || "",
          customer.address || "",
          taka(customer.currentDue).toFixed(2),
          taka(customer.totalPurchase).toFixed(2),
          taka(customer.totalPaid).toFixed(2),
          timeValue(customer.lastPurchaseDate) ? formatDate(customer.lastPurchaseDate) : ""
        ])
      );
    });

    paint();
  }
};
