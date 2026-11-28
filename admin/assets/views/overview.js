/**
 * Overview: the numbers the owner wants to see first.
 */

import { getLoaded, isLiveProduct, sortNewest } from "../data.js";
import {
  daysAgo,
  money,
  moneyCompact,
  plainNumber,
  startOfDay,
  today,
  withinRange
} from "../format.js";
import { dateCell, esc, kpiCard, moneyCell, renderTable, stockBadge } from "../ui.js";
import { openSaleDrawer } from "./sales.js";

const DAY_LABEL = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" });
const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "short" });

const sum = (rows, pick) =>
  rows.reduce((total, row) => total + (Number(pick(row)) || 0), 0);

export const overviewView = {
  id: "overview",
  label: "Overview",
  title: "Overview",
  icon: "overview",
  subtitle: (ctx) =>
    ctx.shop?.shopName
      ? `${ctx.shop.shopName} — snapshot of the cloud database`
      : "Snapshot of the cloud database",

  render(root) {
    const sales = getLoaded("sales").filter((sale) => sale.status !== "RETURNED");
    const products = getLoaded("products").filter(isLiveProduct);
    const customers = getLoaded("customers");
    const expenses = getLoaded("expenses");

    const todayStart = today();
    const monthStart = daysAgo(29);

    const todaySales = sales.filter((sale) => withinRange(sale.saleDate, todayStart, todayStart));
    const monthSales = sales.filter((sale) => withinRange(sale.saleDate, monthStart, todayStart));
    const monthExpenses = expenses.filter((expense) =>
      withinRange(expense.date, monthStart, todayStart)
    );

    const stockValue = sum(products, (product) => (product.buyPrice || 0) * (product.stockQuantity || 0));
    const lowStock = products
      .filter((product) => (product.stockQuantity || 0) <= Math.max(product.minStockThreshold || 0, 1))
      .sort((a, b) => (a.stockQuantity || 0) - (b.stockQuantity || 0));

    const revenue = sum(monthSales, (sale) => sale.grandTotal);
    const profit = sum(monthSales, (sale) => sale.grossProfit);
    const expenseTotal = sum(monthExpenses, (expense) => expense.amount);
    const totalDue = sum(customers, (customer) => Math.max(customer.currentDue || 0, 0));

    if (!sales.length && !products.length) {
      root.innerHTML = `
        <div class="card">
          <h3>No cloud data yet</h3>
          <p class="muted" style="margin-top:8px">
            Open the Android app while signed in and use its cloud sync once
            (Settings → Sync). Everything it uploads shows up here.
          </p>
        </div>`;
      return;
    }

    root.innerHTML = `
      <div class="kpi-grid">
        ${kpiCard({
          label: "Today's sales",
          value: money(sum(todaySales, (sale) => sale.grandTotal)),
          note: `${todaySales.length} invoice${todaySales.length === 1 ? "" : "s"}`,
          accent: "var(--indigo-variant)"
        })}
        ${kpiCard({
          label: "Revenue (30 days)",
          value: money(revenue),
          note: `${monthSales.length} invoices`,
          accent: "var(--info)"
        })}
        ${kpiCard({
          label: "Gross profit (30 days)",
          value: money(profit),
          note: revenue ? `${((profit / revenue) * 100).toFixed(1)}% margin` : "No sales yet",
          accent: "var(--profit)"
        })}
        ${kpiCard({
          label: "Customer due",
          value: money(totalDue),
          note: "Outstanding across all customers",
          accent: "var(--loss)"
        })}
        ${kpiCard({
          label: "Stock value (cost)",
          value: money(stockValue),
          note: `${plainNumber(products.length)} live products`,
          accent: "var(--cyan)"
        })}
        ${kpiCard({
          label: "Expenses (30 days)",
          value: money(expenseTotal),
          note: `${monthExpenses.length} entries`,
          accent: "var(--warning)"
        })}
      </div>

      <div class="grid-2">
        <section class="card">
          <div class="card-head">
            <h3>Last 7 days</h3>
            <span class="muted">${money(sum(sales.filter((sale) =>
              withinRange(sale.saleDate, daysAgo(6), todayStart)
            ), (sale) => sale.grandTotal))} total</span>
          </div>
          ${chartMarkup(sales)}
        </section>

        <section class="card">
          <div class="card-head">
            <h3>Top sellers</h3>
            <span class="muted">All time, by units sold</span>
          </div>
          ${renderTable({
            columns: [
              {
                label: "Product",
                html: true,
                cell: (product) => `
                  <div class="cell-title">${esc(product.name)}</div>
                  <div class="cell-sub">${esc([product.brand, product.model].filter(Boolean).join(" "))}</div>`
              },
              {
                label: "Sold",
                align: "right",
                html: true,
                cell: (product) => `${plainNumber(product.soldQuantity)} <span class="cell-sub">× ${money(product.defaultSellPrice)}</span>`
              }
            ],
            rows: [...products].sort((a, b) => (b.soldQuantity || 0) - (a.soldQuantity || 0)).slice(0, 5),
            empty: "No products yet."
          })}
        </section>
      </div>

      <div class="grid-2">
        <section class="card">
          <div class="card-head">
            <h3>Recent invoices</h3>
            <a class="muted" href="#/sales">Open sales →</a>
          </div>
          ${renderTable({
            columns: [
              {
                label: "Invoice",
                html: true,
                cell: (sale) => `
                  <div class="cell-title">${esc(sale.invoiceNumber)}</div>
                  <div class="cell-sub">${esc(sale.customerName || "Walk-in")}</div>`
              },
              { label: "Date", html: true, cell: (sale) => esc(dateCell(sale.saleDate)) },
              { label: "Total", align: "right", html: true, cell: (sale) => moneyCell(sale.grandTotal) },
              { label: "Profit", align: "right", html: true, cell: (sale) => `<span class="${sale.grossProfit < 0 ? "neg" : "pos"}">${moneyCell(sale.grossProfit)}</span>` }
            ],
            rows: sortNewest(sales, "saleDate").slice(0, 6),
            empty: "No invoices yet."
          })}
        </section>

        <section class="card">
          <div class="card-head">
            <h3>Needs restocking</h3>
            <span class="muted">${lowStock.length} product${lowStock.length === 1 ? "" : "s"}</span>
          </div>
          ${renderTable({
            columns: [
              { label: "Product", html: true, cell: (product) => `<div class="cell-title">${esc(product.name)}</div><div class="cell-sub">${esc(product.category || "—")}</div>` },
              { label: "Stock", html: true, cell: (product) => stockBadge(product) },
              { label: "Buy price", align: "right", html: true, cell: (product) => moneyCell(product.buyPrice) }
            ],
            rows: lowStock.slice(0, 8),
            empty: "All products are above their minimum stock."
          })}
        </section>
      </div>`;

    root.querySelectorAll('[href="#/sales"]').forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        window.location.hash = "#/sales";
      });
    });

    const salesById = new Map(sales.map((sale) => [sale.id, sale]));
    root.querySelectorAll(".card tr[data-id]").forEach((row) => {
      const sale = salesById.get(row.dataset.id);
      if (sale) row.addEventListener("click", () => openSaleDrawer(sale));
    });
  }
};

function chartMarkup(sales) {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = daysAgo(6 - index);
    const total = sum(
      sales.filter((sale) => withinRange(sale.saleDate, date, date)),
      (sale) => sale.grandTotal
    );
    return { date, total };
  });
  const peak = Math.max(...days.map((day) => day.total), 1);

  return `
    <div class="chart">
      ${days
        .map(({ date, total }) => {
          const height = total > 0 ? Math.max((total / peak) * 100, 4) : 2;
          return `
            <div class="chart-col" title="${DAY_LABEL.format(date)} · ${money(total)}">
              <div class="chart-bar-track">
                <div class="chart-bar${total > 0 ? "" : " is-empty"}" style="height:${height}%"></div>
              </div>
              <span class="chart-value">${total > 0 ? moneyCompact(total) : "—"}</span>
              <span class="chart-label">${WEEKDAY.format(date)}</span>
            </div>`;
        })
        .join("")}
    </div>`;
}

// Kept exported so other views can build the same "today" comparison.
export function todayStartMillis() {
  return startOfDay(new Date()).getTime();
}
