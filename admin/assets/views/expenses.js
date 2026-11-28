/**
 * Expenses: shop running costs with a date range and category filter.
 */

import { getLoaded, sortNewest } from "../data.js";
import {
  dateInputValue,
  daysAgo,
  formatDate,
  money,
  parseDateInput,
  today,
  withinRange
} from "../format.js";
import {
  esc,
  exportCsv,
  moneyCell,
  paginate,
  pagerMarkup,
  renderTable
} from "../ui.js";

const PAGE_SIZE = 20;
const taka = (paise) => (Number(paise) || 0) / 100;

export const expensesView = {
  id: "expenses",
  label: "Expenses",
  title: "Expenses",
  icon: "expenses",
  subtitle: "Rent, salary, utilities and other shop costs",

  render(root) {
    const expenses = sortNewest(getLoaded("expenses"), "date");
    const categories = [...new Set(expenses.map((expense) => expense.category).filter(Boolean))].sort();

    root.innerHTML = `
      <div class="toolbar">
        <label class="field-inline"><span>From</span>
          <input id="e-from" type="date" value="${dateInputValue(daysAgo(29))}" aria-label="From date" />
        </label>
        <label class="field-inline"><span>To</span>
          <input id="e-to" type="date" value="${dateInputValue(today())}" aria-label="To date" />
        </label>
        <select id="e-category" aria-label="Category">
          <option value="">All categories</option>
          ${categories.map((category) => `<option value="${esc(category)}">${esc(category)}</option>`).join("")}
        </select>
        <button id="e-export" class="btn btn-soft" type="button">Export CSV</button>
      </div>
      <div id="e-summary" class="toolbar" style="gap:8px"></div>
      <div id="e-rows"></div>`;

    const rowsHost = root.querySelector("#e-rows");
    const summaryHost = root.querySelector("#e-summary");
    const fromInput = root.querySelector("#e-from");
    const toInput = root.querySelector("#e-to");
    const categoryInput = root.querySelector("#e-category");
    let page = 1;

    const filtered = () => {
      const from = parseDateInput(fromInput.value);
      const to = parseDateInput(toInput.value);
      return expenses.filter(
        (expense) =>
          withinRange(expense.date, from, to) &&
          (!categoryInput.value || expense.category === categoryInput.value)
      );
    };

    function paint() {
      const rows = filtered();
      const total = rows.reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0);
      const biggest = rows.reduce(
        (max, expense) => Math.max(max, Number(expense.amount) || 0),
        0
      );

      summaryHost.innerHTML = `
        <span class="pill">${rows.length} entries</span>
        <span class="pill">Total ${esc(money(total))}</span>
        <span class="pill">Largest ${esc(money(biggest))}</span>`;

      const pageData = paginate(rows, page, PAGE_SIZE);
      page = pageData.page;

      rowsHost.innerHTML =
        renderTable({
          columns: [
            { label: "Date", html: true, cell: (expense) => esc(formatDate(expense.date)) },
            { label: "Category", html: true, cell: (expense) => `<span class="cell-title">${esc(expense.category || "—")}</span>` },
            { label: "Amount", align: "right", html: true, cell: (expense) => moneyCell(expense.amount) },
            { label: "Note", html: true, cell: (expense) => esc(expense.note || "—") },
            { label: "Entered by", html: true, cell: (expense) => esc(expense.createdBy || "—") }
          ],
          rows: pageData.items,
          rowId: () => null,
          empty: "No expenses in this range."
        }) + pagerMarkup({ ...pageData, pageSize: PAGE_SIZE });
    }

    const resetAndPaint = () => {
      page = 1;
      paint();
    };

    fromInput.addEventListener("change", resetAndPaint);
    toInput.addEventListener("change", resetAndPaint);
    categoryInput.addEventListener("change", resetAndPaint);

    rowsHost.addEventListener("click", (event) => {
      const pagerButton = event.target.closest("[data-page]");
      if (!pagerButton) return;
      page += pagerButton.dataset.page === "next" ? 1 : -1;
      paint();
    });

    root.querySelector("#e-export").addEventListener("click", () => {
      exportCsv(
        "expenses.csv",
        ["Date", "Category", "Amount (BDT)", "Note", "Entered by"],
        filtered().map((expense) => [
          formatDate(expense.date),
          expense.category || "",
          taka(expense.amount).toFixed(2),
          expense.note || "",
          expense.createdBy || ""
        ])
      );
    });

    paint();
  }
};
