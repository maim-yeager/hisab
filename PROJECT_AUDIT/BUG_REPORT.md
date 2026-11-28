# BUG_REPORT — Mobile Shop

> সব finding **সোর্স কোড পড়ে** যাচাই করা (static analysis)। বিল্ড/এমুলেটর না থাকায় রানটাইম reproduction করা যায়নি — যেখানে প্রাসঙ্গিক, সেখানে `VERIFICATION: static only` লেখা আছে।
> লাইন নম্বর অডিটের পরের কোড অনুযায়ী।

## P0 — CRITICAL (ডেটা হারানো / নিরাপত্তা)

### BUG-01 — Cloud snapshot লোকাল stock/balance কে অন্ধভাবে overwrite করে (conflict resolution নেই)

- **অবস্থান:** `app/src/main/java/com/example/viewmodel/MainViewModel.kt#L545-L633` (`syncCloudProductsToLocal`), একই প্যাটার্ন customers `#L824-L864`, batteries `#L635-L695`
- **সমস্যা:** cloud থেকে আসা প্রতিটি ডকুমেন্ট `local.copy(...)` দিয়ে web/cloud মান **জোর করে** বসানো হয়। `FirestoreProduct.updatedAt` মাঠটি আছে, কিন্তু **কখনো তুলনা করা হয় না**।
- **কারণ (root cause):** local row-এর `updatedAt` আরও নির্ভরযোগ্য নয় — `ProductDao`-এর সব আপডেট (`@Update`, `archiveProduct`, `adjustStock`, `recordSale`, `recordPurchase`) `updatedAt` bump করে না (`app/src/main/java/com/example/data/local/dao/ProductDao.kt#L63-L94`)। ফলে timestamp-ভিত্তিক last-write-winsও করা যাচ্ছে না।
- **প্রভাব:** দুই ফোনে একসাথে বিক্রি করলে বা offline বিক্রির পর sync হলে, দ্বিতীয় ডিভাইসের snapshot প্রথম ডিভাইসের সদ্য কমানো stock ফিরিয়ে দিতে পারে → **স্টক ও বিক্রয় ভুল, due ভুল**।
- **Repro (প্রত্যাশিত):** ফোন A-তে ১টি পণ্য বিক্রি (stock 5→4) → ফোন B (পুরনো snapshot stock=5) sync → A-তে stock আবার 5 হয়ে যাওয়ার সম্ভাবনা।
- **প্রত্যাশিত:** cloud value তখনই apply হবে যখন সেটি local-এর চেয়ে নতুন।
- **Actual:** সব সময় cloud value apply হয়।
- **Fix (প্রস্তাবিত, বড় কাজ):** (১) সব DAO write-এ `updatedAt = :now` সেট করা বা `@Update`-এর বদলে wrapper; (২) `syncCloud*ToLocal`-এ `if (cloudUpdatedAtMillis > local.updatedAt) apply`; (৩) বিক্রয়ের মতো critical mutation-এর জন্য Firestore transaction/`runTransaction` ব্যবহার।
- **স্ট্র্যাটাস:** OPEN (আর্কিটেকচারাল, সাবধানতার সাথে ধাপে ধাপে করতে হবে)

### BUG-02 — `fallbackToDestructiveMigration()` + schema export বন্ধ → ভবিষ্যতে schema বাড়ালেই পুরো লোকাল ডেটা মুছে যাবে

- **অবস্থান:** `app/src/main/java/com/example/data/local/AppDatabase.kt#L88` (`.fallbackToDestructiveMigration()`), `#L42-L43` (`version = 3`, `exportSchema = false`), `#L64-L70` (শুধু `MIGRATION_2_3` আছে)
- **সমস্যা:** `version` 4 করলে এবং migration লিখতে ভুলে গেলে Room কোনো error না দিয়ে **সব টেবিল drop করে** নতুন DB বানায় — সব পণ্য, বিক্রয়, কাস্টমার ইতিহাস চলে যাবে। এছাড়া `MIGRATION_1_2` নেই; version 1-এর কোনো ডিভাইস আপগ্রেড করলে ডেটা মুছে যাবে।
- **প্রভাব:** নীরব, অপরিবর্তনীয় ডেটা লস।
- **Fix (প্রস্তাবিত):** `exportSchema = true` + `room.schemaLocation` সেট করা; প্রতিটি version bump-এ migration লেখা বাধ্যতামূলক করা; `fallbackToDestructiveMigration()` সরানো (অথবা শুধু debug build-এ রাখা)।
- **যাচাই:** static only
- **স্ট্র্যাটাস:** OPEN (সরাসরি সরালে বর্তমানে v1/v2-তে থাকা ডিভাইস ক্র্যাশ করতে পারে — তাই সিদ্ধান্ত প্রয়োজন)

### BUG-03 — Release build debug keystore দিয়ে সাইন হচ্ছে, পাসওয়ার্ড কমিটেড

- **অবস্থান:** `app/build.gradle.kts#L24-L44`
- **সমস্যা:** `signingConfigs { create("debugConfig") { storePassword = "android"; keyPassword = "android" } }` এবং `release { signingConfig = signingConfigs.getByName("debugConfig") }`। `storeFile = ${rootDir}/debug.keystore` ফাইলটি রিপোতে নেই, তাই release build করা গেলেও তা Play-এ অগ্রহণযোগ্য; README-ও (L20) এটা সরাতে বলে।
- **প্রভাব:** release APK-তে debug key; key compromise/rotation সমস্যা; সিক্রেট রিপোতে প্লেইনটেক্সট।
- **Fix (প্রস্তাবিত):** keystore/password `keystore.properties` + CI secret থেকে পড়া; `release`-এ নিজস্ব signing config; `debugConfig` শুধু debug-এ।
- **স্ট্র্যাটাস:** OPEN (বাস্তব keystore ছাড়া কোড বদলালে release build ভাঙবে — তাই ব্যবহারকারীর সিদ্ধান্ত দরকার)

## P1 — HIGH

### BUG-04 — Invoice নম্বর collision probability বেশি (FIXED)

- **অবস্থান (আগে):** `app/src/main/java/com/example/data/repository/ShopRepository.kt#L359-L362` — `"INV-$datePart-${(1000..9999).random()}"`
- **সমস্যা:** দিনে মাত্র 9,000টি সম্ভাব্য নম্বর; `sales.invoiceNumber` **UNIQUE index** (`app/src/main/java/com/example/data/local/entity/SaleEntity.kt#L11`)। দিনে ~১০০ বিক্রিতেই birthday-collision সম্ভাবনা প্রায় ৪০%+ → `SQLiteConstraintException` → checkout ব্যর্থ, user শুধু generic "Failed to complete transaction" দেখে।
- **Repro:** একই দিনে অনেক বিক্রয় (বা random() mock করে একই নম্বর) → দ্বিতীয় insert এ exception।
- **Root cause:** uniqueness যাচাই ছাড়া random id।
- **Fix (করা হয়েছে):** `generateUniqueInvoiceNumber(datePart)` — 6-ডিজিট (900k space) চেষ্টা + `saleDao.getSaleByInvoiceNumber()` দিয়ে যাচাই, ২৫ বার ব্যর্থ হলে timestamp-ক্রম fallback।
- **স্ট্র্যাটাস:** FIXED

### BUG-05 — Cloud-এ একই date/amount/category-র দুইটি খরচ এক ডকুমেন্টে merge হয়ে যেত (FIXED)

- **অবস্থান (আগে):** `app/src/main/java/com/example/data/firebase/FirebaseSyncRepository.kt#L841-L843` — `sanitizeDocId("exp_", "${date}_${amount}_${category}")`
- **সমস্যা:** একই দিনে একই টাকার দুইটি খরচ (খুব স্বাভাবিক) → একই doc id → দ্বিতীয়টি প্রথমটিকে overwrite করে; খরচ হারায়। `localId` payload-এ পাঠানো হলেও doc id-তে ছিল না।
- **Fix (করা হয়েছে):** `resolveExpenseDocId()` (companion) — `id + date + amount + category`; `MainViewModel`-এর bulk-sync check (`#L1108`) একই helper ব্যবহার করে, তাই drift হবে না।
- **স্ট্র্যাটাস:** FIXED

### BUG-06 — `lastPurchaseDate` প্রতিবার "এখন" দিয়ে overwrite হতো

- **অবস্থান (আগে):** `FirebaseSyncRepository.kt#L829` — `lastPurchaseDate = System.currentTimeMillis()`
- **সমস্যা:** কাস্টমার ব্যালেন্স/পেমেন্ট sync হলেই cloud-এ `lastPurchaseDate` = এখন। অথচ `CustomerEntity`-তে এই কলামই নেই (`app/src/main/java/com/example/data/local/entity/CustomerEntity.kt#L14-L26`), এবং cloud→local sync-এ এটি পড়াও হয় না — অর্থাৎ ফিল্ডটি অর্থহীন ও ভুল।
- **Fix (করা হয়েছে):** `syncCustomerToCloud(customer, lastPurchaseDateOverride)`; override না থাকলে আগের cloud মান সংরক্ষণ (`getLong("lastPurchaseDate")`), বিক্রয় শেষে `sale.saleDate` পাঠানো হয় (`MainViewModel.kt` sale sync ব্লক)।
- **ট্রেড-অফ:** প্রতি কাস্টমার sync-এ একটি অতিরিক্ত `get()`; বিক্রয়-পথে override থাকায় সেখানে read লাগে না।
- **স্ট্র্যাটাস:** FIXED

### BUG-07 — "Security PIN" কোনো কিছু লক করে না, PIN প্লেইনটেক্সটে সংরক্ষিত

- **অবস্থান:** `app/src/main/java/com/example/viewmodel/MainViewModel.kt#L2150-L2159`, `app/src/main/java/com/example/data/local/entity/SettingsEntities.kt#L28-L29`, `app/src/main/java/com/example/ui/screens/SettingsScreen.kt#L73-L655`
- **সমস্যা:** `setPinLock()` `pinHash = pin` — অর্থাৎ নাম `pinHash` হলেও **কাঁচা ৪-ডিজিট PIN**; entity-র কমেন্টে "SHA-256 hash" লেখা। আরও গুরুত্বপূর্ণ: `pinHash`/`pinEnabled` **কোথাও verify হয় না** — অ্যাপ চালু হলে কোনো PIN gate নেই। টগলটি UI-তে কাজ করে বলে মনে হয়, কিন্তু শূন্য সুরক্ষা।
- **Repro:** Settings → Set PIN → অ্যাপ বন্ধ → আবার খুলুন: PIN চাওয়া হবে না; অ্যাপ ডেটা সরাসরি দেখা যাবে।
- **প্রত্যাশিত:** PIN চালু থাকলে অ্যাপ খোলার সময় সেটি চাইবে; ভুল PIN-এ ঢোকা যাবে না; PIN hashed (SHA-256+salt)।
- **Fix (প্রস্তাবিত):** (১) app start-এ `AppLockScreen` gate; (২) `pinHash = sha256(salt + pin)`, constant-time compare; (৩) ৫ বার ভুল হলে cooldown; (৪) migration-এ পুরনো প্লেইনটেক্সট PIN hash করে নেওয়া।
- **স্ট্র্যাটাস:** OPEN (নতুন UI gate — প্রোডাক্ট সিদ্ধান্ত দরকার)

### BUG-08 — `app/applet/...` মৃত ডুপ্লিকেট সোর্স ট্রি রিপোতে আছে

- **অবস্থান:** `app/applet/app/src/main/java/com/example/**` (21 ফাইল)
- **সমস্যা:** `settings.gradle.kts`-এ শুধু `:app` include; এই ট্রি কম্পাইল হয় না, কিন্তু পুরনো API/স্ক্রিন ধরে রাখে (যেমন `util/MoneyUtils.kt` শুধু এখানেই আছে)। maintenance-এ ভুল ফাইল এডিট হওয়ার ঝুঁকি বাস্তব।
- **Fix (প্রস্তাবিত):** ট্রি সরানো (git history-তে থাকবে) বা archive করে `docs/legacy/`-এ রাখা।
- **স্ট্র্যাটাস:** FIXED — `docs/legacy/applet/`-এ সরানো হয়েছে (ডিলিট নয়), `app/` এখন শুধু লাইভ মডিউল।

### BUG-09 — ১১টি full-collection realtime listener, কোনো `limit()` নেই

- **অবস্থান:** `FirebaseSyncRepository.kt#L350-L380` (`observeShopCollectionAuthGated`), এর ১১টি ব্যবহারকারী `#L430-L466`; `MainViewModel.kt#L91-L133` (`stateIn(..., Eagerly)`), `#L444-L513` (১১টি collector)
- **সমস্যা:** লগইন থাকলে *প্রতিটি* collection-এর **সব ডকুমেন্ট** রিয়েলটাইমে লোড হয় (sales বছরের পর বছর জমলে হাজার হাজার ডকুমেন্ট), এবং প্রতিটি snapshot-এ পুরো লিস্ট Room-এ upsert হয়। প্রতি collection-এর জন্য আলাদা `AuthStateListener`-ও রেজিস্টার হয় (১২টি listener)।
- **প্রভাব:** Firestore read cost, ব্যাটারি, মেমরি, cold-start delay; বড় ডেটাসেটে UI jank।
- **Fix (প্রস্তাবিত):** sales/expenses-এর জন্য `.limit(200).orderBy(...)` + pagination; live listener শুধু দরকারি collection-এ (products/stock); auth listener একটিতে একত্র করা; `WhileSubscribed` ব্যবহার।
- **স্ট্র্যাটাস:** OPEN

### BUG-10 — deserialization error নীরবে গিলে ফেলা হয় → ডেটা "হারিয়ে যায়"

- **অবস্থান:** `FirebaseSyncRepository.kt#L342-L348` (`safeToObject` → `catch (_: Exception) { null }`)
- **সমস্যা:** একটি ডকুমেন্টে টাইপ mismatch (যেমন `shopId` string নয়, বা `@ServerTimestamp` pending) হলে `toObject` exception দেয় এবং সেটি `null` হয়ে `mapNotNull`-এ বাদ পড়ে — log ছাড়াই। ফলে cloud-এ ডেটা আছে কিন্তু অ্যাপে দেখায় না।
- **Fix (প্রস্তাবিত):** কমপক্ষে `Log.w(TAG, "deserialize failed for ${doc.id}", e)`; critical collection-এ strict fail; `ServerTimestampBehavior.ESTIMATE` ইতিমধ্যে ব্যবহৃত হচ্ছে।
- **স্ট্র্যাটাস:** FIXED — `safeToObject` এখন document path-সহ `Log.w` করে।

### BUG-11 — Gradle wrapper স্ক্রিপ্ট/jar নেই → ক্লিন চেকআউট থেকে বিল্ড অসম্ভব

- **অবস্থান:** `gradle/wrapper/` (শুধু `gradle-wrapper.properties`), root-এ `gradlew`, `gradlew.bat` অনুপস্থিত; `local.properties` নেই
- **সমস্যা:** `./gradlew assembleDebug` চালানো যাবে না; CI সেটআপ করা যাবে না; বিল্ড reproducible নয়।
- **Fix:** `gradle wrapper --gradle-version <wrapper.properties-এ লেখা ভার্সন>` চালিয়ে `gradlew`, `gradlew.bat`, `gradle-wrapper.jar` কমিট করা; `local.properties` `.gitignore`-এ রেখে CI-তে `sdk.dir` env দেওয়া।
- **স্ট্র্যাটাস:** OPEN

### BUG-12 — Invoice স্ক্রিনের fallback নেভিগেশন composition-এর ভেতরে (FIXED)

- **অবস্থান (আগে):** `app/src/main/java/com/example/MainActivity.kt#L311-L333` — `selectedSaleForInvoice?.let { ... } ?: run { viewModel.navigateTo("HOME") }`
- **সমস্যা:** Compose composition-এর সময় state মিউট করা হয় — recomposition loop / "Reading a state that was created after the snapshot was applied" ধরনের সমস্যা এবং অনির্দেশ্য আচরণের ঝুঁকি।
- **Fix (করা হয়েছে):** `LaunchedEffect(currentScreen, lastCompletedSale, selectedSaleForInvoice)`-এ সরানো; `when` শাখাগুলো এখন শুধুই render করে।
- **স্ট্র্যাটাস:** FIXED

## P2 — MEDIUM

| ID | সমস্যা | অবস্থান | প্রভাব / Fix | স্ট্র্যাটাস |
|---|---|---|---|---|
| BUG-13 | `allowBackup=true` + খালি `backup_rules.xml`/`data_extraction_rules.xml` → পুরো SQLite DB (বিক্রয়, কাস্টমার ফোন নাম্বার) Google Drive backup-এ যায় | `app/src/main/AndroidManifest.xml#L24-L26`, `app/src/main/res/xml/backup_rules.xml`, `.../data_extraction_rules.xml` | PII বাইরে যাওয়া; `<exclude domain="database" .../>` + auth prefs বাদ দেওয়া | FIXED (CH-11) |
| BUG-14 | Firestore error handler-এ user-এর email logcat-এ লেখা হতো | `app/src/main/java/com/example/data/firebase/FirestoreErrorHandler.kt#L29-L42` | PII লিক; provider email ও user email বাদ দেওয়া হয়েছে | FIXED |
| BUG-15 | Snapshot খালি হলে (`isEmpty`) cloud→local sync কিছুই করে না → cloud-এ ডিলিট করা রেকর্ড লোকালে চিরকাল থাকে | `MainViewModel.kt#L546`, `#L636`, `#L698`, `#L728`, `#L748`, `#L825` | "ডিলিট করেছি কিন্তু আবার দেখা যাচ্ছে" ধরনের অভিযোগ; tombstone/authoritative-empty handling দরকার | OPEN |
| BUG-16 | পুরো বিক্রয় ইতিহাস মেমরিতে লোড করে dashboard হিসাব | `MainViewModel.kt#L239-L245`, `#L259-L360` | বড় ডেটায় ধীর; SQL aggregate query ব্যবহার করা উচিত | OPEN |
| BUG-17 | `recalculateTotals()` সবসময় `paidAmount = grandTotal` করে দেয় | `MainViewModel.kt#L1354-L1358` | ডিসকাউন্ট/পরিমাণ বদলালে ইউজারের লেখা আংশিক পেমেন্ট মুছে যায় → বারবার আবার লিখতে হয় | OPEN |
| BUG-18 | লোগো শুধু ডিভাইসের internal path-এ; cloud-এ যায় না | `app/src/main/java/com/example/util/ImageStorageUtils.kt#L10-L28`, `MainViewModel.kt#L531` | অন্য ফোনে/রিইনস্টল করে লোগো হারায় | OPEN |
| BUG-19 | ছবি resize/compress ছাড়াই কপি হয়; ক্যাচে `printStackTrace()` | `ImageStorageUtils.kt#L18-L27` | বড় ছবিতে মেমরি/ডিস্ক অপচয়, লগে ট্রেস | FIXED (CH-11) |
| BUG-20 | কাস্টমার/সাপ্লায়ার ডকুমেন্ট id ফোন/নাম দিয়ে তৈরি → পরে ফোন বদলালে নতুন ডকুমেন্ট, পুরনো ডেটা ভিন্ন doc-এ থেকে যায় | `FirebaseSyncRepository.kt#L826-L835`, `#L981-L990` | একই কাস্টমার দুবার; due বিভ্রান্তি | OPEN |
| BUG-21 | বাংলা UI স্ট্রিং অনেক জায়গায় কোডে hardcode, `strings.xml` বাদ দিয়ে | উদাহরণ: `app/src/main/java/com/example/ui/screens/SettingsScreen.kt#L572-L589`, `#L626-L652`; `RecycleBinScreen.kt#L47` | একই স্ক্রিনে বাংলা+ইংরেজি মিশ্রণ; localization অসম্ভব | OPEN |
| BUG-22 | Sale cloud re-sync `set()` করে, কিন্তু rules-এ `sales` update নিষিদ্ধ | `FirebaseSyncRepository.kt#L759-L805` + `firestore.rules#L362-L364` | একই invoice আবার sync হলে PERMISSION_DENIED; `skipIfExists=true` থাকলে `get()` read খরচ | FIXED (CH-11) |

## P3 — LOW

| ID | সমস্যা | অবস্থান |
|---|---|---|
| BUG-23 | প্রতি `sanitizeDocId()` কলে নতুন `Regex` তৈরি হয় (hot path) | `FirebaseSyncRepository.kt#L306-L330` |
| BUG-24 | `seedInitialData` callback-এর ভেতরে আবার `getDatabase(context)` কল | `AppDatabase.kt#L80-L87` |
| BUG-25 | `firestore.indexes.json` অনুপস্থিত (composite index version-controlled নয়) | `firebase.json#L1-L7` |
| BUG-26 | README/metadata-তে `GEMINI_API_KEY` ও Gemini capability দাবি, কোডে কোনো AI নেই | `README.md#L19`, `metadata.json#L5` |
| BUG-27 | Version catalog-এ অব্যবহৃত dependency (okhttp, retrofit, moshi, accompanist, navigation-compose, espresso, secrets plugin) | `gradle/libs.versions.toml#L44-L88`, `app/build.gradle.kts#L61-L109` |
| BUG-28 | `kotlinx-coroutines-play-services` ভুল version.ref ব্যবহার করছে | `gradle/libs.versions.toml#L81` |

---

## সারসংক্ষেপ

| Severity | মোট | Fixed | Open |
|---|---|---|---|
| P0 Critical | 3 | 0 | 3 |
| P1 High | 9 | 6 (BUG-04, 05, 06, 08, 10, 12) | 3 |
| P2 Medium | 10 | 4 (BUG-13, 14, 19, 22) | 6 |
| P3 Low | 6 | 3 (BUG-23, 24, 26) | 3 |
| **মোট** | **28** | **13** | **15** |

## আপডেট — CH-11 ব্যাচ (২৭ নভেম্বর ২০২৬)

> নিচের পরিবর্তনগুলো **কোড লেখা হয়েছে, কিন্তু কম্পাইল/রান করা যায়নি** — এই মেশিনে JDK, Gradle wrapper, Android SDK নেই। তাই এগুলো "fixed, statically reviewed", verified নয় (দেখুন `CODE_CHANGELOG.md` CH-11)।

| ID | কী করা হলো | নতুন স্ট্র্যাটাস |
|---|---|---|
| BUG-08 | মৃত `app/applet/**` ট্রি ডিলিট না করে `docs/legacy/applet/`-এ সরানো, সাথে `docs/legacy/README.md` | FIXED (archived) |
| BUG-10 | `safeToObject` এখন `Log.w` দিয়ে document path-সহ deserialization failure লেখে; নীরব বাদ পড়া বন্ধ | FIXED |
| BUG-13 | `backup_rules.xml` ও `data_extraction_rules.xml`-এ database, sharedpref, file, external—সব domain বাদ (cloud backup + device transfer) | FIXED |
| BUG-19 | `ImageStorageUtils` এখন 1024px-এ downscale + JPEG 85 compress করে; `printStackTrace()` বাদ দিয়ে `Log.w`; decode না হলে পুরনো copy-through fallback | FIXED |
| BUG-22 | `recordSaleToCloud`-এ `PERMISSION_DENIED` ধরা হয়: ডকুমেন্ট আগেই থাকলে সেটিই success ধরা হয়, নাহয় আগের মতো throw | FIXED |
| BUG-23 | `Regex("[^a-z0-9]+")` আর প্রতি কলে তৈরি হয় না — companion-এ একবার compile হয় | FIXED |
| BUG-24 | Room callback এখন `applicationContext` ধরে; singleton-এ পুনরায় কল শুধুই একই instance ফেরায় | FIXED (context leak) |
| BUG-26 | README/metadata থেকে অপ্রযোজ্য Gemini দাবি বাদ (`.env.example` টুল-সীমার কারণে অপরিবর্তিত) | FIXED |

**বাকি (ইচ্ছাকৃতভাবে এই ব্যাচে বাদ):** BUG-01 (sync conflict), BUG-02 (destructive migration), BUG-03 (release signing), BUG-07 (PIN gate), BUG-09 (listener limit), BUG-11 (gradle wrapper), BUG-15 (tombstone), BUG-16/17/18/20/21, BUG-25/27/28 — এগুলোর জন্য বিল্ড-টুলিং, মাইগ্রেশন বা প্রোডাক্ট সিদ্ধান্ত দরকার।

> নোট: P0 এবং release-signing সংক্রান্ত fix ইচ্ছাকৃতভাবে করা হয়নি — এগুলোতে ডেটা/বিল্ড আচরণ বদলায়, তাই স্পষ্ট অনুমোদন দরকার (`FUTURE_ROADMAP.md`-এর ধাপ ১)।
>
> রিগ্রেশন টেস্ট: BUG-04, BUG-05 ও BUG-06-এর জন্য ৮টি unit/Robolectric টেস্ট এখন `app/src/test/`-এ আছে (বিস্তারিত `TEST_REPORT.md` §৭) — কিন্তু **এখনো চালানো হয়নি**, তাই "fixed ও verified" নয়, শুধু "fixed, statically reviewed"।
