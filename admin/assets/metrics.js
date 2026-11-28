/**
 * Derived numbers shared by Analytics, Dues, Inventory and Reports.
 *
 * Everything here is a pure function over the rows loaded by data.js — no DOM,
 * no Firestore, no formatting. Views decide how to present the result.
 */

import { isLiveProduct } from "./data.js";
import { endOfDay, startOfDay, timeValue, toDate } from "./format.js";

const MONTH_LABEL = new Intl.DateTimeFormat("en-GB", { month: "short" });
const WEEKDAY_LABEL = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
const DAY_MS = 86400000;

export const sumBy = (rows, pick) =>
  rows.reduce((total, row) => total + (Number(pick(row)) || 0), 0);

/** Rows whose `key` timestamp falls inside [from, to]; either bound may be null. */
export function inRange(rows, from, to, key = "saleDate") {
  const start = from ? startOfDay(from).getTime() : 0;
  const end = to ? endOfDay(to).getTime() : Number.MAX_SAFE_INTEGER;
  return rows.filter((row) => {
    const millis = timeValue(row[key]);
    return millis >= start && millis <= end;
  });
}

/** Invoices that still owe money. RETURNED rows never count as collectable. */
export function dueInvoices(sales) {
  return sales.filter(
    (sale) =>
      (Number(sale.dueAmount) || 0) > 0 &&
      sale.status !== "RETURNED" &&
      timeValue(sale.saleDate) > 0
  );
}

export function daysSince(value, now = Date.now()) {
  const millis = timeValue(value);
  if (!millis) return 0;
  return Math.max(0, Math.floor((now - millis) / DAY_MS));
}

/* ---------- time series ---------- */

export function monthlySeries(sales, months = 12, now = new Date()) {
  const buckets = [];
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const first = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    buckets.push({
      key: `${first.getFullYear()}-${first.getMonth()}`,
      label: MONTH_LABEL.format(first),
      caption: `${MONTH_LABEL.format(first)} ${String(first.getFullYear()).slice(2)}`,
      start: first.getTime(),
      end: new Date(first.getFullYear(), first.getMonth() + 1, 1).getTime(),
      revenue: 0,
      profit: 0,
      invoices: 0
    });
  }
  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  sales.forEach((sale) => {
    const date = toDate(sale.saleDate);
    if (!date) return;
    const bucket = byKey.get(`${date.getFullYear()}-${date.getMonth()}`);
    if (!bucket) return;
    bucket.revenue += Number(sale.grandTotal) || 0;
    bucket.profit += Number(sale.grossProfit) || 0;
    bucket.invoices += 1;
  });
  return buckets;
}

/** One row per calendar day, inclusive. Capped so a wild range cannot hang the tab. */
export function dailySeries(sales, expenses, from, to, limit = 400) {
  if (!from || !to) return [];
  const rows = [];
  const cursor = startOfDay(from);
  const last = endOfDay(to).getTime();
  while (cursor.getTime() <= last && rows.length < limit) {
    const dayStart = startOfDay(cursor).getTime();
    const dayEnd = endOfDay(cursor).getTime();
    const daySales = sales.filter((sale) => {
      const millis = timeValue(sale.saleDate);
      return millis >= dayStart && millis <= dayEnd;
    });
    const dayExpenses = expenses.filter((expense) => {
      const millis = timeValue(expense.date);
      return millis >= dayStart && millis <= dayEnd;
    });
    const revenue = sumBy(daySales, (sale) => sale.grandTotal);
    const profit = sumBy(daySales, (sale) => sale.grossProfit);
    const spend = sumBy(dayExpenses, (expense) => expense.amount);
    rows.push({
      date: new Date(cursor),
      weekday: WEEKDAY_LABEL.format(cursor),
      invoices: daySales.length,
      revenue,
      profit,
      expenses: spend,
      net: profit - spend
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return rows.reverse();
}

/* ---------- groupings ---------- */

/** Groups rows into { label, count, revenue, profit } using `keyFn` for the label. */
export function groupTotals(rows, keyFn, pick = (row) => row) {
  const map = new Map();
  rows.forEach((row) => {
    const label = String(keyFn(row) || "Unknown");
    const current = map.get(label) || { label, count: 0, revenue: 0, profit: 0 };
    current.count += 1;
    current.revenue += Number(pick(row).grandTotal ?? pick(row).amount) || 0;
    current.profit += Number(pick(row).grossProfit) || 0;
    map.set(label, current);
  });
  return [...map.values()].sort((a, b) => b.revenue - a.revenue);
}

/** Every line item across the given invoices, aggregated by name. */
export function topItems(sales, limit = 10) {
  const map = new Map();
  sales.forEach((sale) => {
    (Array.isArray(sale.items) ? sale.items : []).forEach((item) => {
      const label = item.itemName || "Item";
      const current =
        map.get(label) || { label, qty: 0, revenue: 0, profit: 0, type: item.itemType || "PRODUCT" };
      current.qty += Number(item.quantity) || 0;
      current.revenue += Number(item.totalPrice) || 0;
      current.profit += Number(item.profit) || 0;
      map.set(label, current);
    });
  });
  return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit);
}

/** Revenue share by line-item type: PRODUCT / BATTERY / SERVICE … */
export function itemTypeSplit(sales) {
  const map = new Map();
  sales.forEach((sale) => {
    (Array.isArray(sale.items) ? sale.items : []).forEach((item) => {
      const label = String(item.itemType || "PRODUCT").replace(/_/g, " ");
      const current = map.get(label) || { label, count: 0, revenue: 0, profit: 0 };
      current.count += 1;
      current.revenue += Number(item.totalPrice) || 0;
      current.profit += Number(item.profit) || 0;
      map.set(label, current);
    });
  });
  return [...map.values()].sort((a, b) => b.revenue - a.revenue);
}

/* ---------- receivables ---------- */

export const AGING_BUCKETS = [
  { label: "0–30 days", min: 0, max: 30, tone: "profit" },
  { label: "31–60 days", min: 31, max: 60, tone: "cyan" },
  { label: "61–90 days", min: 61, max: 90, tone: "warn" },
  { label: "90+ days", min: 91, max: Infinity, tone: "loss" }
];

export function bucketFor(days) {
  return (
    AGING_BUCKETS.find((bucket) => days >= bucket.min && days <= bucket.max) ||
    AGING_BUCKETS[AGING_BUCKETS.length - 1]
  );
}

/**
 * Customer-level balance. The app keeps `currentDue` on each customer, so that
 * is the source of truth; invoices only add the oldest-open-date insight.
 */
export function customerBalances(customers, sales, now = Date.now()) {
  const openByCustomer = new Map();
  dueInvoices(sales).forEach((sale) => {
    const name = (sale.customerName || "Walk-in").trim() || "Walk-in";
    const current = openByCustomer.get(name) || { due: 0, oldest: 0, invoices: 0, last: 0 };
    current.due += Number(sale.dueAmount) || 0;
    current.invoices += 1;
    const soldAt = timeValue(sale.saleDate);
    if (!current.oldest || soldAt < current.oldest) current.oldest = soldAt;
    if (soldAt > current.last) current.last = soldAt;
    openByCustomer.set(name, current);
  });

  const seen = new Set();
  const rows = customers
    .map((customer) => {
      const name = (customer.name || "").trim();
      seen.add(name);
      const open = openByCustomer.get(name) || { due: 0, oldest: 0, invoices: 0, last: 0 };
      const due = Math.max(Number(customer.currentDue) || 0, open.due);
      return {
        id: customer.id,
        name: name || "Unnamed customer",
        phone: customer.phone || "",
        due,
        invoiceDue: open.due,
        invoices: open.invoices,
        lastPurchase: Number(customer.lastPurchaseDate) || open.last,
        oldestOpen: open.oldest,
        ageDays: open.oldest ? daysSince(open.oldest, now) : 0
      };
    })
    .filter((row) => row.due > 0);

  // Invoices may name a customer who was never saved in the customers list.
  openByCustomer.forEach((open, name) => {
    if (seen.has(name)) return;
    rows.push({
      id: `inv-${name}`,
      name,
      phone: "",
      due: open.due,
      invoiceDue: open.due,
      invoices: open.invoices,
      lastPurchase: open.last,
      oldestOpen: open.oldest,
      ageDays: daysSince(open.oldest, now)
    });
  });

  return rows.sort((a, b) => b.due - a.due);
}

export function agingSummary(dueRows, now = Date.now()) {
  return AGING_BUCKETS.map((bucket) => {
    const rows = dueRows.filter((sale) => {
      const days = daysSince(sale.saleDate, now);
      return days >= bucket.min && days <= bucket.max;
    });
    return {
      ...bucket,
      count: rows.length,
      total: sumBy(rows, (sale) => sale.dueAmount)
    };
  });
}

/* ---------- inventory ---------- */

export function inventoryRows(products, sales) {
  const sold = new Map();
  sales.forEach((sale) => {
    (Array.isArray(sale.items) ? sale.items : []).forEach((item) => {
      const label = (item.itemName || "").toLowerCase();
      if (!label) return;
      sold.set(label, (sold.get(label) || 0) + (Number(item.quantity) || 0));
    });
  });

  return products.filter(isLiveProduct).map((product) => {
    const stock = Number(product.stockQuantity) || 0;
    const cost = Number(product.buyPrice) || 0;
    const retail = Number(product.defaultSellPrice) || 0;
    return {
      ...product,
      stock,
      cost,
      retail,
      costValue: cost * stock,
      retailValue: retail * stock,
      unitMargin: retail - cost,
      marginPct: retail > 0 ? ((retail - cost) / retail) * 100 : 0,
      soldCount: Number(product.soldQuantity) || sold.get((product.name || "").toLowerCase()) || 0,
      low: stock > 0 && stock <= Math.max(Number(product.minStockThreshold) || 0, 1),
      out: stock <= 0,
      dead: stock > 0 && (Number(product.soldQuantity) || 0) <= 0
    };
  });
}

/* ---------- profit & loss ---------- */

export function profitAndLoss({ sales, expenses, from, to }) {
  const rangeSales = inRange(sales, from, to).filter((sale) => sale.status !== "RETURNED");
  const rangeExpenses = inRange(expenses, from, to, "date");
  const revenue = sumBy(rangeSales, (sale) => sale.grandTotal);
  const cost = sumBy(rangeSales, (sale) => sale.totalCost);
  const gross = sumBy(rangeSales, (sale) => sale.grossProfit) || revenue - cost;
  const spend = sumBy(rangeExpenses, (expense) => expense.amount);
  const net = gross - spend;
  return {
    sales: rangeSales,
    expenses: rangeExpenses,
    revenue,
    cost,
    gross,
    spend,
    net,
    invoices: rangeSales.length,
    averageInvoice: rangeSales.length ? Math.round(revenue / rangeSales.length) : 0,
    grossMargin: revenue ? (gross / revenue) * 100 : 0,
    netMargin: revenue ? (net / revenue) * 100 : 0,
    collected: sumBy(rangeSales, (sale) => sale.paidAmount),
    due: sumBy(rangeSales, (sale) => sale.dueAmount),
    expenseByCategory: groupTotals(rangeExpenses, (expense) => expense.category || "OTHER").sort(
      (a, b) => b.revenue - a.revenue
    )
  };
}
