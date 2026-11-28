/**
 * Reports: a printable profit & loss statement for any date range, plus a
 * day-by-day breakdown. Everything is read-only and derives from the cloud copy.
 */

import { getLoaded } from "../data.js";
import { dailySeries, profitAndLoss, sumBy } from "../metrics.js";
import {
  dateInputValue,
  daysAgo,
  endOfDay,
  formatDate,
  money,
  parseDateInput,
  startOfDay,
  today
} from "../format.js";
import {
  emptyState,
  esc,
  exportCsv,
  moneyCell,
  printSheet,
  renderTable
} from "../ui.js";

const taka = (paise) => (Number(paise) || 0) / 100;

const PRESETS = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "month", label: "This month" },
  { id: "lastmonth", label: "Last month" }
];

export const reportsView = {
  id: "reports",
  label: "Reports",
  title: "Reports",
  icon: "report",
  subtitle: "Profit & loss statement for the period you choose",

  render(root) {
    const sales = getLoaded("sales");
    const expenses = getLoaded("expenses");

    let from = daysAgo(29);
    let to = today();

    root.innerHTML = `
      <div class="toolbar">
        <div class="segmented" role="group" aria-label="Presets">
          ${PRESETS.map(
            (preset) => `<button type="button" data-preset="${preset.id}">${esc(preset.label)}</button>`
          ).join("")}
        </div>
        <label class="field-inline"><span>From</span>
          <input id="r-from" type="date" value="${dateInputValue(from)}" aria-label="From date" />
        </label>
        <label class="field-inline"><span>To</span>
          <input id="r-to" type="date" value="${dateInputValue(to)}" aria-label="To date" />
        </label>
        <button id="r-print" class="btn btn-primary" type="button">Print statement</button>
        <button id="r-export" class="btn btn-soft" type="button">Export CSV</button>
      </div>
      <div id="r-body"></div>`;

    const body = root.querySelector("#r-body");
    const fromInput = root.querySelector("#r-from");
    const toInput = root.querySelector("#r-to");

    function paint() {
      const pnl = profitAndLoss({ sales, expenses, from, to });
      const prevLength = Math.max(
        1,
        Math.round((endOfDay(to).getTime() - startOfDay(from).getTime()) / 86400000) + 1
      );
      const prevTo = new Date(startOfDay(from).getTime() - 86400000);
      const prevFrom = new Date(startOfDay(prevTo).getTime() - (prevLength - 1) * 86400000);
      const previous = profitAndLoss({ sales, expenses, from: prevFrom, to: prevTo });
      const delta = previous.revenue
        ? ((pnl.revenue - previous.revenue) / previous.revenue) * 100
        : null;

      const daily = dailySeries(sales, expenses, from, to);
      const totals = {
        revenue: sumBy(daily, (row) => row.revenue),
        profit: sumBy(daily, (row) => row.profit),
        expenses: sumBy(daily, (row) => row.expenses),
        net: sumBy(daily, (row) => row.net)
      };

      if (!sales.length && !expenses.length) {
        body.innerHTML = emptyState("No sales or expense data in the cloud copy yet.");
        return;
      }

      body.innerHTML = `
        <div class="grid-2">
          <section class="card">
            <div class="card-head">
              <h3>Profit &amp; loss</h3>
              <span class="muted">${esc(formatDate(from))} – ${esc(formatDate(to))}</span>
            </div>
            ${statementMarkup(pnl, delta)}
          </section>

          <section class="card">
            <div class="card-head">
              <h3>Expenses by category</h3>
              <span class="muted">${pnl.expenses.length} entries</span>
            </div>
            ${renderTable({
              columns: [
                { label: "Category", html: true, cell: (row) => `<div class="cell-title">${esc(row.label)}</div>` },
                { label: "Entries", align: "right", cell: (row) => String(row.count) },
                { label: "Amount", align: "right", html: true, cell: (row) => money(row.revenue) },
                {
                  label: "Share",
                  align: "right",
                  cell: (row) => (pnl.spend ? ((row.revenue / pnl.spend) * 100).toFixed(1) + "%" : "—")
                }
              ],
              rows: pnl.expenseByCategory,
              rowId: (row) => "",
              empty: "No expenses in this period."
            })}
          </section>
        </div>

        <section class="card">
          <div class="card-head">
            <h3>Day by day</h3>
            <span class="muted">Newest first · ${daily.length} day${daily.length === 1 ? "" : "s"}</span>
          </div>
          ${renderTable({
            columns: [
              { label: "Date", html: true, cell: (row) => `<div class="cell-title">${esc(formatDate(row.date))}</div><div class="cell-sub">${esc(row.weekday)}</div>` },
              { label: "Invoices", align: "right", cell: (row) => String(row.invoices) },
              { label: "Revenue", align: "right", html: true, cell: (row) => money(row.revenue) },
              { label: "Gross profit", align: "right", html: true, cell: (row) => moneyCell(row.profit) },
              { label: "Expenses", align: "right", html: true, cell: (row) => money(row.expenses) },
              {
                label: "Net",
                align: "right",
                html: true,
                cell: (row) => `<span class="${row.net < 0 ? "neg" : "pos"}"><strong>${money(row.net)}</strong></span>`
              }
            ],
            rows: daily,
            rowId: (row) => "",
            empty: "No days in this range."
          })}
          <div class="table-total">
            <span>Period total</span>
            <span class="num">Revenue ${money(totals.revenue)}</span>
            <span class="num">Profit ${money(totals.profit)}</span>
            <span class="num">Expenses ${money(totals.expenses)}</span>
            <span class="num ${totals.net < 0 ? "neg" : "pos"}">Net ${money(totals.net)}</span>
          </div>
        </section>`;

      wirePrint(pnl, daily);
    }

    function wirePrint(pnl, daily) {
      root.querySelector("#r-print").addEventListener("click", () => {
        printSheet(
          "Profit & loss statement",
          `${statementMarkup(pnl, null)}
           <h2 class="print-sub">Day by day</h2>
           ${renderTable({
             columns: [
               { label: "Date", html: true, cell: (row) => esc(formatDate(row.date)) },
               { label: "Invoices", align: "right", cell: (row) => String(row.invoices) },
               { label: "Revenue", align: "right", html: true, cell: (row) => money(row.revenue) },
               { label: "Expenses", align: "right", html: true, cell: (row) => money(row.expenses) },
               { label: "Net", align: "right", html: true, cell: (row) => money(row.net) }
             ],
             rows: daily,
             rowId: () => "",
             empty: "No days in this range."
           })}
           <p class="print-foot">Range: ${esc(formatDate(from))} – ${esc(formatDate(to))} ·
             Generated from the cloud copy, not from the shop device.</p>`
        );
      });
    }

    function applyRange(nextFrom, nextTo) {
      from = nextFrom;
      to = nextTo;
      fromInput.value = dateInputValue(from);
      toInput.value = dateInputValue(to);
      paint();
    }

    root.querySelectorAll("[data-preset]").forEach((button) => {
      button.addEventListener("click", () => {
        const preset = button.dataset.preset;
        const now = today();
        if (preset === "today") applyRange(now, now);
        if (preset === "yesterday") applyRange(daysAgo(1), daysAgo(1));
        if (preset === "7d") applyRange(daysAgo(6), now);
        if (preset === "30d") applyRange(daysAgo(29), now);
        if (preset === "month") applyRange(new Date(now.getFullYear(), now.getMonth(), 1), now);
        if (preset === "lastmonth") {
          const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          const last = new Date(now.getFullYear(), now.getMonth(), 0);
          applyRange(first, last);
        }
      });
    });

    fromInput.addEventListener("change", () => {
      const parsed = parseDateInput(fromInput.value);
      if (parsed) applyRange(parsed, to);
    });
    toInput.addEventListener("change", () => {
      const parsed = parseDateInput(toInput.value);
      if (parsed) applyRange(from, parsed);
    });

    root.querySelector("#r-export").addEventListener("click", () => {
      const daily = dailySeries(sales, expenses, from, to);
      exportCsv(
        "daily-report.csv",
        ["Date", "Weekday", "Invoices", "Revenue (BDT)", "Gross profit (BDT)", "Expenses (BDT)", "Net (BDT)"],
        daily.map((row) => [
          dateInputValue(row.date),
          row.weekday,
          row.invoices,
          taka(row.revenue).toFixed(2),
          taka(row.profit).toFixed(2),
          taka(row.expenses).toFixed(2),
          taka(row.net).toFixed(2)
        ])
      );
    });

    paint();
  }
};

function statementMarkup(pnl, delta) {
  const change =
    delta == null
      ? "no previous period to compare"
      : `${delta >= 0 ? "▲" : "▼"} ${Math.abs(delta).toFixed(1)}% vs previous period`;
  return `
    <div class="statement">
      <div class="stmt-row">
        <span>Revenue <span class="cell-sub">${esc(change)}</span></span>
        <strong>${money(pnl.revenue)}</strong>
      </div>
      <div class="stmt-row is-deduct">
        <span>Cost of goods sold</span>
        <span>− ${money(pnl.cost)}</span>
      </div>
      <div class="stmt-row is-sub">
        <span>Gross profit <span class="cell-sub">${pnl.grossMargin.toFixed(1)}% margin</span></span>
        <strong>${money(pnl.gross)}</strong>
      </div>
      <div class="stmt-row is-deduct">
        <span>Operating expenses <span class="cell-sub">${pnl.expenses.length} entries</span></span>
        <span>− ${money(pnl.spend)}</span>
      </div>
      <div class="stmt-row is-total">
        <span>Net profit <span class="cell-sub">${pnl.netMargin.toFixed(1)}% margin</span></span>
        <strong class="${pnl.net < 0 ? "neg" : "pos"}">${money(pnl.net)}</strong>
      </div>
      <div class="stmt-grid">
        <div><span class="cell-sub">Invoices</span><strong>${pnl.invoices}</strong></div>
        <div><span class="cell-sub">Average invoice</span><strong>${money(pnl.averageInvoice)}</strong></div>
        <div><span class="cell-sub">Collected</span><strong>${money(pnl.collected)}</strong></div>
        <div><span class="cell-sub">Still due</span><strong class="${pnl.due > 0 ? "neg" : ""}">${money(pnl.due)}</strong></div>
      </div>
    </div>`;
}
