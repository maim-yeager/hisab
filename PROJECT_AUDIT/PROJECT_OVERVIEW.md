# PROJECT_OVERVIEW — Mobile Shop (Android, Jetpack Compose)

> অডিট তারিখ: 2026-11-26 · স্কোপ: পুরো রিপোজিটরি (কোড পড়ে যাচাই করা, রানটাইমে চালানো হয়নি)

## ১. প্রকল্পটা আসলে কী

এটি একটি **offline-first Android POS + inventory app**, বিশেষভাবে বাংলাদেশের মোবাইল/ফোন-অ্যাক্সেসরিজ দোকানের জন্য লেখা। UI মূলত বাংলা। মূল কাজ: বিক্রি (POS), স্টক, IMEI ও ব্যাটারি-কোড ট্র্যাকিং, কাস্টমার বাকি (due ledger), সাপ্লায়ার/পারচেজ, রিপেয়ার জব, খরচ, রিপোর্ট। Google Sign-In দিয়ে লগইন করে Firestore-এ cloud sync হয়, যাতে একই দোকানের একাধিক ফোন একই ডেটা দেখতে পারে।

## ২. স্কেল (যাচাই করা সংখ্যা)

| আইটেম | সংখ্যা |
|---|---|
| সক্রিয় Kotlin ফাইল (`app/src/main/java/...`, namespace `com.example`) | 55 |
| সক্রিয় Kotlin লাইন | 14,651 |
| টেস্ট ফাইল (`app/src/test`: unit + Robolectric + Firestore emulator) | 4 |
| **মৃত ডুপ্লিকেট সোর্স** (`app/applet/app/src/...`) | 21 ফাইল (Gradle-এ include করা নয়) |
| Compose screen | 21 |
| Room entity | 24 (`AppDatabase` version = 3) |
| Firestore collection | 12 (`shop_profiles`, `products`, `categories`, `sections`, `battery_units`, `sales`, `customers`, `expenses`, `repairs`, `suppliers`, `services`, `users`) |

## ৩. টেক স্ট্যাক

- Kotlin 2.2.10, AGP 9.1.1, compileSdk/targetSdk 36, minSdk 24, Java 21 target
- UI: Jetpack Compose + Material 3 (`compose-bom` 2024.09.00), icons-extended, Coil (image)
- Local DB: Room 2.7.0 (KSP), `mobile_shop_manager.db`, schema `version = 3`, `exportSchema = false`
- Cloud: Firebase Auth (Google Credential Manager) + Cloud Firestore (BOM 34.17.0), custom database id `@string/firestore_database_id`
- Scanner: CameraX 1.5.0 + ML Kit barcode-scanning 17.3.0
- অন্যান্য: DataStore Preferences (dependency ঘোষিত, বাস্তবে ব্যবহার নেই), kotlinx-coroutines

## ৪. অ্যাপ চালু হওয়ার ক্রম (trace করা)

1. `MainActivity.onCreate` → `enableEdgeToEdge()` → `setContent { MobileShopTheme { MainApp(viewModel) } }`
2. `MainApp` Firebase `AuthStateListener` রেজিস্টার করে (`app/src/main/java/com/example/MainActivity.kt`), `currentUser == null` হলে `AuthGateScreen` দেখায়।
3. `AuthGateScreen` → silent `GetGoogleIdOption(filterByAuthorizedAccounts)` → `signInWithCredential` → `onSignedIn()` → `viewModel.onUserSignedIn()`।
4. `MainViewModel.onUserSignedIn()` → `syncUserProfile()` (role resolve) → `syncAllDataWithCloud()` → `FirebaseSyncRepository.fetchAllFromCloudAndSync()` (এক-বার full pull) → প্রতি collection-এর জন্য local upsert।
5. এরপর ১১টি **live snapshot listener** (auth-gated) চালু থাকে; cloud→local reconcile হয় `MainViewModel`-এর `syncCloud*ToLocal()` ফাংশনে।
6. `appSettings.isSetupCompleted == false` হলে `SetupScreen`; নাহলে primary tab nav (`HOME/POS/PRODUCTS/REPORTS/MORE`) সহ `Scaffold`।
7. নেভিগেশন: Navigation-Compose ব্যবহার হয়নি (dependency commented)। `MainViewModel._navigationStack: List<String>` হাতে ম্যানেজ করা stack + `BackHandler`।

## ৫. ডেটা প্রবাহ

```
Compose UI  →  MainViewModel (StateFlow)  →  ShopRepository  →  Room DAO
                                                 ↓
                                    FirebaseSyncRepository  →  Firestore
```

- লেখার পথ (write): UI → ViewModel → `ShopRepository` (`db.withTransaction`) → Room commit → তারপর `FirebaseSyncRepository.syncXToCloud()` (fire-and-forget `launch`, ব্যর্থ হলে শুধু `Log.w`)।
- পড়ার পথ (read): Room `Flow` → `stateIn` → Compose।
- Cloud reconcile: Firestore snapshot → `MainViewModel.syncCloud*ToLocal()` → Room upsert।

## ৬. Auth ও অনুমতি (permission) মডেল

- লগইন শুধু Google (email/password বা phone নয়)।
- `users/{uid}` ডকুমেন্টে `role: 'admin' | 'staff'` রাখা হয়; `syncUserProfile()` শুধু একটি **hardcoded email** (`rashedbp2024@gmail.com`) verified হলে `admin` দেয়, নাহলে `staff`।
- **client code-এ role কোথাও enforce করা হয় না** — `currentUserRole` StateFlow তৈরি হয় কিন্তু কোনো UI বা repository gate-এ ব্যবহৃত হয় না। ফলে staff আর admin-এর কার্যত কোনো পার্থক্য নেই।
- `firestore.rules`: প্রতিটি collection-এ মূলত `isSignedIn()` চেক; অর্থাৎ যেকোনো authenticated Google account পুরো দোকানের ডেটা পড়তে/লিখতে/মুছতে পারে। বিস্তারিত `SECURITY_AUDIT.md`-এ।

## ৭. ফিচার পরিপক্বতা (সারাংশ)

| এলাকা | অবস্থা |
|---|---|
| POS checkout, stock decrement, IMEI/ব্যাটারি mark-sold, customer due | সম্পূর্ণ (transaction-এ) |
| Product CRUD, recycle bin, stock adjustment, price history, audit log | সম্পূর্ণ |
| Customers/suppliers ledger, payments | সম্পূর্ণ |
| Repairs/job card + status history | সম্পূর্ণ (cloud-এ terminal-state lock আছে) |
| Expenses, reports (sales/profit/purchase) | সম্পূর্ণ |
| Cloud sync (12 collection) | কাজ করে, কিন্তু conflict resolution নেই |
| Role-based permission (admin/staff) | **অসম্পূর্ণ** — role সংরক্ষিত হয়, কোথাও প্রয়োগ হয় না |
| Security PIN lock | **অসম্পূর্ণ** — PIN সংরক্ষিত হয়, কোথাও যাচাই হয় না |
| Backup/export | CSV/PDF export utility আছে; cloud backup নেই; `allowBackup=true` কিন্তু backup rules-এ DB/sharedpref/file বাদ (CH-11) |
| AI/Gemini | নেই (README/metadata-তে ভুলভাবে দাবি করা আছে) |

## ৮. বিল্ড ও ডিপ্লয়মেন্ট

- `settings.gradle.kts`-এ শুধু `:app` include করা।
- **`gradlew` / `gradlew.bat` / `gradle-wrapper.jar` নেই** (শুধু `gradle/wrapper/gradle-wrapper.properties`), `local.properties`-ও নেই → ক্লিন চেকআউট থেকে বিল্ড করা যাবে না, Android Studio import-এর উপর নির্ভরশীল।
- `app/build.gradle.kts`-এ একটি `debugConfig` signing config তৈরি করে **release build-ও সেই debug keystore দিয়ে সাইন** করা হচ্ছে (README-তেও এটা সরানোর নির্দেশ আছে)।
- Firebase: `google-services.json` কমিটেড, `firebase.json` শুধু Firestore rules + emulator পোর্ট; `firestore.indexes.json` ও `storage.rules` নেই।
- অডিট এনভায়রনমেন্টে `java`/`gradle`/Android SDK পাওয়া যায়নি, তাই **কোনো বিল্ড বা ইনস্ট্রুমেন্টেড টেস্ট চালানো সম্ভব হয়নি** — `TEST_REPORT.md`-এ এটা স্পষ্টভাবে UNVERIFIED হিসেবে লেখা আছে।
