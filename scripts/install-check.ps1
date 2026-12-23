# CI only, on Windows: installs the released 2.0.0 (Mind Gym), updates it the way the updater does,
# and checks that one app is left, called Forty, with the program file autostart points at.
$ErrorActionPreference = 'Stop'
$bad = 0
function Check($what, $ok) { if ($ok) { Write-Host "ok   $what" } else { Write-Host "BAD  $what"; $script:bad++ } }
function Entries { @(Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -match '^(Mind Gym|Forty)' }) }
function Links { @(Get-ChildItem ([Environment]::GetFolderPath('Desktop')), ([Environment]::GetFolderPath('Programs')), ([Environment]::GetFolderPath('CommonDesktopDirectory')), ([Environment]::GetFolderPath('CommonPrograms')) -Recurse -Filter *.lnk -ErrorAction SilentlyContinue | Where-Object { $_.BaseName -match '^(Mind Gym|Forty)' }) }

$old = Join-Path $env:RUNNER_TEMP 'old.exe'
$ProgressPreference = 'SilentlyContinue'
Invoke-WebRequest 'https://github.com/Niick-pixel/Level-up-IQ/releases/download/v2.0.0/MindGym-Setup-2.0.0.exe' -OutFile $old
Start-Process $old '/S' -Wait
$before = Entries
Check "2.0.0 is installed: $($before.DisplayName)" ($before.Count -eq 1)
$exe = ($before[0].DisplayIcon -split ',')[0].Trim('"')
Check "its program file is there: $exe" (Test-Path $exe)
$links = Links
Check "with shortcuts: $($links.BaseName -join ', ')" ($links.Count -ge 1)

$new = (Get-ChildItem dist -Filter 'Forty-Setup-*.exe')[0].FullName
Start-Process $new '--updated', '/S' -Wait
$after = Entries
Check "one app is listed: $($after.DisplayName -join ', ')" ($after.Count -eq 1 -and $after[0].DisplayName -match '^Forty')
Check 'the same program file is there, so autostart and pins still work' (Test-Path $exe)
Check "and it is the new one: $((Get-Item $exe).VersionInfo.ProductName) $((Get-Item $exe).VersionInfo.ProductVersion)" ((Get-Item $exe).VersionInfo.ProductName -eq 'Forty')
$links2 = Links
Check "the shortcuts are renamed: $($links2.BaseName -join ', ')" ($links2.Count -eq $links.Count -and -not ($links2 | Where-Object BaseName -ne 'Forty'))
$sh = New-Object -ComObject WScript.Shell
Check 'and they open the program' (-not ($links2 | Where-Object { $sh.CreateShortcut($_.FullName).TargetPath -ne $exe }))
if ($bad) { exit 1 }
