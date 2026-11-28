/**
 * Admin panel bootstrap: sign-in gate, role check, hash router, shell chrome.
 */

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { auth } from "./firebase.js";
import { BOOTSTRAP_OWNER_EMAIL } from "./config.js";
import {
  clearCache,
  lastSyncAt,
  loadAll,
  loadShopProfile,
  loadUserProfile
} from "./data.js";
import { formatDateTime } from "./format.js";
import {
  errorState,
  esc,
  icon,
  loadingState,
  toast,
  wireDrawer
} from "./ui.js";
import { overviewView } from "./views/overview.js";
import { analyticsView } from "./views/analytics.js";
import { salesView } from "./views/sales.js";
import { duesView } from "./views/dues.js";
import { reportsView } from "./views/reports.js";
import { inventoryView } from "./views/inventory.js";
import { productsView } from "./views/products.js";
import { customersView } from "./views/customers.js";
import { suppliersView } from "./views/suppliers.js";
import { expensesView } from "./views/expenses.js";
import { repairsView } from "./views/repairs.js";
import { accountView } from "./views/account.js";
import { wirePalette } from "./palette.js";

const VIEWS = [
  overviewView,
  analyticsView,
  salesView,
  duesView,
  reportsView,
  inventoryView,
  productsView,
  customersView,
  suppliersView,
  expensesView,
  repairsView,
  accountView
];

const el = (id) => document.getElementById(id);
const bootNode = el("boot");
const gateNode = el("gate");
const shellNode = el("shell");
const viewHost = el("view");

const ctx = { user: null, profile: null, shop: null };
let deniedNotice = "";

/* ---------- boot ---------- */

wireDrawer();
wireGate();
wirePalette({ navigate });
wireTheme();
el("logout").addEventListener("click", () => signOut(auth));
el("refresh").addEventListener("click", () => refreshAll(true));
window.addEventListener("hashchange", () => navigate());

onAuthStateChanged(auth, (user) => {
  handleAuth(user).catch((error) => {
    console.error(error);
    showGate(errorText(error));
  });
});

async function handleAuth(user) {
  if (!user) {
    ctx.user = null;
    ctx.profile = null;
    clearCache();
    showGate(deniedNotice);
    return;
  }

  const profile = await loadUserProfile(user.uid);
  const role = resolveRole(user, profile);

  if (role !== "admin") {
    deniedNotice =
      `${user.email} is signed in with the "${role}" role. ` +
      "This panel is admin-only.";
    await signOut(auth);
    return;
  }

  deniedNotice = "";
  ctx.user = user;
  ctx.profile = profile;
  await enterApp();
}

/** Mirrors FirebaseSyncRepository.syncUserProfile(). */
function resolveRole(user, profile) {
  if (profile?.role) return profile.role;
  const isBootstrappedOwner =
    user.emailVerified &&
    String(user.email || "").toLowerCase() === BOOTSTRAP_OWNER_EMAIL.toLowerCase();
  return isBootstrappedOwner ? "admin" : "staff";
}

async function enterApp() {
  bootNode.hidden = true;
  gateNode.hidden = true;
  shellNode.hidden = false;

  el("who-email").textContent = ctx.user.email || "signed in";
  el("who-role").textContent = ctx.profile?.role || "admin";

  buildNav();

  viewHost.innerHTML = loadingState("Loading shop data…");
  try {
    await loadAll();
    ctx.shop = await loadShopProfile().catch(() => null);
    el("shop-name").textContent = ctx.shop?.shopName || "Mobile Shop";
    paintSyncNote();
    navigate();
  } catch (error) {
    viewHost.innerHTML = errorState(errorText(error));
  }
}

async function refreshAll(force = false) {
  const button = el("refresh");
  button.disabled = true;
  try {
    await loadAll({ force });
    ctx.shop = await loadShopProfile();
    el("shop-name").textContent = ctx.shop?.shopName || "Mobile Shop";
    paintSyncNote();
    navigate();
    if (force) toast("Shop data refreshed.");
  } catch (error) {
    toast(errorText(error), { error: true, duration: 6000 });
  } finally {
    button.disabled = false;
  }
}

function paintSyncNote() {
  el("sync-note").textContent = lastSyncAt()
    ? "Updated " + formatDateTime(lastSyncAt())
    : "";
}

/* ---------- gate ---------- */

function showGate(message) {
  bootNode.hidden = true;
  shellNode.hidden = true;
  gateNode.hidden = false;
  const error = el("gate-error");
  error.textContent = message || "";
  error.hidden = !message;
  el("gate-password").value = "";
}

function wireGate() {
  el("gate-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = el("gate-email").value.trim();
    const password = el("gate-password").value;
    const button = el("gate-submit");
    const error = el("gate-error");

    if (!email || !password) {
      error.textContent = "Enter both email and password.";
      error.hidden = false;
      return;
    }

    button.disabled = true;
    button.textContent = "Signing in…";
    error.hidden = true;
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (failure) {
      error.textContent = authError(failure);
      error.hidden = false;
    } finally {
      button.disabled = false;
      button.textContent = "Sign in";
    }
  });
}

/* ---------- navigation ---------- */

function buildNav() {
  const nav = el("nav");
  nav.innerHTML = VIEWS.map(
    (view) => `
      <button class="nav-item" type="button" data-route="${esc(view.id)}">
        ${icon(view.icon)}<span>${esc(view.label)}</span>
      </button>`
  ).join("");
  nav.querySelectorAll("[data-route]").forEach((button) => {
    button.addEventListener("click", () => {
      window.location.hash = "#/" + button.dataset.route;
    });
  });
}

function currentViewId() {
  const id = (window.location.hash || "").replace(/^#\/?/, "");
  return VIEWS.some((view) => view.id === id) ? id : VIEWS[0].id;
}

function navigate() {
  const view = VIEWS.find((item) => item.id === currentViewId()) || VIEWS[0];

  document.querySelectorAll(".nav-item").forEach((button) => {
    if (button.dataset.route === view.id) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  el("view-title").textContent = view.title || view.label;
  el("view-sub").textContent =
    typeof view.subtitle === "function" ? view.subtitle(ctx) : view.subtitle || "";

  // Fresh host node per navigation keeps view-level event listeners from piling up.
  viewHost.innerHTML = "";
  const host = document.createElement("div");
  host.className = "view-body";
  host.style.display = "grid";
  host.style.gap = "18px";
  viewHost.appendChild(host);

  try {
    view.render(host, ctx);
  } catch (error) {
    console.error(error);
    host.innerHTML = errorState(errorText(error));
  }
}

/* ---------- theme ---------- */

const THEME_KEY = "admin-theme";

function prefersDark() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function isDark() {
  const forced = document.documentElement.dataset.theme;
  return forced ? forced === "dark" : prefersDark();
}

function paintThemeButton() {
  const button = el("theme");
  if (!button) return;
  const dark = isDark();
  button.innerHTML = icon(dark ? "sun" : "moon");
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  button.setAttribute("aria-label", label);
  button.title = label;
}

function wireTheme() {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "dark" || stored === "light") {
    document.documentElement.dataset.theme = stored;
  }
  paintThemeButton();
  if (!el("theme")) return;
  el("theme").addEventListener("click", () => {
    const next = isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem(THEME_KEY, next);
    paintThemeButton();
  });
  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", () => paintThemeButton());
}

/* ---------- error text ---------- */

const AUTH_ERRORS = {
  "auth/invalid-email": "That email address is not valid.",
  "auth/missing-password": "Please type your password.",
  "auth/invalid-credential": "Wrong email or password.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/user-not-found": "No account exists for this email.",
  "auth/user-disabled": "This account has been disabled.",
  "auth/too-many-requests": "Too many attempts. Try again in a few minutes.",
  "auth/network-request-failed": "Network problem — check your connection.",
  "auth/operation-not-allowed":
    "Email/Password sign-in is switched off in Firebase Authentication.",
  "permission-denied":
    "Firestore denied the request. Confirm firestore.rules is deployed for this database."
};

function authError(error) {
  return AUTH_ERRORS[error?.code] || error?.message || "Sign-in failed.";
}

function errorText(error) {
  const code = error?.code;
  if (code && AUTH_ERRORS[code]) return AUTH_ERRORS[code];
  if (code === "failed-precondition") {
    return "Firestore needs an index for this query. Open the browser console for the link.";
  }
  return error?.message || "Unexpected error.";
}
