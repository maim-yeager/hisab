# FUTURE_ROADMAP — অগ্রাধিকার, ক্রম ও গ্রহণযোগ্যতার শর্ত

> ভিত্তি: `BUG_REPORT.md` (২৮ বাগ), `SECURITY_AUDIT.md` (SEC-01…SEC-12), `UI_UX_AUDIT.md` (UI-01…UI-18), `COMPETITOR_RESEARCH.md`।
> নীতি: **আগে ডেটা ও টাকা সুরক্ষা → তারপর নির্ভরযোগ্যতা → তারপর অনুভূতি → শেষে নতুন ফিচার।** নতুন ফিচারের আগে সিঙ্ক ঠিক না হলে সেটি আরও ডেটা-বিভ্রাট তৈরি করবে।

## ১. ফেজ-ভিত্তিক প্ল্যান

### ফেজ ০ — "নিশ্চিত করুন কিছু ভাঙেনি" (আধা দিন)

| # | কাজ | কেন | গ্রহণযোগ্যতা |
|---|---|---|---|
| 0.1 | `gradle wrapper` চালিয়ে `gradlew`, `gradlew.bat`, `gradle-wrapper.jar` কমিট করা | বিল্ড/টেস্ট/CI ছাড়া কোনো পরিবর্তন যাচাই করা যায় না (BUG-11) | `./gradlew assembleDebug` সফল |
| 0.2 | `local.properties` (gitignored) + SDK সেট | বিল্ডের পূর্বশর্ত | Gradle sync সফল |
| 0.3 | `testDebugUnitTest` চালানো | ১২টি বিদ্যমান টেস্ট কখনো চালানো হয়নি | সব টেস্ট পাস (বা কারণ জানা) |
| 0.4 | এই অডিটের ৬টি পরিবর্তন (CH-01…CH-06) রিভিউ করে কমিট | পরিবর্তনগুলো কম্পাইল-যাচাই হয়নি | `git diff` রিভিউ + টেস্ট |
| 0.5 | ফিক্সগুলোর ৬টি রিগ্রেশন টেস্ট লেখা (`TEST_REPORT.md` §৭) | ভবিষ্যতে একই বাগ ফিরে আসা বন্ধ | টেস্ট লাল→সবুজ |

**ব্লকিং:** 0.1–0.2 ছাড়া বাকি সব ফেজ শুরু করা উচিত নয়।

### ফেজ ১ — নিরাপত্তা ও টাকার সুরক্ষা (২–৩ দিন)

| # | কাজ | সম্পর্কিত | গ্রহণযোগ্যতা |
|---|---|---|---|
| 1.1 | UI-তে `currentUserRole` গেট: delete/reset বাটন শুধু admin | SEC-01, BUG-07-সংলগ্ন | staff লগইনে destructive বাটন অনুপস্থিত |
| 1.2 | `firestore.rules`-এ `isAdmin()`; destructive delete শুধু admin | SEC-01, R1–R4 | emulator টেস্টে staff delete = PERMISSION_DENIED |
| 1.3 | PIN লক বাস্তবায়ন: `AppLockScreen` gate, `SHA-256(salt+pin)`, ৫ বার ভুলে cooldown | BUG-07, SEC-04 | PIN চালু থাকলে অ্যাপ খুলতে PIN চায়; ভুল PIN-এ ঢোকা যায় না |
| 1.4 | পুরনো প্লেইনটেক্সট PIN এক-বার hash migration | SEC-04 | পুরনো PIN দিয়েও লগইন হয় |
| 1.5 | `allowBackup` নীতি + `backup_rules.xml`/`data_extraction_rules.xml`-এ DB ও images বাদ | SEC-06, BUG-13 | `adb backup`-এ বিক্রয় DB যায় না |
| 1.6 | Release signing: `keystore.properties` + CI secret; debug key শুধু debug-এ | SEC-03, BUG-03 | release APK নিজস্ব key-তে সাইন |
| 1.7 | `isMinifyEnabled = true` + R8 নিয়ম যাচাই | SEC-03 | release APK চলে, সাইজ কমে |

> **নির্ভরতা:** 1.1 আগে করতে হবে, 1.2 পরে — নাহলে staff-এর কাজ ভাঙবে।

### ফেজ ২ — সিঙ্কের নির্ভরযোগ্যতা (৪–৬ দিন)

| # | কাজ | সম্পর্কিত | গ্রহণযোগ্যতা |
|---|---|---|---|
| 2.1 | সব DAO write-এ `updatedAt` bump (একটি centralized helper) | BUG-01 | যেকোনো পরিবর্তনের পর `updatedAt` বাড়ে |
| 2.2 | `syncCloud*ToLocal`-এ timestamp গার্ড: `if (cloud.updatedAt > local.updatedAt)` | BUG-01 | ২ ডিভাইস পরীক্ষায় পুরনো snapshot নতুন স্টক ফেরায় না |
| 2.3 | Tombstone/authoritative-empty: cloud-এ ডিলিট হলে local-এও প্রয়োগ | BUG-15 | ডিলিট করা রেকর্ড ফিরে আসে না |
| 2.4 | Local→cloud outbox (Room টেবিল) + retry with backoff | BUG-01 প্রভাব, §৬.১ | ফ্লাইট মোডে ১০টি বিক্রি → নেটে সবগুলো যায় |
| 2.5 | `SyncStatus` StateFlow + নেভিগেশন বারে badge + ম্যানুয়াল retry | UI-08 | ব্যর্থ sync দৃশ্যমান |
| 2.6 | Listener-এ `limit()` + delta sync (`whereGreaterThan("updatedAt")`), auth listener একত্র করা | BUG-09, §৫ | read খরচ ও cold start কমে |
| 2.7 | `safeToObject` ব্যর্থতায় `Log.w` + counter | BUG-10 | নীরব ডেটা হার বন্ধ |
| 2.8 | Expense doc-id migration script (পুরনো `exp_<date>_<amount>_<category>` → নতুন) | CH-03 | পুরনো খরচ ডুপ্লিকেট ছাড়া মাইগ্রেট |
| 2.9 | `CustomerEntity`-এ `lastPurchaseDateMillis` কলাম + migration; প্রতি-sync read বাদ | CH-04 | প্রতি কাস্টমার sync-এ extra read নেই |
| 2.10 | `exportSchema = true` + `fallbackToDestructiveMigration` সরানো + প্রতিটি version-এ migration | BUG-02 | v3→v4 আপগ্রেডে ডেটা টেকে |

> **সতর্কতা:** 2.1/2.2 একসাথে deploy করতে হবে; শুধু 2.2 দিলে সব cloud মান "পুরনো" ধরা হবে এবং কিছুই sync হবে না।

### ফেজ ৩ — অনুভূতি ও ভাষা (৫–৭ দিন)

| # | কাজ | সম্পর্কিত | গ্রহণযোগ্যতা |
|---|---|---|---|
| 3.1 | সব স্ট্রিং `res/values/strings.xml` + `values-bn`; ডিফল্ট `bn` | BUG-21, UI-01/02 | কোনো স্ক্রিনে hardcoded বাংলা/ইংরেজি নেই |
| 3.2 | টাইপোগ্রাফি: body ≥ ১২sp, বাংলা line-height, `HomeScreen`-এর ১০sp বাদ | UI-04/05 | ফন্ট স্কেল ২.০×-এ টেক্সট কাটে না |
| 3.3 | ফিক্সড `height` → `heightIn(min=)`; `imePadding()` | UI-07 | ছোট ফোনে ফর্ম ব্যবহারযোগ্য |
| 3.4 | বটম-নেভে ripple ফেরানো + হ্যাপটিক | UI-06 | ট্যাপে ফিডব্যাক |
| 3.5 | `WindowSizeClass` ভিত্তিক দুই-প্যান (Products, POS, Reports) | UI-03 | ট্যাবলেট/ল্যান্ডস্কেপে কাজ করে |
| 3.6 | Empty/loading/error স্টেট—প্রতিটি লিস্ট স্ক্রিনে skeleton + বার্তা | UI-09 | সিঙ্কের অপেক্ষায় খালি স্ক্রিন নেই |
| 3.7 | ধ্বংসাত্মক কাজে type-to-confirm + PIN | UI-09 (সম্পর্কিত) | ভুল ট্যাপে ডেটা মুছে না |
| 3.8 | `contentDescription` শুধু ইন্টারঅ্যাকটিভ আইকনে; TalkBack পরীক্ষা | UI-13 | TalkBack-এ সব বাটনের নাম শোনা যায় |
| 3.9 | মৃত `app/applet/**` ট্রি archive (ডিলিট নয়, `docs/legacy/`-এ সরানো) | BUG-08 | ভুল ফাইল এডিটের ঝুঁকি শেষ |
| 3.10 | অব্যবহৃত dependency বাদ, `kotlinx-coroutines-play-services` version ref ঠিক | BUG-27/28 | build সময়/সাইজ কমে |

### ফেজ ৪ — প্রতিযোগিতামূলক ফিচার (২–৩ সপ্তাহ)

| # | কাজ | কেন (প্রতিযোগী প্রমাণ) | গ্রহণযোগ্যতা |
|---|---|---|---|
| 4.1 | **থার্মাল রসিদ প্রিন্ট (ESC/POS, ব্লুটুথ)** | DokanSeba, myBillBook, Vyapar সবাই দেয় | ইনভয়েস স্ক্রিন → প্রিন্ট → কাগজে বিল |
| 4.2 | **ওয়ারেন্টি/RMA ওয়ার্কফ্লো** | DokanSeba, Deccan Bill | IMEI-এ ওয়ারেন্টি মেয়াদ; ক্লেইম রেকর্ড |
| 4.3 | **বাকি আদায়ে SMS/WhatsApp ডিপ-লিংক** | Hishabee (অটো), DokanSeba (SMS) | কাস্টমার লেজারে "রিমাইন্ড" বাটন |
| 4.4 | **CSV/Excel ইমপোর্ট** | DokanSeba, myBillBook | ৫০০ পণ্য এক ফাইলে ইমপোর্ট |
| 4.5 | তারিখ-রেঞ্জ রিপোর্ট + PDF/CSV export | সব প্রতিযোগী | নির্দিষ্ট তারিখে লাভ-ক্ষতি এক্সপোর্ট |
| 4.6 | পুরনো ফোন এক্সচেঞ্জ (trade-in) | Vyapar | এক্সচেঞ্জ মূল্য সহ বিক্রয় |
| 4.7 | সিঙ্ক স্ট্যাটাস ও "ডেটা কি ক্লাউডে গেছে?" ব্যাখ্যা | নিজস্ব (UI-08) | ব্যবহারকারী নিজেই বুঝতে পারে |

### ফেজ ৫ — আর্কিটেকচার ও অপারেশন (১–২ মাস)

| # | কাজ | কেন |
|---|---|---|
| 5.1 | মাল্টি-শপ (`shopId` per user) — Room + Firestore path | আজ `default_shop` একটাই (SEC-02 cross-account leak-এর মূল কারণ) |
| 5.2 | Cloud Function-এ টাকা-সংক্রান্ত invariant (server-side recompute) | SEC-09 |
| 5.3 | Rules emulator টেস্ট CI-তে; PR gate | ২৮টি টেস্ট কেউ চালায় না |
| 5.4 | Dependency ও secret scan (Dependabot/OSV) | SEC-11 |
| 5.5 | Crashlytics/Play Vitals | বর্তমানে কোনো crash রিপোর্টিং নেই |
| 5.6 | Account deletion + retention policy | Play Store policy, SEC-10 |
| 5.7 | Backup/restore পূর্ণ (local↔cloud reconciliation UI) | `allowBackup=false` করার পর দরকার |

## ২. টপ ২০ উন্নয়ন (প্রভাব ÷ পরিশ্রম অনুযায়ী ক্রমিক)

| # | উন্নয়ন | ধরন | পরিশ্রম | প্রভাব | ফেজ |
|---|---|---|---|---|---|
| ১ | Gradle wrapper + বিল্ড/টেস্ট চালু করা | পরিকাঠামো | S | ★★★★★ | ০ |
| ২ | ৬টি ফিক্সের রিগ্রেশন টেস্ট | গুণমান | S | ★★★★★ | ০ |
| ৩ | Role গেট UI + rules `isAdmin()` | নিরাপত্তা | M | ★★★★★ | ১ |
| ৪ | PIN লক সত্যিকারের করা (hash + gate) | নিরাপত্তা | M | ★★★★☆ | ১ |
| ৫ | Backup exclude (DB/images) | গোপনীয়তা | S | ★★★★☆ | ১ |
| ৬ | Release signing ঠিক করা | রিলিজ | S | ★★★★☆ | ১ |
| ৭ | `updatedAt` bump + sync timestamp গার্ড | ডেটা | M | ★★★★★ | ২ |
| ৮ | Cloud delete → local propagation (tombstone) | ডেটা | M | ★★★★☆ | ২ |
| ৯ | Outbox + retry (নির্ভরযোগ্য sync) | ডেটা | L | ★★★★★ | ২ |
| ১০ | SyncStatus badge | UX | S | ★★★★☆ | ২ |
| ১১ | Listener limit + delta sync | খরচ/কর্মক্ষমতা | M | ★★★★☆ | ২ |
| ১২ | `exportSchema` + migration শৃঙ্খলা | ডেটা | M | ★★★★☆ | ২ |
| ১৩ | সব স্ট্রিং `strings.xml`, ডিফল্ট বাংলা | UX | M | ★★★★★ | ৩ |
| ১৪ | টাইপোগ্রাফি/ফন্ট স্কেল/ফিক্সড হাইট | UX | S | ★★★★☆ | ৩ |
| ১৫ | রেসপন্সিভ দুই-প্যান | UX | M | ★★★☆☆ | ৩ |
| ১৬ | রিপ্ল + হ্যাপটিক + লোডিং/এরর স্টেট | UX | S | ★★★☆☆ | ৩ |
| ১৭ | থার্মাল রসিদ প্রিন্ট | ফিচার | M | ★★★★★ | ৪ |
| ১৮ | ওয়ারেন্টি/RMA | ফিচার | M | ★★★★☆ | ৪ |
| ১৯ | SMS/WhatsApp বাকি রিমাইন্ডার | ফিচার | S | ★★★★☆ | ৪ |
| ২০ | CSV ইমপোর্ট | ফিচার | M | ★★★☆☆ | ৪ |

## ৩. ঝুঁকি রেজিস্টার

| ঝুঁকি | সম্ভাবনা | প্রভাব | প্রশমন |
|---|---|---|---|
| 2.2 (timestamp গার্ড) ভুলভাবে deploy → কিছুই sync হয় না | মাঝারি | উচ্চ | 2.1 একসাথে; staging-এ ২ ডিভাইস টেস্ট |
| Rules কড়া করা → staff-এর কাজ বন্ধ | উচ্চ | মাঝারি | 1.1 UI গেট আগে, তারপর rules; রোলব্যাক plan |
| `allowBackup=false` → রিইনস্টলে ডেটা নেই | উচ্চ | মাঝারি | আগে সিঙ্ক নির্ভরযোগ্য করুন; UX বার্তা |
| PIN মাইগ্রেশন ভুল → ব্যবহারকারী লক আউট | কম | উচ্চ | fallback: PIN রিসেট (Google re-auth) |
| থার্মাল প্রিন্ট ডিভাইস-নির্ভর | মাঝারি | মাঝারি | PDF fallback রাখা |
| মাল্টি-শপ মাইগ্রেশন ডেটা নষ্ট করে | মাঝারি | উচ্চ | ব্যাকআপ + ধাপে ধাপে; `shopId` ডিফল্ট `default_shop` রাখা |

## ৪. সংজ্ঞা: "শেষ হয়েছে" কীভাবে বুঝবেন

- [ ] `./gradlew testDebugUnitTest` সবুজ, এবং নতুন ৬টি টেস্ট আছে
- [ ] ফ্লাইট মোডে ১০টি বিক্রি → নেটে সবগুলো cloud-এ, duplicate নেই
- [ ] ২ ডিভাইসে একসাথে বিক্রি → স্টক ঋণাত্মক হয় না, হারায় না
- [ ] staff লগইনে কোনো delete/reset বাটন নেই; API-লেভেলে deny
- [ ] অ্যাপ বন্ধ করে আবার খুললে PIN চায়
- [ ] সব স্ক্রিন বাংলায়, ফন্ট স্কেল ২.০×-এ কিছু কাটে না
- [ ] ইনভয়েস প্রিন্ট হয়
- [ ] `adb backup`-এ বিক্রয় DB যায় না

> এই আটটি বাক্স টিক পড়লে অডিটের P0/P1 সমস্যাগুলো কার্যত বন্ধ হবে; প্রতিযোগিতার তিনটি "শেষ কিলোমিটার" ঘাটতিও শেষ হবে।
