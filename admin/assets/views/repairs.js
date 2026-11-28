/**
 * Repairs: service job board with status filtering.
 */

import { getLoaded, matchesSearch, sortNewest } from "../data.js";
import { formatDate, money, plainNumber } from "../format.js";
import {
  detailList,
  esc,
  exportCsv,
  moneyCell,
  openDrawer,
  paginate,
  pagerMarkup,
  renderTable,
  repairBadge
} from "../ui.js";

const PAGE_SIZE = 20;
const STATUSES = ["RECEIVED", "CHECKING", "REPAIRING", "READY", "DELIVERED", "CANCELLED"];
const taka = (paise) => (Number(paise) || 0) / 100;

export const repairsView = {
  id: "repairs",
  label: "Repairs",
  title: "Repairs",
  icon: "repairs",
  subtitle: "Phone repair jobs and their collection state",

  render(root) {
    const repairs = sortNewest(getLoaded("repairs"), "receivedDate");

    root.innerHTML = `
      <div class="toolbar">
        <input id="r-search" class="grow" type="search"
               placeholder="Job id, customer, device or IMEI" aria-label="Search repairs" />
        <select id="r-status" aria-label="Repair status">
          <option value="">All statuses</option>
          ${STATUSES.map((status) => `<option value="${status}">${status}</option>`).join("")}
        </select>
        <button id="r-export" class="btn btn-soft" type="button">Export CSV</button>
      </div>
      <div id="r-summary" class="toolbar" style="gap:8px"></div>
      <div id="r-rows"></div>`;

    const rowsHost = root.querySelector("#r-rows");
    const summaryHost = root.querySelector("#r-summary");
    const searchInput = root.querySelector("#r-search");
    const statusInput = root.querySelector("#r-status");
    let page = 1;

    const filtered = () =>
      repairs.filter(
        (repair) =>
          (!statusInput.value || repair.status === statusInput.value) &&
          matchesSearch(
            repair,
            ["jobId", "customerName", "customerPhone", "deviceName", "imeiOrSerial"],
            searchInput.value
          )
      );

    function paint() {
      const rows = filtered();
      const open = rows.filter((repair) => !["DELIVERED", "CANCELLED"].includes(repair.status));
      const due = rows.reduce((sum, repair) => sum + (Number(repair.dueAmount) || 0), 0);

      summaryHost.innerHTML = `
        <span class="pill">${plainNumber(rows.length)} jobs</span>
        <span class="pill">Open ${plainNumber(open.length)}</span>
        <span class="pill">Due ${esc(money(due))}</span>`;

      const pageData = paginate(rows, page, PAGE_SIZE);
      page = pageData.page;

      rowsHost.innerHTML =
        renderTable({
          columns: [
            {
              label: "Job",
              html: true,
              cell: (repair) => `
                <div class="cell-title">${esc(repair.jobId)}</div>
                <div class="cell-sub">${esc(formatDate(repair.receivedDate))}</div>`
            },
            {
              label: "Customer",
              html: true,
              cell: (repair) => `
                <div>${esc(repair.customerName)}</div>
                <div class="cell-sub">${esc(repair.customerPhone || "")}</div>`
            },
            {
              label: "Device",
              html: true,
              cell: (repair) => `
                <div>${esc(repair.deviceName || "—")}</div>
                <div class="cell-sub">${esc(repair.imeiOrSerial || "")}</div>`
            },
            { label: "Status", html: true, cell: (repair) => repairBadge(repair.status) },
            {
              label: "Charge",
              align: "right",
              html: true,
              cell: (repair) => moneyCell(Number(repair.finalCost) || Number(repair.estimatedCost) || 0)
            },
            {
              label: "Due",
              align: "right",
              html: true,
              cell: (repair) =>
                Number(repair.dueAmount) > 0
                  ? `<span class="neg">${esc(money(repair.dueAmount))}</span>`
                  : `<span class="muted">—</span>`
            }
          ],
          rows: pageData.items,
          empty: "No repair jobs yet."
        }) + pagerMarkup({ ...pageData, pageSize: PAGE_SIZE });
    }

    const resetAndPaint = () => {
      page = 1;
      paint();
    };

    searchInput.addEventListener("input", resetAndPaint);
    statusInput.addEventListener("change", resetAndPaint);

    rowsHost.addEventListener("click", (event) => {
      const pagerButton = event.target.closest("[data-page]");
      if (pagerButton) {
        page += pagerButton.dataset.page === "next" ? 1 : -1;
        paint();
        return;
      }
      const row = event.target.closest("tr[data-id]");
      if (!row) return;
      const repair = repairs.find((item) => item.id === row.dataset.id);
      if (!repair) return;
      openDrawer({
        title: repair.jobId || "Repair job",
        body: `
          <div>
            <div class="section-label">Customer</div>
            ${detailList([
              ["Name", esc(repair.customerName || "")],
              ["Phone", esc(repair.customerPhone || "")],
              ["Device", esc(repair.deviceName || "")],
              ["IMEI / serial", esc(repair.imeiOrSerial || "")]
            ])}
          </div>
          <div>
            <div class="section-label">Job</div>
            ${detailList([
              ["Status", repairBadge(repair.status)],
              ["Problem", esc(repair.problemDescription || "")],
              ["Technician", esc(repair.technicianName || "")],
              ["Received", esc(formatDate(repair.receivedDate))],
              ["Delivered", esc(formatDate(repair.deliveryDate))]
            ])}
          </div>
          <div>
            <div class="section-label">Money</div>
            ${detailList([
              ["Estimate", esc(money(repair.estimatedCost))],
              ["Final", `<strong>${esc(money(repair.finalCost))}</strong>`],
              ["Advance", esc(money(repair.advancePaid))],
              ["Due", esc(money(repair.dueAmount))]
            ])}
          </div>
          ${repair.notes ? `<div><div class="section-label">Notes</div><p class="muted">${esc(repair.notes)}</p></div>` : ""}`
      });
    });

    root.querySelector("#r-export").addEventListener("click", () => {
      exportCsv(
        "repairs.csv",
        ["Job", "Received", "Customer", "Phone", "Device", "Status", "Final (BDT)", "Due (BDT)"],
        filtered().map((repair) => [
          repair.jobId,
          formatDate(repair.receivedDate),
          repair.customerName || "",
          repair.customerPhone || "",
          repair.deviceName || "",
          repair.status,
          taka(repair.finalCost).toFixed(2),
          taka(repair.dueAmount).toFixed(2)
        ])
      );
    });

    paint();
  }
};
