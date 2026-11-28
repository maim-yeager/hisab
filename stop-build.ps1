# Stops any hung build-debug.ps1 run so a fresh build can start.
$ErrorActionPreference = 'Continue'

$targets = Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" |
    Where-Object { $_.CommandLine -like '*build-debug.ps1*' }

foreach ($p in $targets) {
    Write-Host "stopping powershell $($p.ProcessId)"
    Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
}

if (-not $targets) { Write-Host 'no running build-debug.ps1 found' }
