# Mind Gym's wake helper. Off unless you turn it on in Meds.
# Keeps one task in Windows Task Scheduler that wakes a sleeping PC just before your next doses.
#   set <times, comma separated: 2026-06-10T07:58:00> <exe>   (at most 20)
#   clear · sleep
param([Parameter(Mandatory)][ValidateSet('set','clear','sleep')][string]$Do, [Parameter(Mandatory)][ValidatePattern('^Mind Gym( Preview)? wake$')][string]$Name, [string]$Times = '', [string]$Exe = '')
$ErrorActionPreference = 'Stop'
if ($Do -eq 'sleep') { Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false); exit 0 }
if ($Do -eq 'clear') { Get-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue | Unregister-ScheduledTask -Confirm:$false; exit 0 }
if (-not (Test-Path -LiteralPath $Exe -PathType Leaf)) { throw 'no such program' }
$at = @($Times.Split(',') | Where-Object { $_ -match '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$' } | Select-Object -First 20 | ForEach-Object { New-ScheduledTaskTrigger -Once -At ([datetime]::ParseExact($_, 'yyyy-MM-ddTHH:mm:ss', [cultureinfo]::InvariantCulture)) })
if (-not $at.Count) { throw 'no times' }
$opt = New-ScheduledTaskSettingsSet -WakeToRun -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 1)
$act = New-ScheduledTaskAction -Execute $Exe -Argument '--hidden --wake'
[void](Register-ScheduledTask -TaskName $Name -Trigger $at -Action $act -Settings $opt -Description 'Wakes this PC just before a medicine alarm. Turn it off in Mind Gym, under Meds.' -Force)
[Console]::Out.WriteLine('{"ok":true}')
