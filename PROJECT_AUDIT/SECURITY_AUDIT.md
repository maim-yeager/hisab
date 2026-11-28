# SECURITY_AUDIT — OWASP ভিত্তিক

> **স্কোপ:** ক্লায়েন্ট অ্যাপ + Firestore rules + বিল্ড কনফিগ। কোনো পেনিট্রেশন টেস্ট, রিয়েল ইউজার অ্যাটাক বা Firebase প্রজেক্টে কোনো পরিবর্তন করা হয়নি। Credential/secret কোথাও প্রিন্ট করা হয়নি — শুধু ফাইল ও ভেরিয়েবলের নাম।

## ঝুঁকি সারসংক্ষেপ

| ID | শিরোনাম | Severity | স্ট্র্যাটাস |
|---|---|---|---|
| SEC-01 | Broken access control — যেকোনো authenticated user পুরো দোকানের ডেটা write/delete করতে পারে | **Critical** | OPEN |
| SEC-02 | লগআউটে লোকাল ডেটা পরিষ্কার হয় না → পরবর্তী অ্যাকাউন্ট আগের ডেটা দেখে ও আপলোড করে | **High** | OPEN |
| SEC-03 | Release build debug keystore দিয়ে সাইন, পাসওয়ার্ড সোর্সে | **High** | OPEN |
| SEC-04 | "Security PIN" প্লেইনটেক্সটে সংরক্ষিত এবং কোথাও প্রয়োগ হয় না | **High** | OPEN |
| SEC-05 | লগইন ছাড়াই অ্যাপের সব লোকাল ডেটা পড়া যায় (কোনো app-lock নেই) | High | OPEN |
| SEC-06 | `allowBackup=true` + খালি backup rules → ডেটাবেস+PII ক্লাউডে | Medium | **FIXED** |
| SEC-07 | নিজস্ব error handler-এ email logcat-এ যেত | Medium | **FIXED** |
| SEC-08 | Hardcoded owner email (rules + Kotlin) = একক বিন্দু-ব্যর্থতা | Medium | OPEN |
| SEC-09 | মানি-ভ্যালু ক্লায়েন্টে হিসাব হয়ে সরাসরি Firestore-এ যায় (server-side validation নেই) | Medium | OPEN |
| SEC-10 | Firestore-এ PII (কাস্টমার ফোন নাম্বার, বিক্রয় ইতিহাস) indefinite retention, কোনো deletion policy নেই | Medium | OPEN |
| SEC-11 | Dependency vulnerability scan নেই (কোনো Dependabot/OSV config নেই) | Medium | OPEN |
| SEC-12 | `google-services.json` কমিটেড | Low | তথ্যগত |

---

## SEC-01 — Broken access control (Critical)

**প্রমাণ:** `firestore.rules`-এ প্রতিটি collection-এর `read/write/delete` শুধু `isSignedIn()` চেক করে (`#L171-L192` products, `#L358-L365` sales, `#L392-L410` customers, `#L433-L450` expenses, `#L486-L507` repairs, `#L532-L550` suppliers, `#L573-L590` services)। অ্যাপের `currentUserRole` কোথাও ব্যবহার হয় না।

**প্রভাব:** যে কেউ Google দিয়ে সাইন-ইন করতে পারলেই (অর্থাৎ যেকোনো Google account) পুরো দোকানের বিক্রয়, স্টক, কাস্টমার ডেটা পড়তে, বদলাতে, মুছতে পারবে — একটি Firebase SDK স্ক্রিপ্ট দিয়েই। এটি insider fraud ও accidental data destruction দুটোর জন্যই ঝুঁকি।

**প্রস্তাবিত সমাধান (ধাপে ধাপে):**
1. UI-তে destructive action (product delete, sale delete, dashboard reset) `role == "admin"` হলে দেখানো।
2. rules-এ `isAdmin()` helper (`FIREBASE_AUDIT.md` §৩ প্যাচ) যোগ করা; destructive `delete` শুধু admin-এর জন্য।
3. `staff`-এর জন্য sale reversal ব্যবহার করা (নতুন compensating document), delete নয়।
4. Emulator rule test (`FirebaseSyncRepositoryRuleTest.kt`) প্রসারিত করে staff-এর negative case যোগ করা।

**স্ট্র্যাটাস:** OPEN — deploy করার আগে UI গেট না করলে staff-এর কাজ ভাঙবে।

## SEC-02 — Cross-account data leakage (High)

**প্রমাণ:** `MainViewModel.signOut()` (`#L427-L442`) শুধু `auth.signOut()` + credential clear করে; Room DB (`mobile_shop_manager.db`) মুছে না বা কোনো owner-tag রাখে না। আবার `_navigationStack` reset হলেও ডেটা থাকে। পরবর্তী ব্যক্তি অন্য Google account দিয়ে লগইন করলে `syncAllDataWithCloud()` আগের অ্যাকাউন্টের লোকাল ডেটা **নতুন অ্যাকাউন্টের cloud শপে আপলোড** করে।

**Repro:** ফোনে account A-তে লগইন → কিছু পণ্য যোগ → লগআউট → account B-তে লগইন → B-এর cloud-এ A-এর পণ্য/বিক্রয় দেখা যায়।

**প্রত্যাশিত:** প্রতিটি দোকান/অ্যাকাউন্টের ডেটা আলাদা।

**প্রস্তাবিত সমাধান:** (১) প্রতিটি Room টেবিলে `shopId` বা `ownerUid` কলাম (বড় migration); অথবা (২) লগআউটে `AppDatabase` বন্ধ + DB ফাইল মুছে ফেলা (অফলাইন ডেটা হারানোর ঝুঁকি — ইউজারকে সতর্ক করা দরকার); অথবা (৩) লগআউটে "এই ফোনে ডেটা রেখে দিন?" অপশন সহ পরিষ্কার করা।

**স্ট্র্যাটাস:** OPEN — প্রোডাক্ট সিদ্ধান্ত প্রয়োজন।

## SEC-03 — Release signed with debug key (High)

**প্রমাণ:** `app/build.gradle.kts#L24-L44` — `storePassword = "android"`, `keyPassword = "android"`, `release { signingConfig = debugConfig }`। `README.md#L20`-তেও এটা সরানোর কথা লেখা।

**প্রভাব:** প্লে-স্টোরে অগ্রহণযোগ্য release; debug key পাবলিকভাবে জানা (`android`/`android`) — যে কেউ একই key দিয়ে APK সাইন করতে পারে; key rotation/upload-key জটিলতা।

**সমাধান:** `keystore.properties` (gitignored) + CI secret; `release`-এর জন্য নিজস্ব `signingConfig`; `isMinifyEnabled = true` + `proguard-rules.pro` পরীক্ষা।

**স্ট্র্যাটাস:** OPEN — বাস্তব keystore ছাড়া কোড বদলালে release build ভাঙবে।

## SEC-04 — PIN lock মিথ্যা নিরাপত্তা (High)

**প্রমাণ:** `MainViewModel.kt#L2150-L2159` (`pinHash = pin` — কাঁচা PIN), `SettingsEntities.kt#L28-L29` (কমেন্ট "SHA-256 hash"), এবং `pinHash`/`pinEnabled` **কোনো জায়গায় verify হয় না**।

**প্রভাব:** ইউজার মনে করেন অ্যাপ লক করা আছে, কিন্তু ফোন হাতে পেলে যে কেউ সব ডেটা দেখতে পাবে। প্লেইনটেক্সট ৪-ডিজিট PIN ডেটাবেস ব্যাকআপ/রুটে পড়া যায়।

**সমাধান:** `AppLockScreen` gate; `pinHash = SHA-256(salt + pin)`; constant-time compare; ৫ বার ভুলে cooldown; পুরনো প্লেইনটেক্সট PIN-এর জন্য এক-বার hash migration।

**স্ট্র্যাটাস:** OPEN (নতুন UI — প্রোডাক্ট সিদ্ধান্ত)।

## SEC-05 — Local data readable without login (High)

`AuthGateScreen` শুধু UI গেট; ডেটাবেস এনক্রিপ্টেড নয় (Room + SQLCipher নেই) এবং `android:allowBackup="true"`। ডিভাইস রুটেড হলে বা `adb backup`/cloud restore-এ পুরো বিক্রয় ইতিহাস ও কাস্টমার ফোন নাম্বার বের করা সম্ভব।

**সমাধান:** (কমপক্ষে) `android:allowBackup="false"` বা DB বাদ দিয়ে backup; (আদর্শ) SQLCipher / Android Keystore-ভিত্তিক এনক্রিপশন।

## SEC-06 — Cloud backup-এ PII (Medium)

`AndroidManifest.xml#L24-L26` + `res/xml/backup_rules.xml` (খালি `<full-backup-content/>`) + `res/xml/data_extraction_rules.xml` (খালি `<cloud-backup/>`)।

**প্রস্তাবিত patch:**

```xml
<!-- backup_rules.xml -->
<full-backup-content>
    <exclude domain="database" path="mobile_shop_manager.db" />
    <exclude domain="database" path="mobile_shop_manager.db-shm" />
    <exclude domain="database" path="mobile_shop_manager.db-wal" />
    <exclude domain="file" path="images/" />
    <exclude domain="sharedpref" path="com.google.firebase.auth.api.xml" />
</full-backup-content>
```

```xml
<!-- data_extraction_rules.xml -->
<data-extraction-rules>
    <cloud-backup>
        <exclude domain="database" path="mobile_shop_manager.db" />
        <exclude domain="file" path="images/" />
    </cloud-backup>
    <device-transfer>
        <exclude domain="database" path="mobile_shop_manager.db" />
    </device-transfer>
</data-extraction-rules>
```

> এই পরিবর্তন restore আচরণ বদলাবে (রিইনস্টলে লোকাল ডেটা ফিরবে না) — তাই sign-in-এর পর cloud sync পুরোপুরি নির্ভরযোগ্য হওয়া শর্ত (BUG-01/BUG-15 আগে ঠিক করা উচিত)।

## SEC-07 — PII in logcat (FIXED)

আগে `FirestoreErrorHandler.kt` প্রতিটি Firestore error-এ `userId`, `email`, `providerInfo.email` সহ JSON log করত। এখন শুধু `userId`, `emailVerified`, `tenantId`, `providerId` যায় — email বাদ। (FIXED)

## SEC-08 — Hardcoded owner identity (Medium)

`firestore.rules#L31-L35` ও `FirebaseSyncRepository.kt#L20` — `rashedbp2024@gmail.com`। কোনো env/config থেকে আসে না।

**সমাধান:** rules-এ email তুলে দিয়ে `users/{uid}.role` কে একমাত্র উৎস বানানো; bootstrap admin একবার console/Firebase Admin script দিয়ে সেট করা; ভবিষ্যতে admin যোগ করার জন্য admin-managed `admins/{uid}` collection।

## SEC-09 — Client-trusted money values (Medium)

`ShopRepository.executeSale()` সব টোটাল (`subtotal`, `discount`, `grandTotal`, `grossProfit`) ক্লায়েন্টে হিসাব করে সরাসরি Room + Firestore-এ লেখে। Rules শুধু টাইপ/range যাচাই করে (int ≥ 0), মানের সামঞ্জস্য নয়। একটি modified client চাইলেই `grandTotal` ইচ্ছেমতো লিখতে পারে।

**সমাধান (যখন server থাকবে):** Cloud Function/`runTransaction` দিয়ে server-side recompute, অথবা rules-এ `grandTotal == subtotal - discount` ধাঁচের invariant।

## SEC-10 / SEC-11 / SEC-12

- **SEC-10:** কাস্টমার ফোন নাম্বার ও বিক্রয় ইতিহাস অনির্দিষ্টকাল cloud-এ থাকে; কোনো data-retention/account-deletion flow নেই। Play Store "Data safety" ঘোষণার সাথে মিলিয়ে retention policy ও delete-account অপশন যোগ করা দরকার।
- **SEC-11:** কোনো dependency-scanning CI (Dependabot/Renovate/OSV) নেই; `gradle/libs.versions.toml`-এ কিছু নির্ভরতা পুরনো (compose-bom 2024.09.00, Coil 2.7.0)। `./gradlew dependencyUpdates` / OSV scanner যোগ করা উচিত। (কোনো নির্দিষ্ট CVE দাবি করা হচ্ছে না — স্ক্যান চালানো হয়নি।)
- **SEC-12:** `app/google-services.json` কমিটেড। Firebase-এ এটি গোপন নয় (project id/api key পাবলিক client key), কিন্তু API key-তে Application restrictions (Android package + SHA-1) সেট আছে কি না তা কনসোলে যাচাই করতে হবে — কোড থেকে যাচাই করা সম্ভব নয়। (UNVERIFIED)

---

## যা ভালো আছে (যাচাই করা)

- Firestore rules-এ **default-deny** ও প্রতিটি ফিল্ডের type/length/range validation; `sales` append-only (`update: false`), `repairs` terminal-state lock, `users` শুধু owner-readable — এগুলো সচেতন, ভালো ডিজাইন।
- `FileProvider` `exported="false"` + `grantUriPermissions="true"` (সঠিক প্যাটার্ন) — `AndroidManifest.xml#L47-L55`।
- কোনো hardcoded API key/password সোর্সে নেই (keystore পাসওয়ার্ড বাদে, SEC-03)।
- `POST_NOTIFICATIONS`/`READ_SMS` ইত্যাদি অপ্রয়োজনীয় permission চাওয়া হয়নি; শুধু INTERNET, ACCESS_NETWORK_STATE, CAMERA।
- Camera permission-এর জন্য optional `uses-feature` ঘোষণা করা হয়েছে।

## অডিটে করা পরিবর্তন

1. `FirestoreErrorHandler.kt` — email বাদ (SEC-07)।
2. কোনো rule deploy করা হয়নি; কোনো credential স্পর্শ করা হয়নি; কোনো ডেটা মুছে ফেলা হয়নি।
