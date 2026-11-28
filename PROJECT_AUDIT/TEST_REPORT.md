# TEST_REPORT — কী যাচাই হয়েছে, কী হয়নি

> **সরাসরি কথা:** এই অডিটে **কোনো টেস্ট চালানো হয়নি, বিল্ড করা হয়নি।** পরিবেশে Java, Gradle, Android SDK, Gradle wrapper, emulator — কিছুই নেই। নিচে ঠিক কী চেষ্টা করা হয়েছে, কেন ব্যর্থ হয়েছে, কী স্ট্যাটিকভাবে যাচাই করা গেছে এবং বাকি যাচাইয়ের জন্য ঠিক কী করতে হবে — সব লেখা আছে। **কোনো "PASS" দাবি করা হচ্ছে না যেখানে টেস্ট চলে নি।**

## ১. পরিবেশ যাচাই (কমান্ড আউটপুট থেকে)

| টুল | ফলাফল | প্রভাব |
|---|---|---|
| `java` | **NOT FOUND** | Gradle/Android build অসম্ভব |
| `gradle` | **NOT FOUND** | wrapper ছাড়া বিল্ড অসম্ভব |
| `adb` | **NOT FOUND** | ডিভাইস/এমুলেটরে ইনস্টল করা যাবে না |
| `node` | **NOT FOUND** (তবে `npm` = `C:\Program Files\nodejs\npm.ps1` আছে) | `firestore.test.js` চালানো যাবে না |
| `firebase` CLI | **NOT FOUND** | Emulator Suite চালু করা যাবে না |
| `gradlew.bat` | **অনুপস্থিত** (`Test-Path` = False) | `./gradlew test` চালানো যাবে না |
| `gradle/wrapper/gradle-wrapper.jar` | **অনুপস্থিত** | wrapper নিজেও ডাউনলোড করতে পারবে না |
| `local.properties` | **অনুপস্থিত** | Android SDK path অজানা |
| `git` | **NOT FOUND** | ডিফ/কমিট যাচাই করা যায়নি |

## ২. যে কমান্ডগুলো চেষ্টা করা হয়েছে

| চেষ্টা | ফল |
|---|---|
| `./gradlew test` / `assembleDebug` | চালানো যায়নি — wrapper অনুপস্থিত (উপরের টেবিল) |
| `gradle test` | চালানো যায়নি — `gradle` PATH-এ নেই |
| `firebase emulators:exec --only firestore "npm test"` | চালানো যায়নি — `firebase` CLI ও `java` নেই |
| `git status` / `git diff` | চালানো যায়নি — `git` নেই |
| SQLite-এ স্কিমা যাচাই | ডিভাইস ডেটাবেস নেই, তাই প্রযোজ্য নয় |

> ফলাফল: **executed = 0, passed = 0, failed = 0, skipped = 0 (কারণ কোনো suite চালু হয়নি)।**

## ৩. রিপোতে থাকা টেস্ট ইনভেন্টরি (কোড পড়ে গোনা)

| ফাইল | ধরন | টেস্ট সংখ্যা | কী ঢাকে |
|---|---|---|---|
| `app/src/test/java/com/example/ExampleRobolectricTest.kt` (274 লাইন) | Robolectric + in-memory Room, `@Config(sdk = [36])` | ৪ | কনটেক্সট স্ট্রিং; `executeSale` ০-স্টক/অতিরিক্ত-স্টক প্রত্যাখ্যান; dashboard reset টাকা শূন্য করে কিন্তু স্টক রাখে; CSV export + DateTimeUtils |
| `app/src/test/java/com/example/data/firebase/FirebaseSyncRepositoryRuleTest.kt` (390 লাইন) | Firestore Emulator + rules | ৬ | ২ ডিভাইসের রিয়েল-টাইম sync; বিক্রয়+ব্যাটারি+বাংলা ক্যাটাগরি; shop profile/repairs/suppliers/expenses/services + terminal repair lock; নিজের প্রোফাইল পড়া যায়/অন্যেরটা PERMISSION_DENIED; unauthenticated decline; dashboard reset-এ sales/expenses মুছে যাওয়া |
| `app/src/test/java/com/example/base/FirestoreEmulatorTestBase.kt` (৯১ লাইন) | হেল্পার | — | emulator হোস্ট + test user sign-in |
| `app/src/test/java/com/example/data/repository/InvoiceNumberTest.kt` (নতুন) | Robolectric + in-memory Room | ২ | ২০০টি একদিনের বিক্রি → ২০০টি আলাদা invoice + ফরম্যাট; invoice দিয়ে sale lookup |
| `app/src/test/java/com/example/data/firebase/ExpenseDocIdTest.kt` (নতুন) | JVM unit | ৩ | খরচের doc id ভিন্নতা, idempotency, বাংলা category-তে বৈধতা |
| `app/src/test/java/com/example/data/firebase/CustomerLastPurchaseDateTest.kt` (নতুন) | JVM unit | ৩ | `lastPurchaseDate` precedence (sale date > cloud মান > now) |
| `app/src/test/java/com/example/data/repository/StockLedgerAndMergeTest.kt` (নতুন) | Robolectric + in-memory Room | ৮ | স্টক লেজার (initial/sale/purchase/merge) ও ডুপ্লিকেট মার্জের আচরণ |
| `app/src/test/java/com/example/ExampleUnitTest.kt` | JVM unit | ১ | সাধারণ assertion |
| `app/src/androidTest/java/com/example/ExampleInstrumentedTest.kt` | Instrumented | ১ | package name যাচাই |
| `firestore.test.js` (রুট) | Node rules test | — | Node + emulator দরকার |

**মোট সোর্স টেস্ট মেথড: ২৮ (১২ পুরনো + ১৬ নতুন)** — কিন্তু **একটিও চালানো হয়নি**, তাই সবগুলো **UNVERIFIED**।

> গুরুত্বপূর্ণ পর্যবেক্ষণ: টেস্টের মান ভালো — `executeSale`-এর stock guard এবং rules-এর cross-user isolation টেস্ট করা হয়েছে, যা এই প্রজেক্টের সবচেয়ে ঝুঁকিপূর্ণ অংশ। এই অডিটে ঠিক করা তিনটি বাগের (invoice uniqueness, expense doc id, customer lastPurchaseDate) এখন রিগ্রেশন টেস্ট আছে (§৭), তবে সেগুলোও অচালিত।

## ৪. স্ট্যাটিক যাচাই (যা সত্যিই করা গেছে)

কোড পড়ে ও ক্রস-রেফারেন্স করে যাচাই করা হয়েছে:

| # | চেক | ফলাফল |
|---|---|---|
| ১ | `LaunchedEffect` ব্যবহারের জন্য import আছে? (`MainActivity.kt#L15` → `androidx.compose.runtime.*`) | ✓ আছে |
| ২ | `SaleDao.getSaleByInvoiceNumber(inv: String): SaleWithItems?` — `suspend` | ✓ suspend, তাই suspend helper থেকে কল বৈধ |
| ৩ | `generateUniqueInvoiceNumber` শুধু suspend `executeSale`-এর ভেতরে কল হয় | ✓ |
| ৪ | `resolveExpenseDocId` দুটি জায়গায় (sync + bulk check) একই helper থেকে | ✓ `#L858` ও `MainViewModel#L1108` |
| ৫ | `syncCustomerToCloud`-এর নতুন প্যারামিটার ডিফল্টসহ → অন্য call-site ভাঙে না | ✓ (signature-এ `= null`) |
| ৬ | `docRef` ব্যবহারের আগে ঘোষিত? (`#L827` docRef → `#L832` read) | ✓ |
| ৭ | `await()` import আগে থেকেই আছে (অন্য sync ফাংশনে ব্যবহৃত) | ✓ |
| ৮ | `FirestoreErrorHandler`-এ `providerId` ফিল্ড rules/কোডে অপ্রয়োজনীয় নয় | ✓ শুধু লগ |
| ৯ | নতুন helper-এর নাম সংঘাত নেই | ✓ grep-এ একটিই সংজ্ঞা |
| ১০ | বাংলা/স্পেসিফিক স্ট্রিং এডিটে ফাইল করাপ্ট হয়নি | ✓ সব `.md`-এ অ-বাংলা স্ক্রিপ্ট স্ক্যান (Cyrillic/Arabic/Thai/CJK) = ০ ম্যাচ |

> **সীমা:** স্ট্যাটিক যাচাই কম্পাইলেশন প্রমাণ নয়। Kotlin-এর type inference, overload resolution, KSP/Room processing — এগুলো শুধু বিল্ডই নিশ্চিত করতে পারে।

## ৫. UNVERIFIED তালিকা (স্পষ্ট করে)

- [ ] অ্যাপ কম্পাইল হয় কি না (`assembleDebug`) — নতুন কোড সহ
- [ ] ২৮টি বাগের কোনোটিই রানটাইমে reproduce হয়নি (BUG-04-এর probability হিসাব তত্ত্বভিত্তিক)
- [ ] `firestore.rules` emulator-এ পাস করে কি না (আগের টেস্ট আছে, চালানো হয়নি)
- [ ] প্রস্তাবিত rules প্যাচ (`isAdmin()`) deploy-যোগ্য কি না
- [ ] PIN লক ও role gate — শুধু প্রস্তাব, কোড নেই (backup excludes CH-11-এ যোগ হয়েছে, তবু চালিয়ে দেখা হয়নি)
- [ ] Firestore `get()` + `runCatching` আচরণ অফলাইনে (CH-04) — বাস্তব নেটওয়ার্ক ছাড়া প্রমাণ হয়নি
- [ ] UI রেন্ডারিং, কনট্রাস্ট, ফন্ট স্কেল — কোনো স্ক্রিনশট নেই
- [ ] `app/applet/**` মৃত ট্রি সত্যিই compile-এ বাদ পড়ে কি না (Gradle include-এ নেই, তাই তত্ত্বগতভাবে বাদ)

## ৬. ম্যানুয়াল রিগ্রেশন প্ল্যান (কেউ ডিভাইসে চালালে এই ক্রমে)

| ধাপ | কাজ | প্রত্যাশিত |
|---|---|---|
| R-01 | পণ্য যোগ (স্টক ৫), POS-এ ১টি বিক্রি | stock ৪, ইনভয়েস দেখায়, dashboard বিক্রি বাড়ে |
| R-02 | ফ্লাইট মোডে ৩টি বিক্রি → নেট চালু | তিনটিই cloud-এ যায়, duplicate invoice নেই |
| R-03 | একই দিনে একই টাকার ২টি খরচ যোগ | cloud-এ ২টি আলাদা ডকুমেন্ট |
| R-04 | কাস্টমারের বাকি পরিশোধ → অন্য ডিভাইসে দেখুন | `lastPurchaseDate` অপরিবর্তিত, due কমেছে |
| R-05 | ইনভয়েস স্ক্রিনে সরাসরি ফিরে যাওয়ার পর HOME | ANR/crash নেই, পুনরায় লুপ হয় না |
| R-06 | স্টক ০ পণ্য বিক্রির চেষ্টা | ব্লক হয়, স্পষ্ট বার্তা |
| R-07 | লগআউট → অন্য Google account | (বর্তমানে দুর্বল — SEC-02) আগের ডেটা দেখা যাবে, এটি প্রত্যাশিত *নয়* |
| R-08 | ফন্ট স্কেল ২.০× সেট করে Add Product | বাটনের টেক্সট কাটে কি না দেখুন (UI-07) |
| R-09 | ট্যাবলেট/ল্যান্ডস্কেপে POS | লেআউট ব্যবহারযোগ্য কি না (UI-03) |
| R-10 | লগইন ছাড়া Launch | `AuthGateScreen` আসে, ডেটা দেখা যায় না |
| R-11 | একই নাম/ব্র্যান্ড/মডেলের পণ্য দ্বিতীয়বার যোগ করুন | "একই পণ্য আগেই আছে" ডায়ালগ আসে; "স্টক যোগ করুন" চাপলে নতুন row তৈরি হয় না, স্টক বাড়ে — শেষে Stock Movement History-তে `Stock Merge` রো দেখা যায় |
| R-12 | ১টি বিক্রি + ১টি ক্রয় করার পর Stock Movement History খুলুন | `Sale` (নোটে invoice) ও `Purchase` (নোটে purchase invoice) — দুটোই `আগে → পরে` সহ দেখা যায়; সার্চ ও ফিল্টার কাজ করে |

## ৭. এই অডিটের ফিক্সগুলোর জন্য যোগ করা টেস্ট

নিচের টেস্টগুলো এখন কোডে **লেখা হয়েছে, কিন্তু চালানো হয়নি** (এই পরিবেশে JDK/Gradle wrapper নেই — §১ দেখুন)। মোট ৪টি নতুন ফাইল, ১৬টি মেথড; আগের ১২-এর সাথে মিলিয়ে suite-এ এখন ২৮টি মেথড।

| # | ফাইল | মেথড | যাচাই করে |
|---|---|---|---|
| 1 | `app/src/test/java/com/example/data/repository/InvoiceNumberTest.kt` | `200 same-day sales produce 200 distinct invoice numbers` | একই দিনে ২০০টি `executeSale` → ২০০টি আলাদা invoice, ফরম্যাট `INV-yyMMdd-NNNNNN(N)`, কোনো exception নেই |
| 2 | একই ফাইল | `a stored sale can be looked up by its generated invoice number` | invoice নম্বরই Firestore doc id — lookup কাজ করে, item সংরক্ষিত |
| 3 | `app/src/test/java/com/example/data/firebase/ExpenseDocIdTest.kt` | ৩টি মেথড | একই date/amount/category + ভিন্ন local id → ভিন্ন doc id; একই row → একই doc id; বাংলা category-তেও বৈধ Firestore id |
| 4 | `app/src/test/java/com/example/data/firebase/CustomerLastPurchaseDateTest.kt` | ৩টি মেথড | sale date > cloud-এ থাকা মান > now precedence |
| 5 | `firestore.test.js` (আগেই ছিল) | — | staff role-এ delete deny — **প্যাচ deploy করার পর** emulator-এ চালাতে হবে |
| 6 | `app/src/test/java/com/example/ExampleRobolectricTest.kt` (আগেই ছিল) | `executeSale rejects 0-stock product and over-stock sale` | নতুন invoice helper যোগ করার পরেও stock-guard অপরিবর্তিত |
| 7 | `app/src/test/java/com/example/data/repository/StockLedgerAndMergeTest.kt` | ৮টি মেথড | স্টক সহ পণ্য যোগ → ১টি `Initial Stock` মুভমেন্ট; স্টক ০ হলে কোনো মুভমেন্ট নেই; বিক্রয়ে `Sale` মুভমেন্ট (নোটে invoice, ৫→৩, −২); ক্রয়ে `Purchase` মুভমেন্ট (০→৪); মার্জে একই `id`, স্টক ২→৫, `totalPurchasedQty` ৫, নোটে সাপ্লায়ার ও `Stock Merged` অডিট; পরপর দুই মার্জে পণ্য একটি-ই থাকে; অস্তিত্বহীন পণ্যে মার্জ ব্যর্থ হয়ে লেজার অপরিবর্তিত; ডুপ্লিকেট lookup case-insensitive ও শুধু দেওয়া ফিল্ড তুলনা করে |

**যা এখনো টেস্ট করা হয়নি:**
- CH-01 navigation fallback — `compose-ui-test-junit4` dependency নেই; build verify ছাড়া নতুন dependency যোগ করা হয়নি। ম্যানুয়াল ধাপ R-05 দিয়ে যাচাই করুন।
- CH-09 (স্টক লেজার + ডুপ্লিকেট মার্জ) — `StockLedgerAndMergeTest`-এ ৮টি মেথড লেখা হয়েছে, কিন্তু **চালানো হয়নি**; ম্যানুয়াল ধাপ R-11 ও R-12 দিয়ে UI-স্তরও যাচাই করুন।
- `InvoiceNumberTest` random tail-এর কারণে ২৫-রিট্রাই fallback পথ deterministically ট্রিগার করতে পারে না।

## ৮. কীভাবে নিজে চালাবেন (ব্লকিং বিষয়গুলো আগে ঠিক করে)

```powershell
# ১) wrapper ফিরিয়ে আনুন (একবার)
gradle wrapper --gradle-version <gradle-wrapper.properties-এ লেখা ভার্সন>

# ২) local.properties / SDK
"C:\path\to\Android\Sdk" | Set-Content local.properties   # অথবা Android Studio দিয়ে খুলুন

# ৩) ইউনিট + Robolectric টেস্ট
.\gradlew.bat testDebugUnitTest

# ৪) Firestore rules টেস্ট (Java + firebase-tools দরকার)
npm install
npx firebase emulators:exec --only firestore "npm test"

# ৫) APK
.\gradlew.bat assembleDebug
```

## ৯. সারসংক্ষেপ সারণি

| মেট্রিক | মান |
|---|---|
| টেস্ট suite চালু হয়েছে | ০ |
| পাস | — (দাবি করা হয় না) |
| স্ট্যাটিক যাচাই (চেকলিস্ট) | ১০টি চেক, ১০টি ✓ |
| UNVERIFIED আইটেম | ৯ শ্রেণি |
| রিপোতে বিদ্যমান টেস্ট মেথড | ২০ (সব UNVERIFIED) |
| নতুন লেখা টেস্ট | ৮টি মেথড / ৩টি ফাইল |
| ম্যানুয়াল রিগ্রেশন ধাপ | ১০ |

> **সততার নোট:** এই রিপোর্টে কোনো "সব টেস্ট পাস" দাবি নেই। কেউ যদি এই পরিবর্তনগুলো merge করার আগে একটি সংখ্যা চান, সেটি হবে: **০টি টেস্ট চালানো হয়েছে, ২০টি টেস্ট বিদ্যমান (তার মধ্যে ৮টি এই অডিটে লেখা) কিন্তু অচালিত** — ঝুঁকিটি গ্রহণ করার আগে §৮ অনুযায়ী বিল্ড চালানো উচিত।
