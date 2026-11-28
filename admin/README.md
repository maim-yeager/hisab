# Shop Admin Panel (browser)

A read-only web panel for the same Firebase project the Android app syncs to.
No build step, no `node_modules` — plain HTML + ES modules with the Firebase JS
SDK loaded from `gstatic`.

## What it shows

| Page | Contents |
| --- | --- |
| Overview | Today's sales, 30-day revenue/profit, customer due, stock value, 7-day chart, top sellers, recent invoices, low stock |
| Analytics | 3/6/12-month revenue and profit trend, top items, item-type split |
| Sales | Invoice list with date range, status filter and per-invoice item drill-down |
| Dues | Customer and invoice dues with aging buckets and days outstanding |
| Reports | Printable profit & loss for any date range with a day-by-day breakdown |
| Inventory | Stock on hand, stock value, low-stock and slow-moving items, CSV export |
| Products | Full catalogue with stock health, buy/sell/margin, search by name/brand/model/barcode, CSV export |
| Customers | Due balances, lifetime purchase value, contact drawer |
| Suppliers | Purchases, payments and payable balance |
| Expenses | Running costs by date range and category |
| Repairs | Job board with status filter and money breakdown |
| Account | Signed-in admin, shop profile, record counts, data limits |

## Rules of engagement

- **Read only.** The Android app owns the local Room database and pushes it to
  Firestore; a browser writing documents directly would race with that push.
- **Admin gate.** After sign-in the panel reads `users/{uid}`. Access requires
  `role == "admin"` or the bootstrapped owner email
  (`BOOTSTRAP_OWNER_EMAIL` in `assets/config.js`, mirroring
  `FirebaseSyncRepository.syncUserProfile`).
- **No secrets.** The only credential is the user's own Firebase password; the
  `apiKey` in `assets/config.js` is a public project identifier.

## Run it locally

Firebase Authentication only works on an authorized domain, so the files must be
served over HTTP — opening `index.html` from disk (`file://`) will not sign in.
`localhost` is authorized in Firebase by default.

This repository has no Node.js runtime, so the panel ships its own tiny server.
From the repository root:

```powershell
powershell -ExecutionPolicy Bypass -File .\admin\serve.ps1 -Port 5500
```

Then open <http://localhost:5500>. The script binds to `localhost` only and
serves nothing outside `admin/`. Any other static server works too (VS Code Live
Server, `python -m http.server 5500 --directory admin`, `npx serve admin`).

Before the first sign-in, check in Firebase Console:

1. **Authentication → Sign-in method → Email/Password** must be enabled.
2. The account you use needs a `users/{uid}` document with `role: "admin"`.
   The app creates that document as `staff` for every other account.
3. **Firestore** must use the named database from `assets/config.js`, not
   `(default)`.

## Deploy to Firebase Hosting

`firebase.json` in the repository root has no `hosting` block yet, so add one and
deploy from a machine that has the Firebase CLI (this workspace does not):

```json
"hosting": {
  "public": "admin",
  "ignore": ["firebase.json", "**/.*", "**/node_modules/**"],
  "rewrites": [{ "source": "**", "destination": "/index.html" }]
}
```

```powershell
firebase deploy --only hosting
```

Then add the resulting domain under **Authentication → Settings → Authorized
domains**.

## Files

```
admin/
  index.html            shell, sign-in gate, drawer markup
  serve.ps1             localhost static server (no dependencies)
  assets/styles.css     light/dark theme, tables, cards, chart
  assets/config.js      project ids, database id, collections
  assets/firebase.js    SDK bootstrap (modular v10)
  assets/app.js         auth gate, role check, hash router
  assets/data.js        shop-scoped read layer + in-memory cache
  assets/format.js      paise → ৳, epoch millis → dates
  assets/ui.js          table/kpi/badge/drawer/toast/CSV helpers
  assets/views/*.js     one module per page
```

## Known limits

- The sign-in page has been loaded in a real browser: all ES modules resolved,
  the Firebase SDK came from gstatic, and the console stayed clean. The
  **signed-in pages were not executed**, because that needs a real admin
  password. Treat the first login as a smoke test.
- `firestore.rules` still allows any signed-in account to write business data.
  Hardening that (admin-only writes) is a separate, approval-gated change.
- Live updates are not streamed; press **Refresh** to re-read the database.
