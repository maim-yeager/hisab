/**
 * Dues: who owes money, for how long, and which invoice created the debt.
 * Read-only — no "mark as paid" here on purpose (the Android app owns writes).
 */

import { getLoaded, matchesSearch } from "../data.js";
import {
  AGING_BUCKETS,
  agingSummary,
  bucketFor,
  customerBalances,
  daysSince,
  dueInvoices,
  sumBy
} from "../metrics.js";
import { formatDate, money, plainNumber } from "../format.js";
import {
  badge,
  dateCell,
  esc,
  exportCsv,
  kpiCard,
  paginate,
  pagerMarkup,
  renderTable
} from "../ui.js";
import { openSaleDrawer } from "./sales.js";

const PAGE_SIZE = 15;
const taka = (paise) => (Number(paise) || 0) / 100;

export const duesView = {
  id: "dues",
  label: "Dues",
  title: "Dues & Receivables",
  icon: "dues",
  subtitle: "Outstanding customer balances, oldest first",

  render(root) {
    const sales = getLoaded("sales");
    const customers = getLoaded("customers");
    const open = sortOldest(dueInvoices(sales));
    const balances = customerBalances(customers, sales);
    const totalDue = sumBy(open, (sale) => sale.dueAmount);
    const oldest = open.length ? daysSince(open[0].saleDate) : 0;
    const buckets = agingSummary(open);

    let page = 1;
    let bucketLabel = "";

    root.innerHTML = `
      <div class="kpi-grid">
        ${kpiCard({ label: "Total receivable", value: money(totalDue), note: `${open.length} open invoices`, accent: "var(--loss)" })}
        ${kpiCard({ label: "Customers owing", value: plainNumber(balances.length), note: "Names with a balance", accent: "var(--warning)" })}
        ${kpiCard({ label: "Oldest invoice", value: oldest ? `${plainNumber(oldest)} days` : "—", note: open.length ? formatDate(open[0].saleDate) : "Nothing outstanding", accent: "var(--purple)" })}
        ${kpiCard({ label: "Over 90 days", value: money(buckets[3].total), note: `${buckets[3].count} invoices`, accent: "var(--indigo-variant)" })}
      </div>

      <section class="card">
        <div class="card-head">
          <h3>Ageing</h3>
          <span class="muted">Based on the invoice date</span>
        </div>
        <div class="aging-grid">
          ${buckets
            .map(
              (bucket) => `
              <button class="aging-card" type="button" data-bucket="${esc(bucket.label)}"
                      aria-pressed="${bucketLabel === bucket.label}">
                <span class="aging-label">${esc(bucket.label)}</span>
                <strong class="aging-value">${money(bucket.total)}</strong>
                <span class="aging-meta">${bucket.count} invoice${bucket.count === 1 ? "" : "s"}</span>
                <span class="aging-bar tone-${esc(bucket.tone)}"><span style="width:${totalDue ? (bucket.total / totalDue) * 100 : 0}%"></span></span>
              </button>`
            )
            .join("")}
        </div>
      </section>

      <section class="card">
        <div class="card-head">
          <h3>Open invoices</h3>
          <button id="d-export-invoices" class="btn btn-soft" type="button">Export CSV</button>
        </div>
        <div class="toolbar">
          <input id="d-search" class="grow" type="search" placeholder="Invoice, customer or phone" aria-label="Search open invoices" />
          <select id="d-filter" aria-label="Age filter">
            <option value="">All ages</option>
            ${AGING_BUCKETS.map((bucket) => `<option value="${esc(bucket.label)}">${esc(bucket.label)}</option>`).join("")}
          </select>
          <input id="d-min" type="number" min="0" step="1" placeholder="Min days" aria-label="Minimum days overdue" style="width:110px" />
        </div>
        <div id="d-invoice-rows"></div>
      </section>

      <section class="card">
        <div class="card-head">
          <h3>Customer balances</h3>
          <button id="d-export-customers" class="btn btn-soft" type="button">Export CSV</button>
        </div>
        <input id="d-customer-search" type="search" placeholder="Search customers" aria-label="Search customers" />
        <div id="d-customer-rows" style="margin-top:10px"></div>
      </section>`;

    const invoiceHost = root.querySelector("#d-invoice-rows");
    const customerHost = root.querySelector("#d-customer-rows");
    const searchInput = root.querySelector("#d-search");
    const filterInput = root.querySelector("#d-filter");
    const minInput = root.querySelector("#d-min");
    const customerSearch = root.querySelector("#d-customer-search");

    const filteredInvoices = () => {
      const minDays = Number(minInput.value) || 0;
      return open.filter((sale) => {
        const days = daysSince(sale.saleDate);
        if (minDays && days < minDays) return false;
        if (bucketLabel && bucketFor(days).label !== bucketLabel) return false;
        return matchesSearch(sale, ["invoiceNumber", "customerName", "customerPhone"], searchInput.value);
      });
    };

    const filteredCustomers = () =>
      balances.filter((row) => matchesSearch(row, ["name", "phone"], customerSearch.value));

    function paintInvoices() {
      const rows = filteredInvoices();
      const pageData = paginate(rows, page, PAGE_SIZE);
      page = pageData.page;
      invoiceHost.innerHTML =
        renderTable({
          columns: [
            {
              label: "Invoice",
              html: true,
              cell: (sale) => `<div class="cell-title">${esc(sale.invoiceNumber)}</div><div class="cell-sub">${esc(dateCell(sale.saleDate))}</div>`
            },
            {
              label: "Customer",
              html: true,
              cell: (sale) => `<div>${esc(sale.customerName || "Walk-in")}</div><div class="cell-sub">${esc(sale.customerPhone || "")}</div>`
            },
            {
              label: "Age",
              html: true,
              cell: (sale) => {
                const days = daysSince(sale.saleDate);
                const bucket = bucketFor(days);
                return `${badge(`${days} d`, bucket.tone)} <span class="cell-sub">${esc(bucket.label)}</span>`;
              }
            },
            { label: "Total", align: "right", html: true, cell: (sale) => money(sale.grandTotal) },
            { label: "Paid", align: "right", html: true, cell: (sale) => money(sale.paidAmount) },
            {
              label: "Due",
              align: "right",
              html: true,
              cell: (sale) => `<span class="neg"><strong>${money(sale.dueAmount)}</strong></span>`
            }
          ],
          rows: pageData.items,
          empty: "Nothing outstanding with these filters."
        }) + (rows.length > PAGE_SIZE ? pagerMarkup({ ...pageData, pageSize: PAGE_SIZE }) : "");
    }

    function paintCustomers() {
      const rows = filteredCustomers();
      customerHost.innerHTML = renderTable({
        columns: [
          {
            label: "Customer",
            html: true,
            cell: (row) => `<div class="cell-title">${esc(row.name)}</div><div class="cell-sub">${esc(row.phone || "no phone")}</div>`
          },
          { label: "Open", align: "right", cell: (row) => plainNumber(row.invoices) },
          {
            label: "Oldest",
            align: "right",
            html: true,
            cell: (row) => (row.ageDays ? `${badge(`${row.ageDays} d`, bucketFor(row.ageDays).tone)}` : '<span class="muted">—</span>')
          },
          {
            label: "Last purchase",
            html: true,
            cell: (row) => `<span class="muted">${esc(row.lastPurchase ? formatDate(row.lastPurchase) : "—")}</span>`
          },
          {
            label: "Balance",
            align: "right",
            html: true,
            cell: (row) => `<span class="neg"><strong>${money(row.due)}</strong></span>`
          }
        ],
        rows,
        rowId: (row) => row.id,
        empty: "No customer carries a balance."
      });
    }

    const resetAndPaint = () => {
      page = 1;
      paintInvoices();
    };

    searchInput.addEventListener("input", resetAndPaint);
    filterInput.addEventListener("change", () => {
      bucketLabel = filterInput.value;
      root.querySelectorAll("[data-bucket]").forEach((node) => {
        node.setAttribute("aria-pressed", String(node.dataset.bucket === bucketLabel));
      });
      resetAndPaint();
    });
    minInput.addEventListener("input", resetAndPaint);
    customerSearch.addEventListener("input", paintCustomers);

    invoiceHost.addEventListener("click", (event) => {
      const pagerButton = event.target.closest("[data-page]");
      if (pagerButton) {
        page += pagerButton.dataset.page === "next" ? 1 : -1;
        paintInvoices();
        return;
      }
      const row = event.target.closest("tr[data-id]");
      if (row) openSaleDrawer(sales.find((sale) => sale.id === row.dataset.id));
    });

    root.querySelectorAll("[data-bucket]").forEach((node) => {
      node.addEventListener("click", () => {
        bucketLabel = bucketLabel === node.dataset.bucket ? "" : node.dataset.bucket;
        filterInput.value = bucketLabel;
        root.querySelectorAll("[data-bucket]").forEach((other) => {
          other.setAttribute("aria-pressed", String(other.dataset.bucket === bucketLabel));
        });
        resetAndPaint();
      });
    });

    root.querySelector("#d-export-invoices").addEventListener("click", () => {
      exportCsv(
        "open-invoices.csv",
        ["Invoice", "Date", "Customer", "Phone", "Total (BDT)", "Paid (BDT)", "Due (BDT)", "Age (days)", "Bucket"],
        filteredInvoices().map((sale) => [
          sale.invoiceNumber,
          dateCell(sale.saleDate),
          sale.customerName || "Walk-in",
          sale.customerPhone || "",
          taka(sale.grandTotal).toFixed(2),
          taka(sale.paidAmount).toFixed(2),
          taka(sale.dueAmount).toFixed(2),
          daysSince(sale.saleDate),
          bucketFor(daysSince(sale.saleDate)).label
        ])
      );
    });

    root.querySelector("#d-export-customers").addEventListener("click", () => {
      exportCsv(
        "customer-balances.csv",
        ["Customer", "Phone", "Open invoices", "Oldest (days)", "Last purchase", "Balance (BDT)"],
        filteredCustomers().map((row) => [
          row.name,
          row.phone,
          row.invoices,
          row.ageDays,
          row.lastPurchase ? formatDate(row.lastPurchase) : "",
          taka(row.due).toFixed(2)
        ])
      );
    });

    paintInvoices();
    paintCustomers();
  }
};

function sortOldest(rows) {
  return [...rows].sort((a, b) => new Date(a.saleDate || 0) - new Date(b.saleDate || 0));
}
