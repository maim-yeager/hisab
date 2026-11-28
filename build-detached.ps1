# Starts build-debug.ps1 as an independent process and returns right away,
# because the elevated runner kills long-running commands on timeout.
# All console output goes to build-console.txt inside the project.

$root = $PSScriptRoot
$inner = Join-Path $root 'build-debug.ps1'
$out = Join-Path $root 'build-console.txt'

# The project path contains a space, so the script path must be quoted.
$arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$inner`""

Start-Process -FilePath 'powershell.exe' `
    -ArgumentList $arguments `
    -RedirectStandardOutput $out `
    -RedirectStandardError (Join-Path $root 'build-console-error.txt') `
    -WindowStyle Hidden

Write-Host 'build-debug.ps1 started in the background; watch build-console.txt'
