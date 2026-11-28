/**
 * Analytics: monthly revenue/profit trend plus who/what produces the money.
 * Every figure is derived from the cloud copy — nothing is written back.
 */

import { getLoaded } from "../data.js";
import {
  groupTotals,
  inRange,
  itemTypeSplit,
  monthlySeries,
  sumBy,
  topItems
} from "../metrics.js";
import { money, moneyCompact, plainNumber, percent } from "../format.js";
import { emptyState, esc, exportCsv, kpiCard, renderTable } from "../ui.js";

const RANGES = [3, 6, 12];
const taka = (paise) => (Number(paise) || 0) / 100;

export const analyticsView = {
  id: "analytics",
  label: "Analytics",
  title: "Analytics",
  icon: "analytics",
  subtitle: "Where the revenue and the profit actually come from",

  render(root) {
    const sales = getLoaded("sales").filter((sale) => sale.status !== "RETURNED");
    let months = 12;

    paint();

    root.addEventListener("click", (event) => {
      const button = event.target.closest("[data-months]");
      if (!button) return;
      months = Number(button.dataset.months) || 12;
      paint();
    });

    function paint() {
      const series = monthlySeries(sales, months);
      const from = new Date(series[0].start);
      const rangeSales = inRange(sales, from, new Date());
      const revenue = sumBy(rangeSales, (sale) => sale.grandTotal);
      const profit = sumBy(rangeSales, (sale) => sale.grossProfit);
      const units = sumBy(rangeSales, (sale) =>
        (Array.isArray(sale.items) ? sale.items : []).reduce(
          (total, item) => total + (Number(item.quantity) || 0),
          0
        )
      );

      const staff = groupTotals(rangeSales, (sale) => sale.soldBy || sale.soldByEmail || "Unknown");
      const payments = groupTotals(rangeSales, (sale) => sale.paymentMethod || "CASH");
      const types = itemTypeSplit(rangeSales);
      const items = topItems(rangeSales, 10);

      const head = `
        <div class="toolbar">
          <div class="segmented" role="group" aria-label="Range">
            ${RANGES.map(
              (value) => `<button type="button" data-months="${value}"${
                value === months ? ' aria-pressed="true"' : ""
              }>${value} months</button>`
            ).join("")}
          </div>
          <span class="pill">${plainNumber(rangeSales.length)} invoices</span>
          <span class="pill">${plainNumber(units)} units</span>
          <button id="an-export" class="btn btn-soft" type="button" style="margin-left:auto">Export CSV</button>
        </div>`;

      if (!sales.length) {
        root.innerHTML = head + emptyState("No invoices in the cloud copy yet.");
        return;
      }

      root.innerHTML = `
        ${head}
        <div class="kpi-grid">
          ${kpiCard({ label: "Revenue", value: money(revenue), note: `${months}-month window`, accent: "var(--indigo-variant)" })}
          ${kpiCard({ label: "Gross profit", value: money(profit), note: `${percent(profit, revenue)} margin`, accent: "var(--profit)" })}
          ${kpiCard({ label: "Average invoice", value: money(rangeSales.length ? Math.round(revenue / rangeSales.length) : 0), note: `${plainNumber(rangeSales.length)} invoices`, accent: "var(--info)" })}
          ${kpiCard({ label: "Units sold", value: plainNumber(units), note: "Line items across the window", accent: "var(--cyan)" })}
        </div>

        <section class="card">
          <div class="card-head">
            <h3>Monthly trend</h3>
            <span class="muted">Revenue vs gross profit</span>
          </div>
          ${chartMarkup(series)}
          <div class="legend">
            <span class="legend-key is-revenue"></span>Revenue
            <span class="legend-key is-profit"></span>Gross profit
          </div>
        </section>

        <div class="grid-2">
          <section class="card">
            <div class="card-head"><h3>Top products by revenue</h3><span class="muted">Window total</span></div>
            ${renderTable({
              columns: [
                {
                  label: "Item",
                  html: true,
                  cell: (row) => `<div class="cell-title">${esc(row.label)}</div><div class="cell-sub">${esc(row.type)}</div>`
                },
                { label: "Qty", align: "right", cell: (row) => plainNumber(row.qty) },
                { label: "Revenue", align: "right", html: true, cell: (row) => money(row.revenue) },
                {
                  label: "Profit",
                  align: "right",
                  html: true,
                  cell: (row) => `<span class="${row.profit < 0 ? "neg" : "pos"}">${money(row.profit)}</span>`
                }
              ],
              rows: items,
              rowId: (row) => "",
              empty: "No line items in this window."
            })}
          </section>

          <section class="card">
            <div class="card-head"><h3>Sales by staff</h3><span class="muted">From soldBy</span></div>
            ${renderTable({
              columns: [
                { label: "Staff", html: true, cell: (row) => `<div class="cell-title">${esc(row.label)}</div>` },
                { label: "Invoices", align: "right", cell: (row) => plainNumber(row.count) },
                { label: "Revenue", align: "right", html: true, cell: (row) => money(row.revenue) },
                { label: "Share", align: "right", cell: (row) => percent(row.revenue, revenue) }
              ],
              rows: staff,
              rowId: (row) => "",
              empty: "No staff names on these invoices."
            })}
          </section>
        </div>

        <div class="grid-2">
          <section class="card">
            <div class="card-head"><h3>Payment methods</h3><span class="muted">By invoice value</span></div>
            ${renderTable({
              columns: [
                { label: "Method", html: true, cell: (row) => `<div class="cell-title">${esc(row.label)}</div>` },
                { label: "Invoices", align: "right", cell: (row) => plainNumber(row.count) },
                { label: "Revenue", align: "right", html: true, cell: (row) => money(row.revenue) },
                {
                  label: "Share",
                  align: "right",
                  html: true,
                  cell: (row) => shareBar(row.revenue, revenue)
                }
              ],
              rows: payments,
              rowId: (row) => "",
              empty: "No payment data."
            })}
          </section>

          <section class="card">
            <div class="card-head"><h3>Revenue by item type</h3><span class="muted">Products, batteries, services</span></div>
            ${renderTable({
              columns: [
                { label: "Type", html: true, cell: (row) => `<div class="cell-title">${esc(row.label)}</div>` },
                { label: "Lines", align: "right", cell: (row) => plainNumber(row.count) },
                { label: "Revenue", align: "right", html: true, cell: (row) => money(row.revenue) },
                { label: "Profit", align: "right", html: true, cell: (row) => money(row.profit) }
              ],
              rows: types,
              rowId: (row) => "",
              empty: "No line items in this window."
            })}
          </section>
        </div>`;

      wire();
    }

    function wire() {
      const exportButton = root.querySelector("#an-export");
      if (!exportButton) return;
      exportButton.addEventListener("click", () => {
        const series = monthlySeries(sales, months);
        exportCsv(
          `analytics-${months}m.csv`,
          ["Month", "Invoices", "Revenue (BDT)", "Gross profit (BDT)"],
          series.map((bucket) => [
            bucket.caption,
            bucket.invoices,
            taka(bucket.revenue).toFixed(2),
            taka(bucket.profit).toFixed(2)
          ])
        );
        exportButton.blur();
      });
    }
  }
};

function shareBar(part, whole) {
  const width = whole ? Math.max((part / whole) * 100, part > 0 ? 2 : 0) : 0;
  return `
    <span class="share-wrap">
      <span class="share"><span style="width:${width.toFixed(1)}%"></span></span>
      <span class="share-label">${percent(part, whole)}</span>
    </span>`;
}

function chartMarkup(series) {
  const peak = Math.max(...series.map((bucket) => bucket.revenue), 1);
  return `
    <div class="chart chart-duo">
      ${series
        .map((bucket) => {
          const revenueHeight = bucket.revenue > 0 ? Math.max((bucket.revenue / peak) * 100, 4) : 2;
          const profitHeight = bucket.profit > 0 ? Math.max((bucket.profit / peak) * 100, 3) : 2;
          return `
            <div class="chart-col"
                 title="${esc(bucket.caption)} · revenue ${money(bucket.revenue)} · profit ${money(bucket.profit)} · ${bucket.invoices} invoices">
              <div class="chart-pair">
                <div class="chart-bar-track">
                  <div class="chart-bar${bucket.revenue > 0 ? "" : " is-empty"}" style="height:${revenueHeight}%"></div>
                </div>
                <div class="chart-bar-track">
                  <div class="chart-bar is-profit${bucket.profit > 0 ? "" : " is-empty"}" style="height:${profitHeight}%"></div>
                </div>
              </div>
              <span class="chart-value">${bucket.revenue > 0 ? moneyCompact(bucket.revenue) : "—"}</span>
              <span class="chart-label">${esc(bucket.label)}</span>
            </div>`;
        })
        .join("")}
    </div>`;
}
