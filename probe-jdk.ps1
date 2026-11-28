# Finds any installed JDK so the Android build can use a supported one.
$ErrorActionPreference = 'Continue'

Write-Host '--- install locations (registry) ---'
$keys = @(
    'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*'
)
Get-ItemProperty $keys -ErrorAction SilentlyContinue |
    Where-Object { $_.DisplayName -match 'Android Studio|JDK|Java|Temurin|Corretto|Zulu' } |
    Select-Object DisplayName, DisplayVersion, InstallLocation |
    Format-Table -AutoSize | Out-String -Width 400 | Write-Host

Write-Host '--- java.exe candidates ---'
$roots = @(
    'C:\Program Files',
    'C:\Program Files (x86)',
    "$env:LOCALAPPDATA\Programs",
    "$env:USERPROFILE\.jdks",
    "$env:USERPROFILE\.gradle\jdks",
    'C:\Android'
)
foreach ($r in $roots) {
    if (-not (Test-Path $r)) { continue }
    Get-ChildItem -Path $r -Filter java.exe -Recurse -Depth 4 -ErrorAction SilentlyContinue |
        ForEach-Object {
            $release = Join-Path (Split-Path (Split-Path $_.FullName)) 'release'
            $version = ''
            if (Test-Path $release) {
                $line = Select-String -Path $release -Pattern '^JAVA_VERSION=' | Select-Object -First 1
                if ($line) { $version = ($line.Line -split '=', 2)[1].Trim('"') }
            }
            "{0}  [{1}]" -f $_.FullName, $version
        }
}
