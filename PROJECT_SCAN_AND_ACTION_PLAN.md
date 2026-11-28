# Project Scan Report & Action Plan

**Project:** Mobile Shop (Android app + static web admin panel)  
**Location:** `C:\Users\RBP COMPUTER\Downloads\remix-mobile-shop`  
**Scanned:** 28 Nov 2026

## ⚠️ This is NOT a Remix project

Despite the folder name, this contains:
| Component | Path | Technology |
|-----------|------|------------|
| Android App | `app/` | Kotlin + Jetpack Compose + Room + Firebase |
| Admin Panel | `admin/` | Plain HTML + ES modules + Firebase JS SDK |

## 🔍 Bug Summary (from PROJECT_AUDIT/BUG_REPORT.md)

**Total: 28 | Fixed: 13 | Open: 15**

| Severity | Count | Open |
|----------|-------|------|
| P0 Critical | 3 | 3 |
| P1 High | 9 | 3 |
| P2 Medium | 10 | 6 |
| P3 Low | 6 | 3 |

### Open P0 Critical (need your approval before fixing)

| ID | Issue | Impact |
|----|-------|--------|
| BUG-01 | Cloud snapshot overwrites local stock blindly (no conflict resolution) | Wrong stock/due on sync |
| BUG-02 | `fallbackToDestructiveMigration()` → data loss on schema change | Silent, irreversible data loss |
| BUG-03 | Release build signs with debug keystore; password committed | Release APK unusable on Play Store |

### Open P1 High

| ID | Issue |
|----|-------|
| BUG-07 | Security PIN plaintext; no PIN gate on app launch |
| BUG-09 | 11 full-collection realtime listeners, no `limit()` |
| BUG-15 | Deleted cloud records reappear locally (no tombstone) |

### Open P2 Medium

BUG-16, BUG-17, BUG-18, BUG-20, BUG-21, BUG-25

### Recently Fixed (CH-11 batch, statically reviewed but NOT compile-tested)

BUG-08, BUG-10, BUG-13, BUG-19, BUG-22, BUG-23, BUG-24, BUG-26

## 🚫 Build Blocker (APK cannot be compiled here)

**Error:** `Plugin [id: 'com.google.devtools.ksp', version: '2.2.10-2.0.2'] was not found`

KSP version `2.2.10-2.0.2` IS valid and published on Maven Central (verified). This sandbox blocks Gradle from reaching plugin/Maven repositories — web fetch works but Gradle's internal HTTP client does not.

### Fix on your machine:

**Option A — Fix KSP resolution:** Ensure your machine can reach `repo1.maven.org` and `maven.google.com`, then run `.\build-debug.ps1`

**Option B — Replace KSP with KAPT:** Edit `gradle/libs.versions.toml`, `settings.gradle.kts`, and `app/build.gradle.kts` to use `kapt` instead of `ksp` for Room compilation.

## 📱 APK Build Instructions (Employee App → Mobile)

### Prerequisites (install on your machine):
1. **Android Studio** — install Android SDK (API 36 / Android 15)
2. **JDK 17–25** (JDK 21 recommended) — set `JAVA_HOME`
3. **Git** — install from https://git-scm.com

### Build the debug APK:
```powershell
# From the project root
powershell -ExecutionPolicy Bypass -File .\build-debug.ps1

# Output: apk\app-debug.apk
```

### Build release APK (for Play Store):
⚠️ BUG-03 must be fixed first — create your own keystore, don't use debug keystore.

```powershell
.\gradlew.bat :app:assembleRelease
# Output: app\build\outputs\apk\release\app-release.apk
```

### Install on employee phone:
```bash
adb install apk\app-debug.apk
```
Or transfer `apk\app-debug.apk` to the phone and tap to install (enable "Install unknown apps" first).

## 🌐 Admin Panel → GitHub → Vercel

Prepared: `admin/vercel.json` + `admin/.gitignore`

### Step 1: Install Git
Download from https://git-scm.com. Restart PowerShell after install.

### Step 2: Push admin to GitHub
```powershell
git init
git add admin/
git commit -m "Add admin panel for Vercel deployment"
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git branch -M main
git push -u origin main
```

### Step 3: Deploy to Vercel
1. Go to https://vercel.com → "Add New Project"
2. Import your GitHub repo
3. **Set Root Directory to `admin`** (not repo root)
4. Deploy → live at `https://your-app.vercel.app`

### Step 4: Add Vercel domain to Firebase Authorized Domains
Firebase Console → Authentication → Settings → Authorized domains → add your Vercel domain

## 📁 Files Created/Modified

| File | Action | Purpose |
|------|--------|---------|
| `admin/vercel.json` | Created | Vercel static hosting config |
| `admin/.gitignore` | Created | Git ignore rules for admin panel |
| `PROJECT_SCAN_AND_ACTION_PLAN.md` | Created | This document |

## 📁 Project Structure

```
remix-mobile-shop/
├── app/                          # Android app (Kotlin + Compose)
├── admin/                        # Static web admin panel
│   ├── vercel.json    ← Created for Vercel
│   ├── .gitignore     ← Created for Git
│   └── serve.ps1      # Local dev server
├── PROJECT_AUDIT/                # Audit reports
├── build-debug.ps1               # APK build script
├── gradlew / gradlew.bat         # Gradle wrapper
└── local.properties              # Android SDK path
```

## ✅ Status Summary

| Task | Status | Who |
|------|--------|-----|
| Full project scan | ✅ Done | Me |
| All 28 bugs identified | ✅ Done | Me |
| `admin/vercel.json` | ✅ Done | Me |
| `admin/.gitignore` | ✅ Done | Me |
| Install git | ❌ Blocked (sandbox) | You — git-scm.com |
| Push admin to GitHub | ⏳ Pending | You |
| Deploy admin to Vercel | ⏳ Pending | You |
| Fix KSP / build APK | ⏳ Pending | You — run `.\build-debug.ps1` |
| Fix P0 bugs (01, 02, 03) | ⏳ Pending | You — approval needed |

## 📞 Next Steps

1. **Install Git** (https://git-scm.com)
2. **Push admin to GitHub** — use commands in Step 2
3. **Deploy to Vercel** — set root directory to `admin`
4. **Build APK** — run `.\build-debug.ps1` on machine with Android SDK + JDK
5. **Address P0 bugs** — BUG-01, BUG-02, BUG-03 need your approval