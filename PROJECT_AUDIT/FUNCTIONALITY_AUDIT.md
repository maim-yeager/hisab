# FUNCTIONALITY_AUDIT — কোন ফিচার কতটা কাজ করে

> **পদ্ধতি:** প্রতিটি রুট `MainActivity.kt`-এর `when (currentScreen)` থেকে, প্রতিটি অপারেশন সংশ্লিষ্ট `MainViewModel` → `ShopRepository`/`FirebaseSyncRepository` → DAO পর্যন্ত পড়ে যাচাই করা।
> **সীমাবদ্ধতা:** ডিভাইস/এমুলেটর/বিল্ড টুল নেই, তাই **কোনো ফ্লো রানটাইমে চালানো হয়নি**। নিচের স্ট্যাটাস কোড-পাথ বিশ্লেষণভিত্তিক (`VERIFICATION: static`)। যেখানে যুক্তি অনুমানের উপর নির্ভরশীল, সেখানে আলাদা করে লেখা আছে।

স্ট্যাটাস সংজ্ঞা: **WORKING** = কোড-পাথ সম্পূর্ণ ও সামঞ্জস্যপূর্ণ · **PARTIAL** = প্রধান পথ আছে, কিনারা-কেস/ত্রুটি আছে · **BROKEN** = যুক্তি বা চুক্তি ভাঙা · **NOT IMPLEMENTED** = UI/দাবি আছে কিন্তু কার্যকারিতা নেই।

## ১. নেভিগেশন ইনভেন্টরি (যাচাই করা)

`MainActivity.kt#L153-L355`-এ ২৩টি `when` শাখা, ২১টি স্ক্রিন কম্পোজেবল + ২টি গেট স্ক্রিন (`AuthGateScreen`, `SetupScreen`)।

| রুট | স্ক্রিন | অডিট স্ট্যাটাস |
|---|---|---|
| `HOME` (ডিফল্ট) | `HomeScreen` (829 লাইন) | WORKING |
| `POS` | `PosScreen` (996 লাইন) | WORKING |
| `PRODUCTS` / `LOW_STOCK` | `ProductsScreen` (433 লাইন) | WORKING |
| `PRODUCT_DETAILS` | `ProductDetailsScreen` | WORKING |
| `ADD_PRODUCT` / `EDIT_PRODUCT` | `AddProductScreen`, `EditProductScreen` | WORKING |
| `CATEGORY_MANAGER` | `CategoryManagementScreen` | WORKING |
| `BATTERY_REGISTRY` | `BatteryManagerScreen` | WORKING |
| `REPORTS` / `SALES` | `ReportsScreen` (৪ ট্যাব) | PARTIAL (নিচে §৯) |
| `MORE` | `MoreScreen` | WORKING |
| `CUSTOMERS` / `CUSTOMER_DUE` | `CustomersScreen` | WORKING |
| `CUSTOMER_DETAILS` | `CustomerDetailsScreen` | WORKING |
| `SUPPLIERS` / `PURCHASES` | `SuppliersScreen` | PARTIAL (§৬) |
| `SERVICES` | `ServicesScreen` | WORKING |
| `REPAIRS` | `RepairsScreen` | WORKING |
| `EXPENSES` | `ExpensesScreen` | WORKING |
| `AUDIT_LOG` | `AuditLogScreen` | PARTIAL (§১০) |
| `RECYCLE_BIN` | `RecycleBinScreen` | WORKING |
| `SETTINGS` | `SettingsScreen` (656 লাইন) | PARTIAL (§১১) |
| `ABOUT_DEV` | `AboutDeveloperScreen` | WORKING |
| `INVOICE_RECENT` / `INVOICE_VIEW` | `InvoiceScreen` | WORKING (এই অডিটে fallback nav ঠিক হয়েছে) |
| `else` | `HomeScreen` fallback | WORKING |

নেভিগেশন নিজে হাতে লেখা `List<String>` স্ট্যাক + `BackHandler` (`MainViewModel#L144-L160`) — Navigation-Compose নেই, তাই deep link/process-death restore নেই (নিচে §১২)।

## ২. POS ও চেকআউট — WORKING

`PosScreen` → কার্ট অপারেশন (`addItemToCart`, `updateCartItemQuantity`, `updateCartItemPrice`, `updateCartItemBatteryCode`, `removeCartItem`, `addServiceToCart`) → `ShopRepository.executeSale()` যা `db.withTransaction { }`-এর ভেতরে:

1. প্রতিটি লাইনের জন্য স্টক যাচাই (পর্যাপ্ত না হলে transaction বাতিল)
2. `productDao.recordSale()` দিয়ে স্টক কমানো
3. ব্যাটারি-কোড থাকলে `BatteryUnitEntity` কে sold মার্ক করা, IMEI/লাইন-আইটেম ট্র্যাকিং
4. `SaleEntity` + `SaleItemEntity` ইনসার্ট (invoice নম্বর এখন unique-checked — BUG-04 FIXED)
5. কাস্টমারের বাকি (`dueAmount`) বাড়ানো

**ভালো দিক:** স্টক ও বিক্রয় একই transaction-এ, তাই আংশিক সেভ হয় না।
**সীমা:** `grandTotal` সহ সব টাকা ক্লায়েন্টে হিসাব হয় (SEC-09); transaction শেষ হওয়ার পর Firestore sync fire-and-forget, তাই cloud-এ ব্যর্থ হলে অ্যাপ কিছু বলে না।

## ৩. পণ্য ও স্টক ম্যানেজমেন্ট — WORKING

- যোগ/এডিট/আর্কাইভ/রিস্টোর, barcode ও product-code সার্চ, price-history ও audit-log এন্ট্রি, `hasSaleHistory()` চেক করে বিক্রয়-ইতিহাস থাকলে ডিলিটের বদলে আর্কাইভ।
- স্টক অ্যাডজাস্টমেন্ট ও লো-স্টক থ্রেশহোল্ড আছে (`getLowStockProducts`, `adjustStock`)।
- **দুর্বলতা:** DAO-র সব আপডেট `updatedAt` bump করে না (`ProductDao.kt#L63-L94`) → cloud conflict resolution অসম্ভব (BUG-01)।

## ৪. ব্যাটারি কোড ও IMEI রেজিস্ট্রি — WORKING

প্রতি ইউনিট আলাদা রেকর্ড (`BatteryUnitEntity`), কোড ইউনিক, বিক্রয়ের সময় mark-sold। `BarcodeScannerDialog` (CameraX + ML Kit) দিয়ে স্ক্যান, এবং `HomeScreen` থেকে নতুন বারকোড শনাক্ত হলে রেজিস্টার করার ডায়ালগ (`HomeScreen.kt#L803`).
**সীমা:** cloud doc id সরাসরি battery code → কোড পরে বদলালে পুরনো ডকুমেন্ট অনাথ হয়ে থাকে (BUG-20-এর সমগোত্রীয়)।

## ৫. কাস্টমার ও বাকি (due) — WORKING

লেজার, পেমেন্ট গ্রহণ, বিক্রয়-ইতিহাস (`getSalesForSelectedCustomer()`), due হ্রাস। `CustomerEntity`-তে `lastPurchaseDate` কলামই নেই, অথচ cloud payload-এ ফিল্ডটি ছিল — এই অডিটে "now" দিয়ে overwrite বন্ধ করা হয়েছে (BUG-06 FIXED), তবে লোকাল স্কিমায় কলাম যোগ করা হয়নি।

## ৬. সাপ্লায়ার ও পারচেজ — PARTIAL

`SUPPLIERS` ও `PURCHASES` — দুটোই `SuppliersScreen`-এ যায়। সাপ্লায়ার ব্যালেন্স/পরিশোধ আছে, কিন্তু আলাদা "পারচেজ রিসিভ" স্ক্রিন নেই; স্টক বাড়ানোর কাজ `adjustStock`/`recordPurchase` দিয়ে হয়, যা ব্যবহারকারীর কাছে স্পষ্ট purchase-order → receive ফ্লো হিসেবে ধরা পড়ে না।

## ৭. রিপেয়ার জব — WORKING

জব-কার্ড, স্ট্যাটাস হিস্টরি, কাস্টমার/ডিভাইস তথ্য; cloud-এ terminal state (delivered/returned) লক করা (`firestore.rules`) যাতে পুরনো ডিভাইস স্ট্যাটাস ফিরিয়ে না দেয়। **এটাই এই প্রজেক্টের সবচেয়ে সচেতনভাবে করা অংশ।**

## ৮. সার্ভিস ও প্রিন্টিং রেট — WORKING

`ServicesScreen`-এ photocopy/printing/typing রেট, POS কার্টে `addServiceToCart` দিয়ে যোগ। স্টক ট্র্যাক হয় না (স্বাভাবিক)।

## ৯. রিপোর্ট ও এক্সপোর্ট — PARTIAL

`ReportsScreen`-এ ৪টি ট্যাব: বিক্রয় ইতিহাস, বিনিয়োগ ও স্টক, লাভ ও খরচ, কেনা রিপোর্ট।
- **আছে:** ব্যাটারি-কোড/ইনভয়েস/কাস্টমার/সেলার সার্চ, CSV এক্সপোর্ট (`ExportUtils.exportSalesToCsv` + `shareFile`), দোকানের বিনিয়োগ ব্রেকডাউন।
- **নেই:** PDF রিপোর্ট, তারিখ-রেঞ্জ ফিল্টার সহ export, প্রফিট-লস এক্সপোর্ট, গুগল-শিট/ক্লাউড ব্যাকআপ।
- **সমস্যা:** পুরো বিক্রয়-ইতিহাস মেমরিতে লোড করে হিসাব (`MainViewModel#L239-L360`) → বছরের পর বছর ডেটায় ধীর (BUG-16)।

## ১০. অডিট লগ — PARTIAL

`AuditLogScreen` শুধু দেখায়, ফিল্টার/রেঞ্জ সীমিত; লগ লেখা হয় পণ্য/স্টক ইভেন্টে। বিক্রয় আপডেট cloud-এ নিষিদ্ধ (`sales update: false`) — যা tamper-resistant, ভালো।

## ১১. সেটিংস — PARTIAL

| আইটেম | অবস্থা |
|---|---|
| দোকানের নাম/ফোন/ঠিকানা/ইমেইল/footer, লোগো | WORKING (লোগো শুধু লোকাল — BUG-18) |
| ম্যানুয়াল সিঙ্ক বাটন | WORKING |
| লগআউট | WORKING (কিন্তু লোকাল ডেটা পরিষ্কার হয় না — SEC-02) |
| "PIN Lock Protection — Require 4-digit PIN for sensitive actions" | **NOT IMPLEMENTED** — PIN সেভ হয় কাঁচা টেক্সটে, কোথাও যাচাই হয় না (BUG-07) |
| Dashboard reset / সব বিক্রয় ও খরচ মুছে ফেলা | WORKING কিন্তু বিপজ্জনক (কনফার্মেশন ডায়ালগ আছে; role gate নেই) |
| ভাষা পরিবর্তন | **NOT IMPLEMENTED** — MoreScreen-এর সাবটাইটেলে "language" লেখা থাকলেও কোনো লোকালাইজেশন নেই |

> নোট: `util/FormatUtils.kt`-এ `SecurityUtils.hashPin()` (SHA-256) লেখা আছে কিন্তু **কোথাও ব্যবহৃত হয় না** — অর্থাৎ সঠিক ইউটিলিটি তৈরি করেই ব্যবহার করা হয়নি।

## ১২. সেশন, অফলাইন ও স্টেট রিস্টোর — PARTIAL

- লগইন ছাড়া অ্যাপ ব্যবহার করা যায় না (`AuthGateScreen`), কিন্তু লগআউটের পর লোকাল ডেটা থাকে।
- অফলাইনে বিক্রয় লোকালি সফল হয়, cloud sync ব্যর্থ হলে শুধু `Log.w`; কোনো retry queue বা "pending sync" ইন্ডিকেটর নেই।
- প্রসেস মারা গেলে `_navigationStack` হারায় (rememberSaveable/`SavedStateHandle` নেই) → অ্যাপ আবার `HOME`-এ ফেরে।
- Compose state `remember` দিয়ে রাখা, প্রসেস-ডেথ রিস্টোর নেই।

## ১৩. যা দাবি করা হয়েছে কিন্তু নেই

| দাবি | প্রমাণ | বাস্তবতা |
|---|---|---|
| Gemini / AI সহায়তা | `README.md#L19`, `metadata.json#L5`, `.env.example` | কোডে কোনো Gemini/AI কল নেই (BUG-26) |
| security PIN দিয়ে "sensitive action" সুরক্ষা | `SettingsScreen.kt#L415-L416` | কোনো enforcement নেই |
| role-based access (admin/staff) | `users/{uid}.role` লেখা হয় | client ও rules — কোথাও enforce হয় না |
| ভাষা পরিবর্তন | MoreScreen সাবটাইটেল | নেই |

## ১৪. মৃত ও অপ্রয়োগকৃত কোড

- `app/applet/app/src/main/java/com/example/**` — ২১ ফাইল, Gradle-এ include নয় (BUG-08)।
- `SecurityUtils.hashPin/verifyPin` — অব্যবহৃত।
- `gradle/libs.versions.toml`-এ ঘোষিত কিন্তু অব্যবহৃত: okhttp, retrofit, moshi, accompanist, navigation-compose, espresso, secrets plugin (BUG-27)।
- DataStore Preferences dependency ঘোষিত, কোডে ব্যবহার নেই।

## ১৫. সারসংক্ষেপ

| স্ট্যাটাস | সংখ্যা | মডিউল |
|---|---|---|
| WORKING | ১১ | POS, পণ্য, স্টক, ব্যাটারি/IMEI, সাপ্লায়ার ব্যালেন্স, রিপেয়ার, সার্ভিস, কাস্টমার, রিসাইকেল বিন, ইনভয়েস, সেটআপ |
| PARTIAL | ৫ | রিপোর্ট, সাপ্লায়ার/পারচেজ ফ্লো, অডিট লগ, সেটিংস, সেশন/অফলাইন |
| BROKEN | ০ (স্থির-বাগ বাদে) | — |
| NOT IMPLEMENTED | ৩ | PIN lock, role permission, ভাষা পরিবর্তন |
| ভুলভাবে দাবিকৃত | ১ | Gemini/AI |

> সবচেয়ে গুরুত্বপূর্ণ বার্তা: **ফিচার-কভারেজ বেশ প্রশস্ত, কিন্তু যে তিনটি ফিচার নিরাপত্তা ও নির্ভরযোগ্যতার সাথে সম্পর্কিত (PIN, role, sync conflict) সেগুলোই সবচেয়ে অসম্পূর্ণ।** বিস্তারিত `BUG_REPORT.md` ও `SECURITY_AUDIT.md`-এ।
