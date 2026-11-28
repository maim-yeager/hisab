/**
 * Firestore read layer.
 *
 * Deliberately read-only: the Android app owns the local Room database and
 * pushes it to Firestore, so a browser writing documents directly would race
 * with that push. Every query is shop-scoped because firestore.rules require
 * `shopId == 'default_shop'` on every listed document.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db } from "./firebase.js";
import { COLLECTIONS, SHOP_ID } from "./config.js";
import { timeValue } from "./format.js";

const cache = new Map();
let lastLoadedAt = 0;

/** Loads every shop-scoped collection in parallel and remembers the result. */
export async function loadAll({ force = false } = {}) {
  if (!force && cache.size === COLLECTIONS.length) {
    return { entries: snapshot(), loadedAt: lastLoadedAt };
  }
  await Promise.all(COLLECTIONS.map((name) => loadCollection(name, { force })));
  lastLoadedAt = Date.now();
  return { entries: snapshot(), loadedAt: lastLoadedAt };
}

export async function loadCollection(name, { force = false } = {}) {
  if (!force && cache.has(name)) return cache.get(name);
  const snap = await getDocs(
    query(collection(db, name), where("shopId", "==", SHOP_ID))
  );
  const rows = snap.docs.map((item) => ({ id: item.id, ...item.data() }));
  cache.set(name, rows);
  return rows;
}

export async function loadShopProfile() {
  const snap = await getDoc(doc(db, "shop_profiles", SHOP_ID));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function loadUserProfile(uid) {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, "users", uid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch {
    // Rules allow reading only your own profile; a failure here just means we
    // fall back to the bootstrapped-owner check in app.js.
    return null;
  }
}

export function getLoaded(name) {
  return cache.get(name) || [];
}

export function snapshot() {
  return Object.fromEntries(COLLECTIONS.map((name) => [name, cache.get(name) || []]));
}

export function lastSyncAt() {
  return lastLoadedAt;
}

export function clearCache() {
  cache.clear();
  lastLoadedAt = 0;
}

/**
 * Test hook used by admin/_devtest.html: fills the in-memory cache with fixture
 * rows so every view can be rendered without a signed-in Firestore session.
 * Nothing here talks to the network.
 */
export function seedCache(rowsByName) {
  Object.entries(rowsByName || {}).forEach(([name, rows]) => {
    cache.set(name, Array.isArray(rows) ? rows : []);
  });
  lastLoadedAt = Date.now();
}

/** Newest first, using an epoch-millis / Timestamp field. */
export function sortNewest(rows, key) {
  return [...rows].sort((a, b) => timeValue(b[key]) - timeValue(a[key]));
}

/** Case-insensitive "contains" test across several fields. */
export function matchesSearch(row, fields, needle) {
  const term = needle.trim().toLowerCase();
  if (!term) return true;
  return fields.some((field) =>
    String(row[field] ?? "").toLowerCase().includes(term)
  );
}

/** Documents that should never be shown in day-to-day lists. */
export function isLiveProduct(product) {
  return !product.deleted && !product.archived;
}
