# পরিবর্তনের সারসংক্ষেপ (বাংলা)

> এই ফাইলটি শুধুই একটি নির্দেশিকা: পুরো অডিটে **কোন ফাইল নতুন তৈরি হয়েছে**, **কোন ফাইলে কী বদলানো হয়েছে**, আর **কী ইচ্ছাকৃতভাবে বদলানো হয়নি** — এক জায়গায় লেখা।
> বিস্তারিত প্রমাণ প্রতিটি আলাদা রিপোর্টে আছে। এখানে কোনো নতুন দাবি নেই।

## ১. এক নজরে

| কী | সংখ্যা |
|---|---|
| নতুন অডিট রিপোর্ট | ১০টি `.md` (সব `PROJECT_AUDIT/` ফোল্ডারে) |
| বদলানো production ফাইল | ৯টি |
| নতুন production ফাইল | ১টি (`StockHistoryScreen.kt`) |
| production কোডে পরিবর্তন | ৮টি (CH-01 … CH-07, CH-09) |
| নতুন ফিচার | ২টি — স্টক মুভমেন্ট হিস্ট্রি, ডুপ্লিকেট পণ্য মার্জ |
| নতুন টেস্ট ফাইল | ৪টি, ১৬টি মেথড |
| নতুন dependency | ০ |
| ডেটাবেস স্কিমা/migration | ০ |
| নতুন অ্যাডমিন প্যানেল (ওয়েব) | ১টি ফোল্ডার `admin/` — ১৮টি ফাইল, ০টি নতুন dependency (বিস্তারিত §১০) |
| Firestore rules পরিবর্তন | ০ (শুধু প্রস্তাব) |
| মুছে ফেলা ডেটা/ফাইল | ০ |
| চালানো টেস্ট / বিল্ড | ০ (এই মেশিনে JDK, Gradle wrapper, Android SDK নেই) |

## ২. নতুন যা যোগ হয়েছে — ১০টি রিপোর্ট

| ফাইল | কী আছে |
|---|---|
| `PROJECT_AUDIT/PROJECT_OVERVIEW.md` | আর্কিটেকচার: ২১ স্ক্রিন, ২৪ Room entity, ১২ Firestore collection, ২৩ রুট, ডেটা-ফ্লো, tech stack |
| `PROJECT_AUDIT/FUNCTIONALITY_AUDIT.md` | প্রতিটি ফিচারের স্টেটাস (WORKING / PARTIAL / NOT IMPLEMENTED / ভুলভাবে দাবি করা) |
| `PROJECT_AUDIT/BUG_REPORT.md` | ২৮টি বাগ (P0 ৩, P1 ৯, P2 ১০, P3 ৬), কোড-লাইন সহ; ৫টি ফিক্সড |
| `PROJECT_AUDIT/FIREBASE_AUDIT.md` | Auth, Firestore (১২ কলেকশন), rules, offline sync, ১১টি listener, খরচ/স্কেল |
| `PROJECT_AUDIT/SECURITY_AUDIT.md` | ১২টি ইস্যু (OWASP/MASVS), ১টি ফিক্সড (SEC-07 PII), বাকিগুলোর ঝুঁকি ও সমাধান |
| `PROJECT_AUDIT/UI_UX_AUDIT.md` | ১৮টি UI/UX ইস্যু (UI-01…UI-18), বাংলা/ইংরেজি মিক্স, টাইপোগ্রাফি, responsive চেক |
| `PROJECT_AUDIT/COMPETITOR_RESEARCH.md` | ৮টি প্রতিযোগী (DokanSeba, Hishabee, myBillBook, Vyapar, SadaPOS…) — ২৩ সারির তুলনা, ফাঁক, "যা বানানো উচিত নয়" |
| `PROJECT_AUDIT/CODE_CHANGELOG.md` | প্রতিটি কোড পরিবর্তনের আগে/পরে, কারণ, ঝুঁকি, রোলব্যাক |
| `PROJECT_AUDIT/TEST_REPORT.md` | কী চালানো যায়নি, ২০টি টেস্ট মেথড, স্ট্যাটিক চেকলিস্ট, ১০ ধাপের ম্যানুয়াল রিগ্রেশন |
| `PROJECT_AUDIT/FUTURE_ROADMAP.md` | ৬ ধাপের রোডম্যাপ (Phase 0…5), top-20 উন্নতি, ঝুঁকি তালিকা |
| `PROJECT_AUDIT/CHANGES_SUMMARY_BN.md` | এই ফাইলটিই |

## ৩. production কোডে যা বদলানো হয়েছে — ৯ ফাইল, ৮ পরিবর্তন

| # | ফাইল | কী বদলেছে | কেন |
|---|---|---|---|
| CH-01 | `app/src/main/java/com/example/MainActivity.kt` | Invoice স্ক্রিনের fallback নেভিগেশন composition থেকে `LaunchedEffect`-এ সরানো | composition চলাকালীন state বদলানো Compose-এ নিষিদ্ধ — অনির্দেশ্য ক্র্যাশের ঝুঁকি |
| CH-02 | `app/src/main/java/com/example/data/repository/ShopRepository.kt` | নতুন `generateUniqueInvoiceNumber()`: ২৫ বার unique চেষ্টা, তারপর timestamp ফলব্যাক | invoice নম্বরে UNIQUE index; সংঘর্ষ হলে পুরো checkout ব্যর্থ হতো |
| CH-03 | `app/src/main/java/com/example/data/firebase/FirebaseSyncRepository.kt` | খরচের cloud doc id-তে local `id` যোগ (`resolveExpenseDocId`) | একই date/amount/category-র দুই খরচ এক ডকুমেন্টে মিশে একটি হারিয়ে যেত |
| CH-04 | একই ফাইল (`syncCustomerToCloud`) | `lastPurchaseDate` আর প্রতি sync-এ "now" হয় না; বিদ্যমান cloud মান রাখা হয় | শুধু বাকি পরিশোধ করলেও "শেষ কেনাকাটা = আজ" লেখা হয়ে যেত |
| CH-05 | `app/src/main/java/com/example/viewmodel/MainViewModel.kt` | দুটি call-site নতুন helper ব্যবহার করে (`#L1108`, `#L1443-L1446`) | doc id দুই জায়গায় দুই নিয়মে তৈরি হলে duplicate/re-upload হতো |
| CH-06 | `app/src/main/java/com/example/data/firebase/FirestoreErrorHandler.kt` | error log থেকে email বাদ, শুধু `userId`/`providerId` | `adb logcat`-এ PII যাচ্ছিল (OWASP MASVS-PRIVACY) |
| CH-07 | `FirebaseSyncRepository.kt` (companion object) | `resolveLastPurchaseDate(saleDate, existingDate, now)` নামে pure helper | CH-04-এর সিদ্ধান্ত Firestore ছাড়াই unit test করার জন্য |
| CH-09 | `ProductDao.kt`, `OtherDaos.kt`, `ShopRepository.kt`, `MainViewModel.kt`, `AddProductScreen.kt`, `MainActivity.kt`, `MoreScreen.kt` + নতুন `StockHistoryScreen.kt` | স্টক লেজার + ডুপ্লিকেট মার্জ (বিস্তারিত §৪) | বিক্রয়/ক্রয়/মার্জের হিস্ট্রি ছিল না; একই পণ্য দুইবার যোগ হলে হিস্ট্রি ভাগ হয়ে যেত |

**গুরুত্বপূর্ণ:** CH-04-এ একটি অফলাইন ফাঁদও বন্ধ করা হয়েছে — `docRef.get()` ব্যর্থ হলে (নেট নেই) কোড শেষে "now"-তে ফিরে যায়, তাই অফলাইনে পেমেন্ট sync আগের মতোই কাজ করে।

## ৪. নতুন ফিচার — স্টক হিস্ট্রি ও ডুপ্লিকেট পণ্য মার্জ

> দ্বিতীয় মাস্টার-প্রম্পটের §৬ (ডুপ্লিকেট হ্যান্ডলিং) ও §১০ (স্টক মুভমেন্ট হিস্ট্রি) — ব্যবহারকারীর বেছে নেওয়া প্রথম ধাপ। AI ফিচার (§১১) এখনো বাদ।

### ৪.১ স্টক মুভমেন্ট হিস্ট্রি

আগে `stock_adjustments` টেবিলে শুধু ম্যানুয়াল সমন্বয় লেখা হতো। এখন প্রতিটি স্টক-পরিবর্তন সেখানে লেখা হয়:

| কারণ | কখন লেখা হয় |
|---|---|
| `Initial Stock` | নতুন পণ্য যোগ করার সময় স্টক থাকলে |
| `Sale` | বিক্রয়ের প্রতি লাইনে, নোটে invoice নম্বর |
| `Purchase` | ক্রয়ের প্রতি আইটেমে, নোটে purchase invoice |
| `Stock Merge` | ডুপ্লিকেট পণ্যে ব্যাচ যোগ করলে |
| `Manual Correction` | পণ্য এডিট ফর্মে স্টক বদলালে |

নতুন স্ক্রিন: `app/src/main/java/com/example/ui/screens/StockHistoryScreen.kt` — সার্চ, ফিল্টার চিপ (সব / বিক্রয় / ক্রয় / স্টক যোগ / সমন্বয়), প্রতিটি রো-তে পণ্য, কারণ, ±পরিমাণ, `আগে → পরে`, নোট ও সময়। রুট: `More` → **Stock Movement History**।

### ৪.২ ডুপ্লিকেট পণ্য মার্জ

`AddProductScreen`-এ সেভের আগে একই নাম (+ brand/model, যদি দেওয়া থাকে) বিশিষ্ট পণ্য খোঁজা হয়। পেলে ডায়ালগ:

- **বর্তমান পণ্যে স্টক যোগ করুন** — সর্বোচ্চ ৩টি প্রার্থী, কার স্টকে যোগ হবে তা দেখা যায়;
- **আলাদা এন্ট্রি হিসেবে রাখুন** — ব্যবহারকারীর স্পষ্ট সম্মতিতে নতুন row;
- **বাতিল**।

মার্জে যা ঘটে: একই transaction-এ `recordPurchase` (স্টক ও `totalPurchasedQty` বাড়ে), `Stock Merge` মুভমেন্ট, অডিট লগ — পণ্যের id অপরিবর্তিত থাকে, তাই পুরনো বিক্রয় ও হিস্ট্রি অটুট।

**যা ইচ্ছাকৃতভাবে করা হয়নি:** `buyPrice` পুনর্লিখন (পুরনো শেলফ-স্টকের মূল্য বদলে যেত; ব্যাচ-মূল্য নোটে থাকে), ভুয়া purchase invoice তৈরি, এবং **মোবাইল/ব্যাটারি মার্জ** (IMEI বা ইউনিক ব্যাটারি কোড হারিয়ে যেত)।

### ৪.৩ স্কিমা

**কোনো টেবিল, কলাম বা migration যোগ হয়নি** — শুধু নতুন Room `@Query` দুটি (`ProductDao.findDuplicateProducts`, `MiscDao.getStockMovementHistory`)। তাই পুরনো ডেটা অক্ষত।

## ৫. নতুন যা যোগ হয়েছে — ৪টি টেস্ট ফাইল (১৬ মেথড)

| ফাইল | মেথড | কী যাচাই করে |
|---|---|---|
| `app/src/test/java/com/example/data/repository/InvoiceNumberTest.kt` | ২ | একই দিনে ২০০টি `executeSale` → ২০০টি আলাদা invoice + ফরম্যাট; invoice নম্বর দিয়ে sale lookup |
| `app/src/test/java/com/example/data/firebase/ExpenseDocIdTest.kt` | ৩ | ভিন্ন খরচ → ভিন্ন doc id; একই খরচ → একই doc id; বাংলা category-তেও বৈধ Firestore id |
| `app/src/test/java/com/example/data/firebase/CustomerLastPurchaseDateTest.kt` | ৩ | `saleDate > cloud-এ থাকা মান > now` এই অগ্রাধিকার-ক্রম |
| `app/src/test/java/com/example/data/repository/StockLedgerAndMergeTest.kt` | ৮ | স্টক লেজার (initial/sale/purchase/merge), বিক্রয়ের নোটে invoice, মার্জে একই `id` ও স্টক ২→৫, দুইবার মার্জেও এক পণ্য, অস্তিত্বহীন পণ্যে মার্জ ব্যর্থ ও লেজার অপরিবর্তিত, ডুপ্লিকেট lookup case-insensitive |

এগুলো আগের ১২টি মেথডের সাথে যোগ হয়েছে — suite-এ এখন **২৮টি মেথড**।

## ৬. অডিটের ভেতরে পরে যেসব রিপোর্ট আপডেট হয়েছে

| ফাইল | কী বদলেছে |
|---|---|
| `BUG_REPORT.md` | সারসংক্ষেপ টেবিলের গোনা ঠিক করা: P1 এখন **৪ fixed / ৫ open** (আগে ভুলে ৩/৬ ছিল); রিগ্রেশন টেস্টের নোট যোগ |
| `TEST_REPORT.md` | §3 টেস্ট ইনভেন্টরি ও §7 নতুন টেস্ট তালিকা, মোট ২০ → ২৮ মেথড; R-11/R-12 ম্যানুয়াল ধাপ; কিছু টাইপো/ভাঙা শব্দ পরিষ্কার |
| `CODE_CHANGELOG.md` | CH-07, CH-09, T-01…T-04 সারি, নতুন সেকশন, পরিসংখ্যান (production +৩৬০/−৬০, টেস্ট +৪৬২) |
| `FUTURE_ROADMAP.md` | "১২টি টেস্ট কেউ চালায় না" → **২৮টি** |
| সব ১০টি রিপোর্ট | লেখার সময় ঢুকে পড়া ভিন-ভাষার শব্দ (Cyrillic/Arabic/Devanagari/Korean/Thai/CJK) স্ক্যান করে সরানো — শেষ স্ক্যানে **০ ম্যাচ** |

## ৭. যা ইচ্ছাকৃতভাবে বদলানো হয়নি

| আইটেম | কেন এখনই নয় |
|---|---|
| `fallbackToDestructiveMigration()` সরানো | পুরনো ডিভাইসের ডেটা মুছে যেতে পারে; আগে migration লিখতে হবে |
| Release build-এ debug keystore | আসল keystore/CI secret ছাড়া বদলালে release build ভাঙবে |
| Firestore rules-এ role/permission | deploy করলে staff-এর কাজ PERMISSION_DENIED-এ ভাঙবে; আগে UI গেট দরকার |
| ~~`allowBackup=false`~~ | **CH-11-এ সম্পন্ন** — `allowBackup` true থাকলেও rules-এ database/sharedpref/file/external বাদ |
| PIN লক বাস্তবায়ন | নতুন স্ক্রিন/প্রবাহ + পুরনো প্লেইনটেক্সট PIN মাইগ্রেশন — প্রোডাক্ট সিদ্ধান্ত |
| DAO-তে `updatedAt` bump | সব write-path বদলাবে; ধাপে ধাপে টেস্ট দরকার |
| listener-এ `limit()` | pagination UI প্রয়োজন |
| ~~`app/applet/**` মৃত ট্রি ডিলিট~~ | **CH-11-এ সম্পন্ন** — ডিলিট নয়, `docs/legacy/applet/`-এ archive |
| Dependency আপগ্রেড/অপসারণ | "blind upgrade নয়" নিয়ম; build verify করা যাচ্ছে না |
| স্ট্রিং `strings.xml`-এ সরানো | বড় যান্ত্রিক পরিবর্তন, আলাদা কাজ |

## ৮. নিজে যাচাই করার ধাপ

```powershell
# ১) wrapper ফিরিয়ে আনুন
gradle wrapper --gradle-version <gradle-wrapper.properties-এ লেখা ভার্সন>

# ২) SDK path
"C:\path\to\Android\Sdk" | Set-Content local.properties

# ৩) unit + Robolectric টেস্ট (এখানেই নতুন ১৬টি মেথড চলবে)
.\gradlew.bat testDebugUnitTest

# ৪) Firestore rules টেস্ট (Java + firebase-tools দরকার)
npm install
npx firebase emulators:exec --only firestore "npm test"

# ৫) APK
.\gradlew.bat assembleDebug
```

## ৯. সততার নোট

- এই অডিটে **কোনো টেস্ট বা বিল্ড চালানো হয়নি** — মেশিনে `java`, `gradle`, `gradlew.bat`, `gradle-wrapper.jar`, Android SDK, `git` কিছুই নেই। তাই সব কিছু **UNVERIFIED**।
- কোড ফিক্সগুলো স্ট্যাটিক রিভিউ করা, আচরণ-সংরক্ষণকারী (behaviour-preserving) এবং ছোট — কিন্তু "fixed ও verified" নয়, শুধু "fixed, statically reviewed"।
- CH-09-এর নতুন স্ক্রিন ও ডুপ্লিকেট-ডায়ালগও **চালিয়ে দেখা হয়নি** — ৮টি Robolectric টেস্ট (T-04) লেখা আছে কিন্তু চালানো হয়নি; Android Studio-তে `.\gradlew.bat assembleDebug` ও `testDebugUnitTest` চালিয়ে একবার হাতে যাচাই করুন (বিশেষত: একই নামে দ্বিতীয় পণ্য যোগ করলে ডায়ালগ আসছে কি না, এবং মার্জের পর Stock Movement History-তে `Stock Merge` রো দেখা যাচ্ছে কি না)।
- `InvoiceNumberTest`-এর ২৫-রিট্রাই ফলব্যাক পথ random tail-এর কারণে deterministically ট্রিগার করা যায় না।
- CH-01-এর navigation fallback টেস্ট লেখা হয়নি (`compose-ui-test-junit4` dependency নেই); ম্যানুয়াল ধাপ R-05 রাখা হয়েছে।
- অ্যাডমিন প্যানেলের **শুধু সাইন-ইন পেজ** বাস্তব ব্রাউজারে চালানো হয়েছে (module + console পরিষ্কার)। লগইনের পরের ৮টি পেজ **চালানো হয়নি** — আসল admin পাসওয়ার্ড ছাড়া যায় না।

## ১০. নতুন ওয়েব অ্যাডমিন প্যানেল (`admin/`)

> ব্যবহারকারীর অনুরোধ: "আলাদা ওয়েব অ্যাডমিন প্যানেল"। এটি Android অ্যাপের কোড নয়, তাই উপরের ফাইল-গোনায় ধরা হয়নি।

| কী | বিস্তারিত |
|---|---|
| ফোল্ডার | `admin/` — ১৮টি ফাইল; build step নেই, `node_modules` নেই, `npm install` লাগে না |
| পেজ | Overview, Analytics, Sales, Dues, Reports, Inventory, Products, Customers, Suppliers, Expenses, Repairs, Account |
| ডেটা-উৎস | অ্যাপেরই named Firestore database (`ai-studio-android-mobilesh-…`), প্রতি query-তে `shopId == 'default_shop'` |
| অ্যাক্সেস গেট | `users/{uid}.role == "admin"` অথবা bootstrapped owner email; না হলে সাইন-ইন করিয়েই বের করে দেওয়া হয় |
| লেখা/মোছা | নেই (read-only) — অ্যাপের Room → Firestore push-এর সাথে দ্বিমুখী সংঘর্ষ এড়াতে |
| নতুন dependency | ০ (Firebase JS SDK gstatic CDN থেকে ES module হিসেবে) |
| Firestore rules | ০ পরিবর্তন |
| চালানো | `powershell -ExecutionPolicy Bypass -File .\admin\serve.ps1 -Port 5500` → http://localhost:5500 |
| বাড়তি সুবিধা | প্রতিটি টেবিলে সার্চ/ফিল্টার, পেজিনেশন, CSV export, পণ্য/ইনভয়েস/কাস্টমার ডিটেইল drawer |

যাচাই হয়েছিল:

1. প্রথম চেষ্টায় প্যানেল আটকে যায় — `account.js` ভুল ফাইল থেকে `plainNumber` import করছিল। ভুলটা ধরা পড়ে, ঠিক করা হয়, আবার চালিয়ে **PASS**।
2. দ্বিতীয় রানে: সাইন-ইন কার্ড দেখা যায়, boot spinner সরে যায়, ১৯টি request সব 200, console-এ কোনো error নেই।
3. লগইনের পরের ১১টি পেজ **চালানো হয়নি** — সেগুলোর প্রথম রানই smoke test হিসেবে ধরুন।

## ১১. পরবর্তী ব্যাচ — CH-11 (২৭ নভেম্বর ২০২৬)

> ব্যবহারকারীর অনুরোধ: "কোনো কাজ বাকি থাকলে করো"। নিচের কাজগুলো `FUTURE_ROADMAP.md`-এর ফেজ ১/২/৩ থেকে বেছে নেওয়া — যেগুলো বিল্ড টুলিং বা প্রোডাক্ট সিদ্ধান্ত ছাড়া নিরাপদে করা যায়।

| # | কাজ | সম্পর্কিত |
|---|---|---|
| ১ | Backup rules-এ database/sharedpref/file/external বাদ (cloud backup + device transfer) | BUG-13, SEC-06 |
| ২ | Deserialization ব্যর্থতায় `Log.w` (document path সহ) | BUG-10 |
| ৩ | Sale re-sync-এ PERMISSION_DENIED ধরে "আগেই আছে" মানলে success | BUG-22 |
| ৪ | ছবি 1024px downscale + JPEG 85 + `Log.w`, decode ব্যর্থলে raw copy fallback | BUG-19 |
| ৫ | `Regex` hoist, Room callback-এ `applicationContext` | BUG-23, BUG-24 |
| ৬ | README/metadata থেকে অপ্রযোজ্য Gemini দাবি বাদ | BUG-26 |
| ৭ | মৃত `app/applet/**` → `docs/legacy/applet/` (ডিলিট নয়) | BUG-08 |
| ৮ | `admin/README.md`-এ ১২টি পেজের সঠিক তালিকা | ডক-ড্রিফট |

**যাচাই:** শুধু স্ট্যাটিক রিভিউ (ফাইল পড়া, import/API নাম মেলানো, grep)। **কোনো কম্পাইল/টেস্ট/APK বিল্ড চালানো হয়নি** — এখানে JDK, Gradle wrapper, Android SDK, Node কিছুই নেই। তাই এগুলোও UNVERIFIED; Android Studio-তে `assembleDebug` + `testDebugUnitTest` চালিয়ে নিশ্চিত করুন। বিস্তারিত `CODE_CHANGELOG.md` CH-11-এ।

