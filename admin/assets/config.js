/**
 * Firebase connection settings for the browser admin panel.
 *
 * These values come from the same Firebase project as the Android app
 * (app/google-services.json). A Firebase Web apiKey is a public project
 * identifier, not a secret — access is controlled by firestore.rules.
 *
 * Optional: create a Web App in Firebase console -> Project settings, then
 * paste its appId below. Nothing in this panel needs it, but Analytics /
 * Remote Config would.
 */

export const firebaseConfig = {
  apiKey: "AIzaSyAUA6DBh1DktwPjyRSpkGndt3mbTbNtb5w",
  authDomain: "gen-lang-client-0017339349.firebaseapp.com",
  projectId: "gen-lang-client-0017339349",
  storageBucket: "gen-lang-client-0017339349.firebasestorage.app",
  // Copied from the Android client. Auth and Firestore never read appId; only
  // Analytics/Installations would. Swap in a Web App id once you create one.
  appId: "1:838510146757:android:8e05c2d3f4d41ee54b2cac"
};

/**
 * The Android app opens a *named* Firestore database, not "(default)".
 * Taken from app/src/main/res/values/firebase_applet_config.xml.
 */
export const DATABASE_ID =
  "ai-studio-android-mobilesh-8d3199fc-5ce2-442c-bbc2-c140f9c33ebd";

/** Every cloud document is tagged with this shop id (see firestore.rules). */
export const SHOP_ID = "default_shop";

/**
 * Mirrors FirebaseSyncRepository.syncUserProfile(): the bootstrapped owner
 * email is the only account promoted to "admin" automatically.
 */
export const BOOTSTRAP_OWNER_EMAIL = "rashedbp2024@gmail.com";

/** Collections this panel reads. All are shop-scoped and read-only here. */
export const COLLECTIONS = [
  "products",
  "sales",
  "customers",
  "suppliers",
  "expenses",
  "repairs",
  "services",
  "categories",
  "sections",
  "battery_units"
];
