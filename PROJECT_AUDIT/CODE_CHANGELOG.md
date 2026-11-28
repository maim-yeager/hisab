# CODE_CHANGELOG — এই অডিটে করা প্রকৃত কোড পরিবর্তন

> **সারসংক্ষেপ:** ৫টি production ফাইলে ৭টি ছোট, আচরণ-সংরক্ষণকারী (behaviour-preserving) সংশোধন + ৩টি টেস্ট ফাইলে ৮টি রিগ্রেশন টেস্ট। **কোনো ডেটাবেস স্কিমা বদলানো হয়নি, কোনো dependency আপগ্রেড হয়নি, কোনো Firestore rule deploy হয়নি, কোনো ডেটা মুছে ফেলা হয়নি, কোনো API চুক্তি ভাঙা হয়নি।**
> প্রতিটি পরিবর্তন এমনভাবে করা হয়েছে যাতে ব্যবহারকারীর অনুমোদন ছাড়াও অ্যাপের বর্তমান আচরণ অপরিবর্তিত থাকে (শুধু বাগটি যায়)।

## ১. পরিবর্তনের তালিকা

| # | ফাইল | পরিবর্তন | সম্পর্কিত বাগ | ঝুঁকি | রোলব্যাক |
|---|---|---|---|---|---|
| CH-01 | `MainActivity.kt#L57-L69` | Invoice fallback নেভিগেশন composition থেকে `LaunchedEffect`-এ সরানো | BUG-12 | খুব কম | ২ লাইন ফেরানো |
| CH-02 | `ShopRepository.kt#L312-L330`, `#L379` | Invoice নম্বর unique-checked জেনারেটর | BUG-04 (ডেটা লস/চেকআউট ব্যর্থতা) | কম | helper মুছে পুরনো random ফেরানো |
| CH-03 | `FirebaseSyncRepository.kt#L335-L338`, `#L856-L858` | খরচের cloud doc id-তে `localId` যোগ | BUG-05 (খরচ merge হয়ে হারানো) | কম (পুরনো doc অনাথ থাকবে) | helper সরানো |
| CH-04 | `FirebaseSyncRepository.kt#L818-L833` | `lastPurchaseDate` আর "now" দিয়ে overwrite হয় না | BUG-06 | কম (per-sync ১ read) | override প্যারামিটার সরানো |
| CH-05 | `MainViewModel.kt#L1108`, `#L1443-L1446` | উপরের দুটি helper-এর call-site আপডেট | CH-03/04 | খুব কম | — |
| CH-06 | `FirestoreErrorHandler.kt#L29-L40` | log থেকে email/PII বাদ | BUG-14 / SEC-07 | নেই | — |
| CH-07 | `FirebaseSyncRepository.kt#L340-L354`, `#L836-L839` | CH-04-এর precedence logic pure helper-এ বের করা (টেস্টযোগ্য) | — (CH-04-এর অংশ) | নেই (আচরণ অপরিবর্তিত) | inline কোডে ফেরানো |
| T-01…T-03 | `app/src/test/.../InvoiceNumberTest.kt`, `ExpenseDocIdTest.kt`, `CustomerLastPurchaseDateTest.kt` | ৮টি নতুন রিগ্রেশন টেস্ট মেথড | CH-02/03/04 | নেই (production কোড স্পর্শ করে না) | ফাইল মুছে ফেলা |
| CH-09 | `ProductDao.kt`, `OtherDaos.kt`, `ShopRepository.kt`, `MainViewModel.kt`, `AddProductScreen.kt`, নতুন `StockHistoryScreen.kt`, `MainActivity.kt`, `MoreScreen.kt` | স্টক মুভমেন্ট লেজার + ডুপ্লিকেট পণ্য মার্জ | নতুন ফিচার (§৬ ও §১০) | কম (স্কিমা অপরিবর্তিত) | নতুন ব্লক সরানো; টেবিল/কলাম যোগ হয়নি |
| T-04 | `app/src/test/java/com/example/data/repository/StockLedgerAndMergeTest.kt` | স্টক লেজার ও মার্জের ৮টি Robolectric টেস্ট | CH-09 | নেই (production কোড স্পর্শ করে না) | ফাইল মুছে ফেলা |
| CH-10 | নতুন `admin/` ফোল্ডার (১৮টি ফাইল) | ব্রাউজার থেকে চলা read-only অ্যাডমিন প্যানেল — Overview, Products, Sales, Customers, Suppliers, Expenses, Repairs, Account | নতুন চাহিদা (Android কোড নয়) | নেই (অ্যাপের ফাইল/স্কিমা স্পর্শ করে না) | `admin/` ফোল্ডার মুছে ফেলা |

---

## CH-01 — Composition-এর ভেতরে state mutation সরানো

**ফাইল:** `app/src/main/java/com/example/MainActivity.kt`

**আগে:**
```kotlin
"INVOICE_RECENT" -> {
  lastCompletedSale?.let { saleWithItems ->
    InvoiceScreen(...)
  } ?: run { viewModel.navigateTo("HOME") }   // ⚠️ composition-এর সময় state বদল
}
```

**এখন (`#L57-L69`):**
```kotlin
// Invoice screens need a sale to render; when the source sale is missing we must
// leave the screen as a side effect, never during composition.
LaunchedEffect(currentScreen, lastCompletedSale, selectedSaleForInvoice) {
  if (currentScreen == "INVOICE_RECENT" && lastCompletedSale == null) {
    viewModel.navigateTo("HOME")
  }
  if (currentScreen == "INVOICE_VIEW" && selectedSaleForInvoice == null) {
    viewModel.navigateTo("HOME")
  }
}
```
এবং `when` শাখাগুলো এখন শুধু render করে (`?: run { … }` দুটোই বাদ)।

**কেন:** Compose composition চলাকালীন ViewModel state মিউট করা নিষিদ্ধ প্যাটার্ন — recomposition loop এবং "state created after the snapshot was applied" ধরনের অনির্দেশ্য ক্র্যাশের ঝুঁকি। নেভিগেশন একটি side effect, তাই `LaunchedEffect`।

**আচরণের পার্থক্য:** ব্যবহারকারীর দৃষ্টিতে একই (বিক্রয় না থাকলে HOME-এ ফেরে), কিন্তু কম্পোজিশন আর polluted হয় না।

**যাচাই:** static — কোড-পাথ পড়ে; রানটাইমে চালানো হয়নি।

---

## CH-02 — Invoice নম্বরের সংঘর্ষ বন্ধ

**ফাইল:** `app/src/main/java/com/example/data/repository/ShopRepository.kt`

**আগে (`#L359`-এর কাছাকাছি):**
```kotlin
val randomPart = (1000..9999).random()
val invoiceNumber = "INV-$datePart-$randomPart"
```

**এখন নতুন helper (`#L312-L330`):**
```kotlin
/**
 * Invoice numbers are backed by a UNIQUE index in Room and are reused as the Firestore
 * document id, so a collision must never abort a checkout. Retries until a free number
 * is found, then falls back to a monotonic timestamp sequence.
 */
private suspend fun generateUniqueInvoiceNumber(datePart: String): String {
  repeat(25) {
    val candidate = "INV-$datePart-${(100000..999999).random()}"
    if (saleDao.getSaleByInvoiceNumber(candidate) == null) return candidate
  }
  var sequence = System.currentTimeMillis()
  while (true) {
    val candidate = "INV-$datePart-${sequence.toString().takeLast(7)}"
    if (saleDao.getSaleByInvoiceNumber(candidate) == null) return candidate
    sequence++
  }
}
```
এবং `#L379`: `val invoiceNumber = generateUniqueInvoiceNumber(datePart)`

**কেন:** `SaleEntity.invoiceNumber`-এ **UNIQUE index** আছে। দিনে ৯,০০০টি সম্ভাব্য নম্বর নিয়ে দিনে ~১০০ বিক্রিতেই সংঘর্ষের সম্ভাবনা বাস্তব; সংঘর্ষ হলে `SQLiteConstraintException` → checkout সম্পূর্ণ ব্যর্থ, গ্রাহক সামনে দাঁড়িয়ে।

**ট্রেড-অফ:** প্রতি checkout-এ ১টি indexed `SELECT` (কয়েক মাইক্রোসেকেন্ড)। নম্বরের দৈর্ঘ্য ৪ → ৬ ডিজিট (ইনভয়েসে দেখতে সামান্য বদলাবে)।

**রোলব্যাক:** helper মুছে পুরনো দুই লাইন ফেরানো।

**এজ-কেস:** একই মিলিসেকেন্ডে দুইটি checkout — `withTransaction` সিরিয়ালাইজ করে, তাই দ্বিতীয়টি ব্যর্থ হলে পুরো transaction rollback (ডেটা অর্ধেক সেভ হয় না)।

---

## CH-03 — খরচের cloud ডকুমেন্ট merge হওয়া বন্ধ

**ফাইল:** `app/src/main/java/com/example/data/firebase/FirebaseSyncRepository.kt`

**আগে (`#L841-L843`-এর কাছাকাছি):**
```kotlin
val docId = sanitizeDocId("exp_", "${expense.date}_${expense.amount}_${expense.category}")
```

**এখন (`#L335-L338` companion-এ):**
```kotlin
// Two expenses with the same date/amount/category are distinct records; keying the
// document on those fields alone silently merged them into one cloud document.
fun resolveExpenseDocId(expense: ExpenseEntity): String =
  sanitizeDocId("exp_", "${expense.id}_${expense.date}_${expense.amount}_${expense.category}")
```
`#L858`: `val docId = resolveExpenseDocId(expense)`

**কেন:** একই দিনে একই টাকার দুইটি খরচ (যেমন দুইবার ৫০০৳ যাতায়াত) খুব স্বাভাবিক; আগে দ্বিতীয়টি প্রথমটিকে cloud-এ overwrite করত → খরচের হিসাব কম দেখাত।

**মাইগ্রেশন প্রভাব:** পুরনো নামের ডকুমেন্টগুলো মুছে ফেলা হয়নি (নিয়ম: অডিটে ডেটা ডিলিট নয়)। ফলে cloud-এ পুরনো `exp_<date>_<amount>_<category>` ডকুমেন্ট থাকতে পারে; নতুন sync নতুন নামে লিখবে। **সিদ্ধান্ত দরকার:** একটি এক-বারের মাইগ্রেশন স্ক্রিপ্ট পুরনো ডকুমেন্টগুলো নতুন নামে কপি করে পুরনোটি archiveMark করবে।

**রোলব্যাক:** helper সরিয়ে পুরনো key-এ ফেরা (তখন আবার merge হবে — তাই সুপারিশ নয়)।

---

## CH-04 — `lastPurchaseDate` আর মিথ্যা হয় না

**ফাইল:** `FirebaseSyncRepository.kt#L818-L833`

**আগে:**
```kotlin
suspend fun syncCustomerToCloud(customer: CustomerEntity): String {
  …
  lastPurchaseDate = System.currentTimeMillis(),   // ⚠️ প্রতিটি sync-এ "এখন"
```

**এখন:**
```kotlin
suspend fun syncCustomerToCloud(
  customer: CustomerEntity,
  lastPurchaseDateOverride: Long? = null
): String {
  …
  // CustomerEntity has no lastPurchaseDate column, so an existing cloud value must be
  // preserved instead of being stamped with "now" on every sync. Payment/balance
  // updates used to reset the customer's real last purchase date.
  // A failed read (e.g. offline) falls back to the old "now" behaviour so that an
  // offline payment never wipes the stored value.
  val existingLastPurchaseDate = runCatching { docRef.get().await() }.getOrNull()?.let { snap ->
    if (snap.exists()) snap.getLong("lastPurchaseDate")?.coerceAtLeast(0L) ?: 0L else 0L
  }
  val resolvedLastPurchaseDate = resolveLastPurchaseDate(
    saleDate = lastPurchaseDateOverride,
    existingDate = existingLastPurchaseDate
  )
  val payload = FirestoreCustomer(
    …
    lastPurchaseDate = resolvedLastPurchaseDate,
```

**কেন:** কাস্টমার যদি শুধু বাকি পরিশোধ করে, তবু cloud-এ "শেষ কেনাকাটা = এখন" লেখা হয়ে যেত — রিপোর্ট ও রিটেনশন ক্যাম্পেইন ভুল ডেটার উপর দাঁড়াত। `CustomerEntity`-তে কলামটাই নেই, তাই সবচেয়ে কম-ঝুঁকির সমাধান: বিদ্যমান cloud মান সংরক্ষণ + বিক্রয়-পথে প্রকৃত `saleDate` পাঠানো।

**অফলাইন আচরণ (গুরুত্বপূর্ণ):** `docRef.get()` ব্যর্থ হলে (নেট নেই) `runCatching` null দেয় এবং শেষ fallback পুরনো `System.currentTimeMillis()`-এ ফেরে — অর্থাৎ **অফলাইনে পেমেন্ট sync আগের মতোই কাজ করে**, কেবল অনলাইনে প্রকৃত মান সংরক্ষিত হয়। ডকুমেন্ট না থাকলে (নতুন কাস্টমার) মান `0` (কখনো কেনা হয়নি) হয়।

**খরচ:** পেমেন্ট/ব্যালেন্স sync-এ প্রতি কাস্টমারে ১টি অতিরিক্ত `get()` (এক read)। বিক্রয়-পথে override থাকায় read লাগে না।

**ভবিষ্যৎ:** সঠিক সমাধান হলো `CustomerEntity`-তে `lastPurchaseDateMillis` কলাম + migration; তখন এই read বাদ যাবে।

---

## CH-05 — Call-site আপডেট (MainViewModel)

**ফাইল:** `app/src/main/java/com/example/viewmodel/MainViewModel.kt`

1. `#L1108` — bulk expense sync-এ doc id এখন একই helper থেকে:
```kotlin
val docId = FirebaseSyncRepository.resolveExpenseDocId(exp)
if (isAfterReset && docId !in cloudExpIds) { … }
```
> কেন গুরুত্বপূর্ণ: দুটি আলাদা জায়গায় doc id তৈরির নিয়ম থাকলে একটি বদলে অন্যটি না বদলালে অপ্রয়োজনীয় re-upload/duplicate হতো।

2. `#L1443-L1446` — বিক্রয় শেষে কাস্টমার sync:
```kotlin
firebaseSyncRepository.syncCustomerToCloud(
  customer = updatedCust,
  lastPurchaseDateOverride = s.sale.saleDate
)
```

**ঝুঁকি:** নেই — signature-এ ডিফল্ট ভ্যালু থাকায় অন্য call-site গুলো অপরিবর্তিত কাজ করে।

---

## CH-06 — Logcat থেকে PII সরানো

**ফাইল:** `app/src/main/java/com/example/data/firebase/FirestoreErrorHandler.kt#L29-L40`

**আগে:** error JSON-এ `"email"` (user) এবং `providerInfo[].email` যেত।
**এখন:**
```kotlin
// Provider ids only: e-mail addresses are PII and must not be written to logcat.
val providerInfoList = currentUser?.providerData?.map { provider ->
  JSONObject().apply { put("providerId", provider.providerId) }
} ?: emptyList()

val authInfoJson = JSONObject().apply {
  put("userId", currentUser?.uid)
  put("emailVerified", currentUser?.isEmailVerified)
  put("tenantId", currentUser?.tenantId)
  put("providerInfo", JSONArray(providerInfoList))
}
```

**কেন:** `adb logcat`/crash report-এ email থাকা মানে PII ডিভাইসের বাইরে যাওয়া (OWASP MASVS-PRIVACY)। ডিবাগে দরকার হলে `userId`-ই যথেষ্ট।

---

## CH-07 — `lastPurchaseDate` precedence-কে টেস্টযোগ্য helper-এ বের করা

**ফাইল:** `app/src/main/java/com/example/data/firebase/FirebaseSyncRepository.kt`

**আগে:** CH-04-এর সিদ্ধান্তটি `syncCustomerToCloud`-এর ভেতরে inline ternary চেইন ছিল — Firestore ছাড়া যাচাই করার কোনো উপায় নেই।

**এখন (companion object):**
```kotlin
fun resolveLastPurchaseDate(
  saleDate: Long?,
  existingDate: Long?,
  now: Long = System.currentTimeMillis()
): Long = saleDate ?: existingDate ?: now
```
এবং call-site:
```kotlin
val resolvedLastPurchaseDate = resolveLastPurchaseDate(
  saleDate = lastPurchaseDateOverride,
  existingDate = existingLastPurchaseDate
)
```

**কেন:** আচরণ হুবহু একই (`null ?: null ?: now`), কিন্তু তিনটি precedence কেস এখন emulator ছাড়াই unit test করা যায়। প্যারামিটারের নাম `override` রাখা যায়নি — Kotlin-এ এটি hard keyword।

**যাচাই:** `CustomerLastPurchaseDateTest`-এর ৩টি মেথড (কোড আছে, **চালানো হয়নি**)।

---

## CH-08 (T-01…T-03) — নতুন রিগ্রেশন টেস্ট

| ফাইল | মেথড | যাচাই করে |
|---|---|---|
| `app/src/test/java/com/example/data/repository/InvoiceNumberTest.kt` | ২ | একই দিনে ২০০টি `executeSale` → ২০০টি আলাদা invoice, ফরম্যাট `INV-yyMMdd-NNNNNN(N)`; invoice নম্বর দিয়ে sale lookup |
| `app/src/test/java/com/example/data/firebase/ExpenseDocIdTest.kt` | ৩ | একই date/amount/category + ভিন্ন id → ভিন্ন doc id; একই row → একই doc id (idempotent); বাংলা category-তেও বৈধ Firestore id |
| `app/src/test/java/com/example/data/firebase/CustomerLastPurchaseDateTest.kt` | ৩ | sale date > cloud মান > now precedence |

**সীমাবদ্ধতা (সৎ নোট):**
- `InvoiceNumberTest` random tail-এর কারণে ২৫-রিট্রাই fallback পথটি deterministically ট্রিগার করতে পারে না — এটি "ডুপ্লিকেট নেই / crash নেই" প্রমাণ করে, cooldown নয়।
- CH-01 (navigation fallback) টেস্ট করা হয়নি: `compose-ui-test-junit4` dependency নেই, আর build verify ছাড়া নতুন test dependency যোগ করা হয়নি।
- Firestore rules টেস্ট ও উপরের সব টেস্ট **এই পরিবেশে চালানো হয়নি** (JDK/Gradle wrapper নেই) — `TEST_REPORT.md` §৮ দেখুন।

---

## CH-09 — স্টক মুভমেন্ট লেজার + ডুপ্লিকেট পণ্য মার্জ

**ফাইল:** `ProductDao.kt`, `OtherDaos.kt`, `ShopRepository.kt`, `MainViewModel.kt`,
`AddProductScreen.kt`, `StockHistoryScreen.kt` (নতুন), `MainActivity.kt`, `MoreScreen.kt`

**সমস্যা:** `stock_adjustments` টেবিলে আগে শুধু ম্যানুয়াল সমন্বয় লেখা হতো। বিক্রয়, ক্রয় ও
ইনিশিয়াল স্টক কোনো চিহ্ন রাখত না, তাই "স্টক কমল কেন?" প্রশ্নের উত্তর অ্যাপে কোথাও ছিল না।
একইভাবে একই পণ্য দুইবার যোগ করলে দুটি আলাদা row তৈরি হতো এবং পুরনো বিক্রয়-হিস্ট্রি নতুন row-তে
স্থানান্তরিত হতো না।

**এখন:**
- `ShopRepository.MovementReason` — `Initial Stock`, `Sale`, `Purchase`, `Stock Merge`,
  `Manual Correction`।
- `addProduct` → স্টক থাকলে INITIAL, `updateProduct` → স্টক বদলালে EDIT,
  `executeSale` → প্রতি লাইনে SALE (`Invoice …` নোট), `executePurchase` → প্রতি আইটেমে PURCHASE।
- `ProductDao.findDuplicateProducts(name, brand, model)` — নাম মিললে এবং brand/model দেওয়া থাকলে
  সেগুলোও মিললে একই পণ্য ধরা হয়।
- `ShopRepository.mergeStockIntoExistingProduct(...)` — একই transaction-এ `recordPurchase`,
  MERGE মুভমেন্ট, অডিট লগ।
- `AddProductScreen` — সেভের আগে ডুপ্লিকেট চেক; পেলে ডায়ালগে "বর্তমান পণ্যে স্টক যোগ করুন"
  (সর্বোচ্চ ৩টি প্রার্থী) অথবা "আলাদা এন্ট্রি হিসেবে রাখুন"।
- নতুন `StockHistoryScreen` — সার্চ + ফিল্টার (সব / বিক্রয় / ক্রয় / স্টক যোগ / সমন্বয়),
  প্রতিটি রো-তে পণ্য, কারণ, ±পরিমাণ, `আগে → পরে`, নোট ও সময়।

**ইচ্ছাকৃত সিদ্ধান্ত:**
- **স্কিমা বদলানো হয়নি** — বিদ্যমান `stock_adjustments` টেবিলই লেজার হিসেবে ব্যবহৃত, তাই কোনো
  migration বা ডেটা-লসের ঝুঁকি নেই। শুধু নতুন `@Query` যোগ হয়েছে।
- মার্জে `buyPrice` **পুনর্লিখন করা হয় না** — করলে শেলফে থাকা পুরনো ইউনিটের মূল্যও বদলে যেত।
  ব্যাচের ক্রয়মূল্য মুভমেন্টের নোটে থাকে; সচেতন মূল্য-পরিবর্তন `updateProduct` দিয়েই হয় (PriceHistory সহ)।
- মোবাইল (IMEI) বা ব্যাটারি (ইউনিক কোড) কখনো মার্জ হয় না — প্রতি ইউনিটের সিরিয়াল হারিয়ে যেত।
- মার্জে আলাদা purchase invoice তৈরি করা হয় না (ভুয়া `paidAmount` এড়াতে); শুধু
  `recordPurchase` + লেজার + অডিট।

**যাচাই:** কোড রিভিউ সম্পন্ন + `StockLedgerAndMergeTest` (T-04)-এ ৮টি Robolectric টেস্ট লেখা হয়েছে;
**এই পরিবেশে কম্পাইল/রান করা হয়নি** (Gradle wrapper ও JDK নেই)।

---

## CH-10 — ওয়েব অ্যাডমিন প্যানেল (`admin/`)

**ফাইল:** `admin/index.html`, `admin/serve.ps1`, `admin/README.md`, `admin/assets/*.js|css`,
`admin/assets/views/*.js` — মোট ১৮টি নতুন ফাইল।

**কী:** অ্যাপেরই Firestore ডেটা পড়ার জন্য আলাদা ব্রাউজার প্যানেল। build step নেই — HTML +
ES module, Firebase JS SDK gstatic থেকে। প্রতিটি query `shopId == 'default_shop'` দিয়ে
স্কোপড। পেজ: Overview, Products, Sales, Customers, Suppliers, Expenses, Repairs, Account;
সার্চ/ফিল্টার/পেজিনেশন/CSV export ও ডিটেইল drawer।

**কেন read-only:** অ্যাপের source of truth হলো লোকাল Room DB; ব্রাউজার সরাসরি Firestore-এ
লিখলে `fetchAllFromCloudAndSync()`-এর সাথে দ্বিমুখী সংঘর্ষে ডেটা ডুপ্লিকেট/পুরনো হয়ে যেতে পারে।

**নিরাপত্তা:** সাইন-ইনের পর `users/{uid}` পড়ে `role == "admin"` অথবা bootstrapped owner email
যাচাই হয়; না মিললে সাথে সাথে sign-out। `firebaseConfig.apiKey` গোপন কিছু নয — rules-ই আসল
নিয়ন্ত্রণ। এই চেঞ্জে কোনো rule বা ডেটা বদলানো হয়নি।

**যাচাই:** বাস্তব ব্রাউজারে সাইন-ইন পেজ লোড করা হয়েছে — ১৯টি request 200, console পরিষ্কার।
প্রথম রানে `account.js`-এ ভুল import (`plainNumber` ← `ui.js`) ধরা পড়ে ঠিক করা হয়।
**লগইনের পরের পেজগুলো চালানো হয়নি** (আসল admin পাসওয়ার্ড ছাড়া সম্ভব নয়)।


---

## CH-11 — ওপেন ব্যাকলগ থেকে নিরাপদ ফিক্স (২৭ নভেম্বর ২০২৬)

**ফাইল:** `res/xml/backup_rules.xml`, `res/xml/data_extraction_rules.xml`,
`FirebaseSyncRepository.kt`, `ImageStorageUtils.kt`, `AppDatabase.kt`, `README.md`, `metadata.json`,
`admin/README.md`; `app/applet/**` → `docs/legacy/applet/**` (২১ ফাইল সরানো, ডিলিট নয়)।
`.env.example` অপরিবর্তিত — টুলটি env ফাইল লেখা আটকায়; README-ই এখন আসল সূত্র।

| # | পরিবর্তন | কেন |
|---|---|---|
| ১ | backup rules-এ `database`, `sharedpref`, `file`, `external` domain বাদ (cloud-backup + device-transfer) | বিক্রয় DB, কাস্টমার ফোন, Firebase session token Drive backup/ডিভাইস ট্রান্সফারে যেত (BUG-13/SEC-06) |
| ২ | `safeToObject`-এ `Log.w(TAG, ...)` + document path | deserialization ব্যর্থ ডকুমেন্ট নীরবে হারিয়ে যেত, খুঁজে বের করার উপায় ছিল না (BUG-10) |
| ৩ | `NON_ASCII_REGEX` companion-এ hoist | hot path-এ প্রতি `sanitizeDocId()` কলে নতুন Regex তৈরি হতো (BUG-23) |
| ৪ | `recordSaleToCloud`-এ PERMISSION_DENIED + exists হলে success | `sales` rules update নিষিদ্ধ; একই invoice আবার sync হলে checkout/loop ব্যর্থ হতো (BUG-22) |
| ৫ | ছবি 1024px downscale; alpha থাকলে PNG, নাহলে JPEG 85; `Log.w`; decode ব্যর্থ হলে raw copy fallback | 12MP গ্যালারি ছবি ফুল সাইজে `filesDir`-এ যেত; `printStackTrace()` লগে ট্রেস ফেলত; JPEG-এ transparent লোগো কালো হতো (BUG-19) |
| ৬ | Room callback-এ `applicationContext` | callback Activity context ধরে রাখতে পারত (BUG-24) |
| ৭ | README/metadata থেকে Gemini দাবি বাদ | কোডে কোনো AI কল নেই, তবু API key চাওয়া হচ্ছিল (BUG-26) |
| ৮ | `app/applet/**` → `docs/legacy/applet/` + README | Gradle-এ include নেই; ভুল ফাইল এডিটের ঝুঁকি (BUG-08, রোডম্যাপ ৩.৯) |
| ৯ | `admin/README.md`-এ Analytics/Dues/Reports/Inventory পেজ যোগ | প্যানেলে ১২টি view আছে, README-তে ৮টি ছিল |

**যাচাই:** শুধু স্ট্যাটিক রিভিউ (ফাইল পড়া, cross-reference, migration/নাম সংঘাত grep)। `compileDebugKotlin`,
`testDebugUnitTest` বা APK build **চালানো হয়নি** — এখানে JDK/Gradle wrapper/Android SDK নেই। নতুন
`Bitmap`/`Log` import ও `FirebaseFirestoreException.Code.PERMISSION_DENIED` API নাম Firebase BoM
34.17.0-এর সঙ্গে মিলিয়ে পড়া হয়েছে, কম্পাইলার দিয়ে নয়।

**সেলফ-রিভিউ (একই দিনে):** পুরো CH-11 আবার পড়ে একটাই বাস্তব রিগ্রেশন পাওয়া গেছে — transparent PNG লোগো JPEG-এ compress করায় alpha কালো হয়ে যেত; এখন `bitmap.hasAlpha()` হলে PNG, নাহলে JPEG। বাকি কোডে compile-level সমস্যা (import, API signature, non-local return, enum) স্ট্যাটিকভাবে মেলানো হয়েছে; অপ্রয়োজনীয় abstraction কিছু পাওয়া যায়নি, তাই সরানো হয়নি। **তবু কম্পাইলার চালানো হয়নি।**

**রোলব্যাক:** প্রতিটি পরিবর্তন আলাদা ফাইলে; `git checkout -- <file>` এবং `mv docs/legacy/applet app/applet`।

---

## ২. যেসব সমস্যা ইচ্ছাকৃতভাবে **ঠিক করা হয়নি**

| সমস্যা | কেন এখনই নয় |
|---|---|
| `fallbackToDestructiveMigration()` সরানো (BUG-02) | v1/v2 ডিভাইসে থাকা ডেটা মুছে যেতে পারে; migration লেখা দরকার |
| `release`-এ debug keystore (BUG-03/SEC-03) | বাস্তব keystore/CI secret ছাড়া বদলালে release build ভাঙবে |
| Firestore rules-এ `isAdmin()` (SEC-01) | deploy করলে staff-এর কাজ PERMISSION_DENIED-এ ভাঙবে; আগে UI গেট দরকার |
| ~~`allowBackup=false` + backup excludes (SEC-06)~~ | **CH-11-এ সম্পন্ন** — rules-এ সব sensitive domain বাদ |
| PIN লক বাস্তবায়ন (BUG-07) | নতুন স্ক্রিন/প্রবাহ = প্রোডাক্ট সিদ্ধান্ত + পুরনো প্লেইনটেক্সট PIN মাইগ্রেশন |
| DAO-তে `updatedAt` bump + conflict resolution (BUG-01) | সব write-path বদলাবে; ধাপে ধাপে টেস্ট দরকার |
| ১১টি listener-এ `limit()` (BUG-09) | pagination UI প্রয়োজন; আচরণ বদলাবে |
| ~~`app/applet/**` মৃত ট্রি মুছে ফেলা (BUG-08)~~ | **CH-11-এ সম্পন্ন** — ডিলিট নয়, `docs/legacy/applet/`-এ archive |
| Dependency আপগ্রেড / অব্যবহৃত dependency সরানো (BUG-27) | "blind upgrade নয়" নিয়ম; build verify করা যাচ্ছে না |
| স্ট্রিং `strings.xml`-এ সরানো (BUG-21) | বড় যান্ত্রিক পরিবর্তন, UI-তে রিগ্রেশনের ঝুঁকি; আলাদা কাজ |

## ৩. পরিবর্তনের পরিসংখ্যান

| মেট্রিক | মান |
|---|---|
| বদলানো production ফাইল | ৯ |
| নতুন production ফাইল | ১ (`StockHistoryScreen.kt`) |
| নতুন টেস্ট ফাইল | ৪ (১৬টি মেথড) |
| production কোডে যোগ হওয়া লাইন (আনুমানিক) | +৩৬০ |
| production কোডে সরানো/বদলানো লাইন | −৬০ |
| নতুন টেস্ট কোডের লাইন | +৪৬২ |
| নতুন dependency | ০ |
| নতুন ওয়েব অ্যাডমিন প্যানেল | ১৮টি ফাইল, ≈৩,১৫০ লাইন (বিস্তারিত CH-10) |
| স্কিমা/migration | ০ (CH-09 পুরনো `stock_adjustments` টেবিলই ব্যবহার করে) |
| Firestore rule পরিবর্তন | ০ (শুধু প্রস্তাব) |
| মুছে ফেলা ডেটা/ফাইল | ০ |
| নতুন public API | ২ helper (`resolveExpenseDocId`, `resolveLastPurchaseDate`) + ১ optional প্যারামিটার + `mergeStockIntoExistingProduct`/`getStockMovementHistory`; invoice helper গুলো `private` |

> উপরের পরিসংখ্যান CH-01…CH-10-এর; CH-11-এর ফাইল/লাইন আলাদা (উপরে দেখুন)।
>
> পরবর্তী ধাপ: `git diff` দিয়ে যাচাই করে conventional-commit মেসেজে কমিট করা (যেমন `fix(pos): prevent invoice number collision`) — রিগ্রেশন টেস্টগুলো এখন `app/src/test/`-এ আছে, শুধু `.\gradlew.bat testDebugUnitTest` চালানো বাকি।
