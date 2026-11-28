#Requires -Version 5.1
# Builds the debug APK in one go and copies it to apk\app-debug.apk.
# Run from anywhere:  powershell -ExecutionPolicy Bypass -File .\build-debug.ps1

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
Set-Location $root

$script:Log = Join-Path $root 'build-log.txt'
"[$(Get-Date -Format s)] build-debug.ps1 started" | Set-Content -Path $script:Log -Encoding UTF8
"started $(Get-Date -Format o) pid=$PID" | Out-File -FilePath (Join-Path $root 'build-run.txt') -Encoding utf8

function Step([string] $message) {
    Write-Host ""
    Write-Host "=== $message ===" -ForegroundColor Cyan
    "[$(Get-Date -Format s)] $message" | Add-Content -Path $script:Log -Encoding UTF8
}

# ---------------------------------------------------------------- 1. wrapper
Step '1/5 Gradle wrapper 9.3.1'
$wrapperDir = Join-Path $root 'gradle\wrapper'
New-Item -ItemType Directory -Force -Path $wrapperDir | Out-Null

$jar = Join-Path $wrapperDir 'gradle-wrapper.jar'
if (-not (Test-Path $jar)) {
    $tmp = "$jar.tmp"
    Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/gradle/gradle/v9.3.1/gradle/wrapper/gradle-wrapper.jar' -OutFile $tmp
    $bytes = [System.IO.File]::ReadAllBytes($tmp)
    if ($bytes.Length -lt 10000 -or $bytes[0] -ne 0x50 -or $bytes[1] -ne 0x4B) {
        Remove-Item $tmp -Force -ErrorAction SilentlyContinue
        throw "gradle-wrapper.jar download looks wrong ($($bytes.Length) bytes, expected a ZIP)."
    }
    Move-Item $tmp $jar -Force
    Write-Host "downloaded gradle-wrapper.jar ($($bytes.Length) bytes)"
} else {
    Write-Host 'gradle-wrapper.jar already present'
}

$scripts = @(
    @{ Name = 'gradlew';     Url = 'https://raw.githubusercontent.com/gradle/gradle/v9.3.1/gradlew' },
    @{ Name = 'gradlew.bat'; Url = 'https://raw.githubusercontent.com/gradle/gradle/v9.3.1/gradlew.bat' }
)
foreach ($item in $scripts) {
    $dest = Join-Path $root $item.Name
    if (-not (Test-Path $dest)) {
        Invoke-WebRequest -UseBasicParsing -Uri $item.Url -OutFile $dest
        Write-Host "downloaded $($item.Name)"
    } else {
        Write-Host "$($item.Name) already present"
    }
}

# -------------------------------------------------------------------- 2. JDK
Step '2/5 Locating JDK'
# Gradle 9.3.1 supports JDK 17-25 only, so a very new JDK 26/27 is skipped.
function Get-JdkMajor([string] $jdkHome) {
    $release = Join-Path $jdkHome 'release'
    if (-not (Test-Path $release)) { return 0 }
    $line = Select-String -Path $release -Pattern '^JAVA_VERSION=' | Select-Object -First 1
    if (-not $line) { return 0 }
    $value = ($line.Line -split '=', 2)[1].Trim('"')
    $parts = $value -split '\.'
    if ($parts[0] -eq '1') { return [int]$parts[1] }
    return [int]$parts[0]
}

$candidates = New-Object System.Collections.Generic.List[string]
# Android Studio's bundled JBR first: it is a supported LTS and usually trusted by AV.
$candidates.Add('C:\Program Files\Android\Android Studio\jbr')
$candidates.Add("$env:LOCALAPPDATA\Programs\Android Studio\jbr")
if ($env:JAVA_HOME) { $candidates.Add($env:JAVA_HOME) }
foreach ($base in @(
        'C:\Program Files\Java',
        'C:\Program Files\Eclipse Adoptium',
        'C:\Program Files\Microsoft',
        'C:\Program Files\Amazon Corretto',
        'C:\Program Files\Zulu')) {
    if (Test-Path $base) {
        Get-ChildItem $base -Directory | Sort-Object Name -Descending |
            ForEach-Object { $candidates.Add($_.FullName) }
    }
}

$usable = @()
foreach ($candidate in $candidates) {
    if (-not $candidate) { continue }
    if (-not (Test-Path (Join-Path $candidate 'bin\java.exe'))) { continue }
    $major = Get-JdkMajor $candidate
    if ($major -lt 17 -or $major -gt 25) {
        Write-Host "skipping $candidate (JDK $major, need 17-25)"
        continue
    }
    $usable += [pscustomobject]@{ Path = $candidate; Major = $major }
}
if ($usable.Count -eq 0) {
    Write-Host 'No supported JDK found; downloading Temurin JDK 21 (portable zip, no installer)...'
    $zip = Join-Path $env:TEMP 'temurin-jdk21.zip'
    $dest = Join-Path $env:TEMP 'temurin-jdk21-b'
    $downloaded = Get-ChildItem $dest -Directory -ErrorAction SilentlyContinue |
        Where-Object { Test-Path (Join-Path $_.FullName 'bin\java.exe') } |
        Select-Object -First 1
    if ($downloaded) {
        Write-Host "reusing extracted JDK at $($downloaded.FullName)"
    } else {
        if (-not ((Test-Path $zip) -and ((Get-Item $zip).Length -gt 150MB))) {
            Invoke-WebRequest -UseBasicParsing -Uri 'https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jdk/hotspot/normal/eclipse' -OutFile $zip
        }
        Write-Host "JDK archive: $([math]::Round((Get-Item $zip).Length / 1MB, 1)) MB"
        Expand-Archive -Path $zip -DestinationPath $dest -Force
        $downloaded = Get-ChildItem $dest -Directory |
            Where-Object { Test-Path (Join-Path $_.FullName 'bin\java.exe') } |
            Select-Object -First 1
        if (-not $downloaded) { throw 'The Temurin archive did not contain a JDK.' }
    }
    $usable = @([pscustomobject]@{ Path = $downloaded.FullName; Major = 21 })
}
$jdk = ($usable | Sort-Object @{ Expression = { if ($_.Major -eq 21) { 0 } else { 1 } } }, Major -Descending | Select-Object -First 1).Path
$env:JAVA_HOME = $jdk
$env:PATH = "$jdk\bin;$env:PATH"
Write-Host "JAVA_HOME=$jdk"

# ------------------------------------------------------------- 3. Android SDK
Step '3/5 Locating Android SDK'
$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = $env:ANDROID_SDK_ROOT }
if (-not $sdk) { $sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
if (-not (Test-Path (Join-Path $sdk 'platforms'))) {
    throw "Android SDK not found at '$sdk'. Install it from Android Studio -> SDK Manager, or set ANDROID_HOME."
}
$localProperties = Join-Path $root 'local.properties'
if (-not (Test-Path $localProperties)) {
    "sdk.dir=$($sdk -replace '\\', '/')" | Set-Content -Path $localProperties -Encoding ASCII
    Write-Host "wrote local.properties -> $sdk"
} else {
    Write-Host 'local.properties already present'
}

# ------------------------------------------------------------ 4. debug keystore
Step '4/5 Debug keystore'
$keystore = Join-Path $root 'debug.keystore'
$userKeystore = Join-Path $env:USERPROFILE '.android\debug.keystore'
if ((-not (Test-Path $keystore)) -and (Test-Path $userKeystore)) {
    Copy-Item $userKeystore $keystore -Force
    Write-Host "copied the existing debug keystore from $userKeystore"
}
if (-not (Test-Path $keystore)) {
    & "$jdk\bin\keytool.exe" -genkeypair -keystore $keystore -storepass android -keypass android `
        -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 `
        -dname 'CN=Android Debug,O=Android,C=US' | Out-Null
    if (-not (Test-Path $keystore)) { throw 'Could not create debug.keystore.' }
    Write-Host 'created debug.keystore'
} else {
    Write-Host 'debug.keystore already present'
}

# ------------------------------------------------------------------ 5. build
Step '5/5 gradlew :app:assembleDebug'
$ErrorActionPreference = 'Continue'   # native stderr must not abort the script
& (Join-Path $root 'gradlew.bat') ':app:assembleDebug' '--stacktrace' 2>&1 |
    ForEach-Object { "$_" | Out-File -FilePath $script:Log -Append -Encoding utf8 }
$exit = $LASTEXITCODE
$ErrorActionPreference = 'Stop'

if ($exit -ne 0) {
    throw "Gradle failed with exit code $exit. Full output: build-log.txt"
}

$apk = Join-Path $root 'app\build\outputs\apk\debug\app-debug.apk'
if (-not (Test-Path $apk)) {
    throw 'Gradle finished but app-debug.apk was not produced.'
}
foreach ($folder in @('apk', 'debug_apk')) {
    $dir = Join-Path $root $folder
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    Copy-Item $apk (Join-Path $dir 'app-debug.apk') -Force
}
$sizeMb = [math]::Round((Get-Item $apk).Length / 1MB, 1)
Write-Host ""
Write-Host "BUILD OK -> apk\app-debug.apk ($sizeMb MB)" -ForegroundColor Green
