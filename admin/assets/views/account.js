/**
 * Account: who is signed in, which shop this data belongs to, and the limits
 * of what this panel is allowed to do.
 */

import { getLoaded } from "../data.js";
import { formatDateTime, plainNumber } from "../format.js";
import { detailList, esc } from "../ui.js";

const COLLECTION_LABELS = {
  products: "Products",
  sales: "Sales",
  customers: "Customers",
  suppliers: "Suppliers",
  expenses: "Expenses",
  repairs: "Repairs",
  services: "Services",
  categories: "Categories",
  sections: "Sections",
  battery_units: "Battery units"
};

export const accountView = {
  id: "account",
  label: "Account",
  title: "Account & shop",
  icon: "account",
  subtitle: "Signed-in admin, shop profile and data limits",

  render(root, ctx) {
    const user = ctx.user;
    const shop = ctx.shop;

    const counts = Object.entries(COLLECTION_LABELS)
      .map(([name, label]) => {
        const size = getLoaded(name).length;
        return `<span class="pill">${esc(label)}: ${plainNumber(size)}</span>`;
      })
      .join("");

    root.innerHTML = `
      <div class="grid-2">
        <section class="card">
          <div class="card-head"><h3>Signed-in account</h3></div>
          ${detailList([
            ["Email", esc(user?.email || "")],
            ["Role", esc(ctx.profile?.role || "admin")],
            ["Email verified", user?.emailVerified ? "Yes" : "No"],
            ["User id", `<code>${esc(user?.uid || "")}</code>`],
            ["Shop id", `<code>${esc(ctx.profile?.shopId || "default_shop")}</code>`]
          ])}
        </section>

        <section class="card">
          <div class="card-head"><h3>Shop profile</h3></div>
          ${
            shop
              ? detailList([
                  ["Shop name", esc(shop.shopName || "")],
                  ["Phone", esc(shop.phone || "")],
                  ["Email", esc(shop.email || "")],
                  ["Address", esc(shop.address || "")],
                  ["Invoice footer", esc(shop.invoiceFooterNotes || "")],
                  ["Updated by", esc(shop.updatedBy || "")],
                  ["Updated at", esc(formatDateTime(shop.updatedAt))]
                ])
              : `<p class="muted">No <code>shop_profiles/default_shop</code> document yet. Open the app once and save the shop profile.</p>`
          }
        </section>
      </div>

      <section class="card">
        <div class="card-head">
          <h3>What this panel can do</h3>
          <span class="muted">v1 — read only</span>
        </div>
        <ul class="muted" style="margin:0; padding-left:18px; display:grid; gap:6px">
          <li>Reads the same Firestore database the Android app uploads to; nothing is edited or deleted here.</li>
          <li>Every number is derived from the cloud copy, so it matches the app only after the app has synced.</li>
          <li>Access requires a <code>role: "admin"</code> document in <code>users/{uid}</code>, or the bootstrapped owner email.</li>
          <li>
            Firestore rules currently let any signed-in account write products, sales and stock.
            The panel does not expose those writes, but the rules themselves are unchanged.
          </li>
          <li>এই প্যানেল থেকে কোনো ডেটা লেখা, বদলানো বা মোছা যায় না।</li>
        </ul>
        <div class="toolbar" style="margin-top:14px; gap:8px">${counts}</div>
      </section>`;
  }
};
