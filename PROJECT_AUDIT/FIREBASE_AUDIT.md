# FIREBASE_AUDIT — Authentication, Firestore, Rules, Performance

> সবকিছু `firestore.rules`, `firebase.json`, `google-services.json` (কেবল অস্তিত্ব যাচাই), `FirebaseSyncRepository.kt` ও `AuthGateScreen.kt` পড়ে বিশ্লেষণ করা। **Firebase প্রজেক্টে সংযোগ বা deploy করা হয়নি।**

## ১. Authentication

| বিষয় | অবস্থা | মন্তব্য |
|---|---|---|
| Google Sign-In (Credential Manager) | কাজ করে | `AuthGateScreen.kt#L161-L200` — silent `setFilterByAuthorizedAccounts(true)` + interactive fallback |
| Email/Password, Phone, Anonymous | নেই | শুধু Google; `google-services.json`-এ অন্যান্য provider enable থাকলেও অ্যাপ ব্যবহার করে না |
| Session persistence | ডিফল্ট (persisted) | Firebase SDK ডিফল্ট; `AuthGateScreen` ON_RESUME-এ `currentUser != null` দেখে পাস করে |
| Logout | আছে | `MainViewModel.signOut()` — `auth.signOut()` + `ClearCredentialStateRequest()` |
| Logout-এ লোকাল ডেটা | **পরিষ্কার হয় না** | `MainViewModel.kt#L427-L442` — Room DB অপরিবর্তিত থাকে; পরবর্তী user একই ডেটা দেখে/আপলোড করে (BUG-15 ও SECURITY-A2 দেখুন) |
| Password reset | প্রযোজ্য নয় (Google-only) | — |
| Account deletion | নেই | Play Store policy-র জন্য সাধারণত দরকার হয় |
| Role management | আংশিক | `users/{uid}.role` লেখা হয়; **enforcement নেই** |

**Auth flow-এ অন্য ঝুঁকি:** `syncUserProfile()` ব্যর্থ হলে (`catch` → `Log.w`) `_currentUserRole` ডিফল্ট `"staff"`-এ থাকে এবং অ্যাপ চলতে থাকে — বর্তমানে ক্ষতিকর নয় কারণ role কোথাও ব্যবহৃত হয় না, কিন্তু role enforcement যোগ করলে এই silent failure সমস্যা তৈরি করবে।

## ২. Firestore ডেটা মডেল

১২টি top-level collection, সবগুলোই `shopId == 'default_shop'` দিয়ে single-tenant। relation গুলো **denormalized** (কোনো sub-collection নেই), `localId` ফিল্ড দিয়ে Room row-এর সাথে মিল রাখা হয়।

| Collection | ডকুমেন্ট id | মন্তব্য |
|---|---|---|
| `shop_profiles` | `default_shop` (fixed) | এক ডকুমেন্ট = এক দোকান |
| `products` | `resolveProductDocId()` — barcode → productCode → `prod_<localId>` | barcode বদলালে doc id বদলায় → পুরনো doc অনাথ |
| `categories` | `cat_<name slug+hash>` | নাম বদলালে নতুন doc |
| `sections` | `sec_<name slug+hash>` | একই |
| `battery_units` | `sanitizeDocId("", batteryCode)` | কোড unique ধরে নেওয়া |
| `sales` | `sanitizeDocId("", invoiceNumber)` | append-only; `update: false` |
| `customers` | `cust_<phone বা name>` | ফোন বদলালে নতুন doc (BUG-20) |
| `expenses` | `exp_<localId>_<date>_<amount>_<category>` | এই অডিটে ঠিক করা হয়েছে |
| `repairs` | `sanitizeDocId("", jobId)` | terminal state-এ cloud update আটকানো |
| `suppliers` | `sup_<phone বা name>` | |
| `services` | `srv_<name>` | |
| `users` | `uid` | শুধু owner পড়তে পারে |

## ৩. Security Rules — যাচাই করা দুর্বলতা

পজিটিভ দিক: default-deny, strict `hasAll`/`hasOnly` ফিল্ড ভ্যালিডেশন, string length/type/range চেক, `updatedByUid == request.auth.uid`, `isValidTimestamp(ts) = ts <= request.time`, sales `update: false`, repairs terminal-state lock। এগুলো ভালো।

| # | দুর্বলতা | প্রমাণ (line) | ঝুঁকি |
|---|---|---|---|
| R1 | **যেকোনো signed-in user সব collection-এ write/delete করতে পারে** (staff বনাম admin পার্থক্য নেই) | `firestore.rules#L171-L192` (products), `#L358-L365` (sales delete), `#L392-L410` (customers), `#L532-L550` (suppliers), `#L573-L590` (services) | একজন staff পুরো বিক্রয় ইতিহাস/স্টক মুছে ফেলতে পারে — business data integrity + insider fraud |
| R2 | `users` role শুধু hardcoded email-এ admin হয়, এবং সেই email সোর্স কোডে ও rules-এ প্লেইনটেক্সট | `firestore.rules#L31-L35`, `FirebaseSyncRepository.kt#L20` | মালিকের personal email রিপোতে; নতুন admin যোগ করার কোনো পথ নেই (সরাসরি console ছাড়া) |
| R3 | `products`/`categories`/`sections`/`battery_units`/`expenses`/`suppliers`/`services`-এ **hard delete অনুমোদিত** | উপরের লাইনগুলো | audit trail ছাড়া ডেটা মুছে যাওয়া; Tombstone pattern সুপারিশ |
| R4 | `allow delete: if false` শুধু `users`-এ | `#L69` | অন্যান্য collection-এ sudo delete |
| R5 | List query-তে `existing().shopId` ব্যবহার | `#L173` ইত্যাদি | ভুল ফিল্টার দিলে query সব ডকুমেন্টে ব্যর্থ হবে (fail-closed, তাই নিরাপদ) |
| R6 | `isBootstrappedOwner()` `email_verified` চায় | `#L33` | ভালো; কিন্তু email verification ছাড়া মালিক admin হতে পারবেন না — support burden |

### প্রস্তাবিত rule patch (deploy করার আগে UI গেট করতে হবে)

```javascript
// global helpers (line ~30 এর পরে)
function role(uid) {
  return get(/databases/$(database)/documents/users/$(uid)).data.role;
}
function isAdmin() {
  return isSignedIn() && role(request.auth.uid) == 'admin';
}
```

তারপর destructive অপারেশনগুলোতে:

```javascript
match /sales/{saleId} {
  allow get, list: if isSignedIn() && existing() != null && existing().shopId == 'default_shop';
  allow create: if isSignedIn() && isValidId(saleId) && isValidSale(incoming());
  allow update: if false;
  allow delete: if isAdmin() && existing().shopId == 'default_shop';   // previously: isSignedIn()
}
```

> ⚠️ **সতর্কতা:** এটি deploy করার আগে UI-তে delete/reverse বাটনগুলো `currentUserRole == "admin"` হলে দেখাতে হবে, নাহয় staff-এর স্বাভাবিক কাজ PERMISSION_DENIED-এ ভাঙবে। `get()` call প্রতি write-এ একটি অতিরিক্ত read যোগ করে (billable)।

## ৪. Storage

- Firebase Storage **ব্যবহৃত হয় না**; `storage.rules` নেই — অর্থাৎ কোনো bucket rule drift-এর ঝুঁকিও নেই, কিন্তু ভবিষ্যতে Storage যোগ করলে rules ছাড়াই ডিফল্ট deny থাকবে।
- দোকানের লোগো `ImageStorageUtils.saveImageToInternalStorage()` দিয়ে ডিভাইসের `filesDir/images/shop_logo.jpg`-এ রাখা হয় এবং `ShopProfileEntity.logoUri`-তে path সেভ হয়। `syncCloudShopProfileToLocal()` লোকাল path সংরক্ষণ করে (`MainViewModel.kt#L531`) কিন্তু cloud-এ আপলোড করে না → **দ্বিতীয় ডিভাইসে লোগো নেই**।
- প্রস্তাব: ছোট (≤200KB) compressed logo Firestore-এ base64 অথবা Storage-এ রেখে download URL সিঙ্ক করা।

## ৫. Performance ও খরচ

| সমস্যা | প্রমাণ | প্রভাব |
|---|---|---|
| ১১টি full-collection realtime listener, `limit()` নেই | `FirebaseSyncRepository.kt#L350-L380`, `#L430-L466`; `MainViewModel.kt#L91-L133` | প্রতি snapshot-এ হাজার হাজার ডকুমেন্ট read → খরচ ও ব্যাটারি |
| প্রতি collection আলাদা `AuthStateListener` | `observeShopCollectionAuthGated` | ১২টি listener, re-login-এ ১১টি query আবার রেজিস্টার |
| প্রতিটি snapshot-এ পুরো collection Room-এ upsert | `MainViewModel.kt#L545-L633` | main-thread নয়, কিন্তু IO + recomposition storm |
| `skipIfExists`/preserve logic-এ অতিরিক্ত `get()` | `FirebaseSyncRepository.kt#L763`, `#L831` | প্রতি sale/customer sync-এ ১ read |
| bulk delete loop-এ এক-একটি `delete().await()` | `#L903-L930` | N round-trip; `WriteBatch` (৫০০-সীমা) ব্যবহার করা উচিত |
| `fetchAllFromCloudAndSync()` ১০টি sequential collection read | `#L503-L535` | sign-in-এ latency যোগ হয়; সমান্তরাল `async` করা যায় |

**প্রস্তাবিত কৌশল:** লগইনে একবার full pull; এরপর শুধু delta (`.whereGreaterThan("updatedAt", lastSync)`) + `sales`/`expenses`-এ pagination; live listener শুধু products/battery/shop profile-এ।

## ৬. Cloud Sync আচরণগত সমস্যা (সারাংশ)

1. Local→cloud sync **fire-and-forget**; ব্যর্থ হলে শুধু `Log.w` (`MainViewModel.kt#L1432-L1447`) — ইউজার জানে না, retry queue নেই → offline-এ বিক্রি হলে cloud-এ না পৌঁছানোর ঝুঁকি।
2. Cloud→local **last-write-wins, timestamp যাচাই ছাড়া** → BUG-01।
3. Cloud-এ delete হলে local-এ কিছুই হয় না (`isEmpty` guard) → BUG-15।
4. `dashboardResetAt` cloud থেকে এলে `purgePreResetRecords()` লোকাল ডেটা মুছে ফেলে (`MainViewModel.kt#L515-L523`) — expected reset semantics, কিন্তু এটি একটি remote-triggered destructive operation; নিশ্চিতকরণ কেবল যে ডিভাইসে reset চাপা হয়েছে সেখানে।

## ৭. এই অডিটে করা Firebase সংশোধন

| পরিবর্তন | ফাইল | কারণ |
|---|---|---|
| `lastPurchaseDate` আর "now" দিয়ে overwrite হয় না; বিক্রয়ের `saleDate` পাঠানো হয় | `FirebaseSyncRepository.kt#L813-L848`, `MainViewModel.kt` sale sync ব্লক | ভুল কাস্টমার ডেটা |
| খরচের doc id-তে `localId` যোগ (`resolveExpenseDocId`) | `FirebaseSyncRepository.kt#L337-L338` | একই date/amount/category-র খরচ merge হয়ে হারানো |
| Error log থেকে user email বাদ | `FirestoreErrorHandler.kt#L29-L38` | PII লিক |

## ৮. Rules টেস্ট

`app/src/test/java/com/example/data/firebase/FirebaseSyncRepositoryRuleTest.kt` (358 লাইন) + `base/FirestoreEmulatorTestBase.kt` (91 লাইন) আছে, এবং `firestore.test.js` রিপোতে আছে — অর্থাৎ rules-এর জন্য emulator-ভিত্তিক টেস্ট পরিকাঠামো আছে। কিন্তু `java`/`firebase-tools`/emulator ছাড়া **চালানো যায়নি** (UNVERIFIED)। CI-তে এগুলো চালু করা প্রথম অগ্রাধিকারগুলোর একটি।
