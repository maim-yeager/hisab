/**
 * Sales: invoice browser with a date range, status filter and item drill-down.
 */

import { getLoaded, matchesSearch, sortNewest } from "../data.js";
import {
  dateInputValue,
  daysAgo,
  money,
  plainNumber,
  parseDateInput,
  today,
  withinRange
} from "../format.js";
import {
  dateCell,
  detailList,
  emptyState,
  esc,
  exportCsv,
  moneyCell,
  openDrawer,
  paginate,
  pagerMarkup,
  printSheet,
  renderTable,
  saleBadge
} from "../ui.js";

const PAGE_SIZE = 20;
const STATUSES = ["PAID", "PARTIAL", "DUE", "RETURNED"];
const taka = (paise) => (Number(paise) || 0) / 100;

export const salesView = {
  id: "sales",
  label: "Sales",
  title: "Sales",
  icon: "sales",
  subtitle: "Every invoice uploaded from the shop app",

  render(root) {
    const sales = sortNewest(getLoaded("sales"), "saleDate");

    root.innerHTML = `
      <div class="toolbar">
        <input id="s-search" class="grow" type="search"
               placeholder="Invoice, customer or phone" aria-label="Search invoices" />
        <label class="field-inline"><span>From</span>
          <input id="s-from" type="date" value="${dateInputValue(daysAgo(29))}" aria-label="From date" />
        </label>
        <label class="field-inline"><span>To</span>
          <input id="s-to" type="date" value="${dateInputValue(today())}" aria-label="To date" />
        </label>
        <select id="s-status" aria-label="Payment status">
          <option value="">All statuses</option>
          ${STATUSES.map((status) => `<option value="${status}">${status}</option>`).join("")}
        </select>
        <button id="s-export" class="btn btn-soft" type="button">Export CSV</button>
      </div>
      <div id="s-summary" class="toolbar" style="gap:8px"></div>
      <div id="s-rows"></div>`;

    const rowsHost = root.querySelector("#s-rows");
    const summaryHost = root.querySelector("#s-summary");
    const searchInput = root.querySelector("#s-search");
    const fromInput = root.querySelector("#s-from");
    const toInput = root.querySelector("#s-to");
    const statusInput = root.querySelector("#s-status");
    let page = 1;

    const filtered = () => {
      const from = parseDateInput(fromInput.value);
      const to = parseDateInput(toInput.value);
      return sales.filter(
        (sale) =>
          withinRange(sale.saleDate, from, to) &&
          (!statusInput.value || sale.status === statusInput.value) &&
          matchesSearch(sale, ["invoiceNumber", "customerName", "customerPhone"], searchInput.value)
      );
    };

    function paint() {
      const rows = filtered();
      const total = rows.reduce((sum, sale) => sum + (Number(sale.grandTotal) || 0), 0);
      const due = rows.reduce((sum, sale) => sum + (Number(sale.dueAmount) || 0), 0);
      const profit = rows.reduce((sum, sale) => sum + (Number(sale.grossProfit) || 0), 0);

      summaryHost.innerHTML = `
        <span class="pill">${plainNumber(rows.length)} invoices</span>
        <span class="pill">Sales ${esc(money(total))}</span>
        <span class="pill">Due ${esc(money(due))}</span>
        <span class="pill">Profit ${esc(money(profit))}</span>`;

      const pageData = paginate(rows, page, PAGE_SIZE);
      page = pageData.page;

      rowsHost.innerHTML =
        renderTable({
          columns: [
            {
              label: "Invoice",
              html: true,
              cell: (sale) => `
                <div class="cell-title">${esc(sale.invoiceNumber)}</div>
                <div class="cell-sub">${esc(sale.itemsSummary || (sale.items?.length || 0) + " item(s)")}</div>`
            },
            { label: "Date", html: true, cell: (sale) => esc(dateCell(sale.saleDate)) },
            {
              label: "Customer",
              html: true,
              cell: (sale) => `
                <div>${esc(sale.customerName || "Walk-in")}</div>
                <div class="cell-sub">${esc(sale.customerPhone || "")}</div>`
            },
            { label: "Total", align: "right", html: true, cell: (sale) => moneyCell(sale.grandTotal) },
            {
              label: "Due",
              align: "right",
              html: true,
              cell: (sale) =>
                Number(sale.dueAmount) > 0
                  ? `<span class="neg">${esc(money(sale.dueAmount))}</span>`
                  : `<span class="muted">—</span>`
            },
            {
              label: "Profit",
              align: "right",
              html: true,
              cell: (sale) =>
                `<span class="${Number(sale.grossProfit) < 0 ? "neg" : "pos"}">${esc(money(sale.grossProfit))}</span>`
            },
            { label: "Status", html: true, cell: (sale) => saleBadge(sale.status) }
          ],
          rows: pageData.items,
          empty: "No invoices in this range."
        }) + pagerMarkup({ ...pageData, pageSize: PAGE_SIZE });
    }

    const resetAndPaint = () => {
      page = 1;
      paint();
    };

    searchInput.addEventListener("input", resetAndPaint);
    fromInput.addEventListener("change", resetAndPaint);
    toInput.addEventListener("change", resetAndPaint);
    statusInput.addEventListener("change", resetAndPaint);

    rowsHost.addEventListener("click", (event) => {
      const pagerButton = event.target.closest("[data-page]");
      if (pagerButton) {
        page += pagerButton.dataset.page === "next" ? 1 : -1;
        paint();
        return;
      }
      const row = event.target.closest("tr[data-id]");
      if (row) openSaleDrawer(sales.find((sale) => sale.id === row.dataset.id));
    });

    root.querySelector("#s-export").addEventListener("click", () => {
      exportCsv(
        "sales.csv",
        ["Invoice", "Date", "Customer", "Phone", "Total (BDT)", "Paid", "Due", "Profit", "Status", "Payment"],
        filtered().map((sale) => [
          sale.invoiceNumber,
          dateCell(sale.saleDate),
          sale.customerName || "Walk-in",
          sale.customerPhone || "",
          taka(sale.grandTotal).toFixed(2),
          taka(sale.paidAmount).toFixed(2),
          taka(sale.dueAmount).toFixed(2),
          taka(sale.grossProfit).toFixed(2),
          sale.status,
          sale.paymentMethod || ""
        ])
      );
    });

    paint();
  }
};

export function openSaleDrawer(sale) {
  if (!sale) return;
  const items = Array.isArray(sale.items) ? sale.items : [];

  const itemsTable = items.length
    ? `<div class="table-wrap"><table>
         <thead><tr>
           <th>Item</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Total</th>
         </tr></thead>
         <tbody>
           ${items
             .map(
               (item) => `<tr>
                 <td>
                   <div class="cell-title">${esc(item.itemName || "Item")}</div>
                   ${item.imeiNumber ? `<div class="cell-sub">IMEI ${esc(item.imeiNumber)}</div>` : ""}
                   ${item.batteryCode ? `<div class="cell-sub">Battery ${esc(item.batteryCode)}</div>` : ""}
                 </td>
                 <td class="num">${esc(item.quantity ?? 1)}</td>
                 <td class="num">${esc(money(item.actualSellingPrice))}</td>
                 <td class="num">${esc(money(item.totalPrice))}</td>
               </tr>`
             )
             .join("")}
         </tbody>
       </table></div>`
    : emptyState("This invoice has no line items in the cloud copy.");

  openDrawer({
    title: `Invoice ${sale.invoiceNumber}`,
    body: `
      <p style="margin-bottom:12px">
        <button class="btn btn-soft" type="button" data-print-invoice>
          <svg viewBox="0 0 24 24" aria-hidden="true" style="width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round"><path d="M7 8V4h10v4"/><rect x="4" y="8" width="16" height="7" rx="2"/><path d="M7 15h10v5H7z"/></svg>
          Print invoice
        </button>
      </p>
      <div>
        <div class="section-label">Summary</div>
        ${detailList([
          ["Date", esc(dateCell(sale.saleDate))],
          ["Status", saleBadge(sale.status)],
          ["Customer", esc(sale.customerName || "Walk-in")],
          ["Phone", esc(sale.customerPhone || "")],
          ["Payment", esc(sale.paymentMethod || "")],
          ["Sold by", esc(sale.soldBy || sale.soldByEmail || "")]
        ])}
      </div>
      <div>
        <div class="section-label">Amounts</div>
        ${detailList([
          ["Subtotal", esc(money(sale.subtotal))],
          ["Discount", esc(money(sale.discount))],
          ["Total", `<strong>${esc(money(sale.grandTotal))}</strong>`],
          ["Paid", esc(money(sale.paidAmount))],
          ["Due", esc(money(sale.dueAmount))],
          ["Change", esc(money(sale.changeAmount))],
          ["Cost", esc(money(sale.totalCost))],
          ["Gross profit", esc(money(sale.grossProfit))]
        ])}
      </div>
      <div>
        <div class="section-label">Items (${items.length})</div>
        ${itemsTable}
      </div>
      ${sale.notes ? `<div><div class="section-label">Notes</div><p class="muted">${esc(sale.notes)}</p></div>` : ""}`,
  });

  const printButton = document.querySelector("#drawer-body [data-print-invoice]");
  if (printButton) printButton.addEventListener("click", () => printInvoice(sale));
}

/** Printable receipt built from the same fields the drawer shows. */
export function printInvoice(sale) {
  if (!sale) return;
  const items = Array.isArray(sale.items) ? sale.items : [];
  const rows = items.length
    ? items
        .map(
          (item) => `<tr>
            <td>${esc(item.itemName || "Item")}${item.imeiNumber ? `<br /><small>IMEI ${esc(item.imeiNumber)}</small>` : ""}</td>
            <td class="num">${esc(item.quantity ?? 1)}</td>
            <td class="num">${esc(money(item.actualSellingPrice))}</td>
            <td class="num">${esc(money(item.totalPrice))}</td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="4">No line items in the cloud copy.</td></tr>`;

  printSheet(
    `Invoice ${sale.invoiceNumber || ""}`,
    `
      <div class="statement">
        <div class="stmt-row"><span>Customer</span><strong>${esc(sale.customerName || "Walk-in")}</strong></div>
        <div class="stmt-row"><span>Date</span><span>${esc(dateCell(sale.saleDate))}</span></div>
        <div class="stmt-row"><span>Payment</span><span>${esc(sale.paymentMethod || "")}</span></div>
        <div class="stmt-row"><span>Status</span><span>${esc(sale.status || "")}</span></div>
      </div>
      <h2 class="print-sub">Items</h2>
      <table>
        <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Total</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="statement">
        <div class="stmt-row"><span>Subtotal</span><span>${esc(money(sale.subtotal))}</span></div>
        <div class="stmt-row is-deduct"><span>Discount</span><span>- ${esc(money(sale.discount))}</span></div>
        <div class="stmt-row is-sub"><span>Total</span><strong>${esc(money(sale.grandTotal))}</strong></div>
        <div class="stmt-row"><span>Paid</span><span>${esc(money(sale.paidAmount))}</span></div>
        <div class="stmt-row"><span>Due</span><span>${esc(money(sale.dueAmount))}</span></div>
      </div>
      <p class="print-foot">Reprinted from the cloud copy${sale.soldBy ? ` · sold by ${esc(sale.soldBy)}` : ""}.</p>`
  );
}
