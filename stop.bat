@echo off
rem Stops every ClaimDesk service started from this folder: the API, both app dev
rem servers and the npm runner, including ones left over from older runs or other
rem windows. Other programs, even other Node or Python ones, are left alone.
rem
rem   stop.bat          stop them
rem   stop.bat /list    only show what would be stopped
setlocal
set "CLAIMDESK_ROOT=%~dp0"
set "CLAIMDESK_STOP_SCRIPT=%~f0"
set "CLAIMDESK_LIST_ONLY="
if /i "%~1"=="/list" set "CLAIMDESK_LIST_ONLY=1"

rem The PowerShell below the #POWERSHELL line does the work; cmd never reads past goto.
powershell -NoProfile -Command "$lines = Get-Content -LiteralPath $env:CLAIMDESK_STOP_SCRIPT; $start = [array]::IndexOf($lines, '#POWERSHELL') + 1; Invoke-Expression ($lines[$start..($lines.Length - 1)] -join [Environment]::NewLine)"
set "EXIT_CODE=%errorlevel%"
if not defined CLAIMDESK_NO_PAUSE pause
exit /b %EXIT_CODE%

#POWERSHELL
$root = $env:CLAIMDESK_ROOT.TrimEnd('\')
$listOnly = [bool]$env:CLAIMDESK_LIST_ONLY
$ports = 8000, 3000, 3001

# A ClaimDesk service is a Node or Python process run from this folder (its command
# line holds the folder's path) that is the API, a Vite dev server or the npm runner.
function Get-ServiceKind($process) {
    $commandLine = $process.CommandLine
    if (-not $commandLine) { return $null }
    if ($commandLine.IndexOf($root, [StringComparison]::OrdinalIgnoreCase) -lt 0) { return $null }
    if ($commandLine -match 'uvicorn') { return 'API (uvicorn)' }
    if ($commandLine -match '[\\/]vite[\\/]') { return 'app dev server (vite)' }
    if ($commandLine -match 'concurrently') { return 'npm start runner' }
    return $null
}

$services = @(Get-CimInstance Win32_Process -Filter "Name='node.exe' OR Name='python.exe' OR Name='uvicorn.exe'" |
    ForEach-Object {
        $kind = Get-ServiceKind $_
        if ($kind) { [pscustomobject]@{ Id = $_.ProcessId; Kind = $kind } }
    })

if ($services.Count -eq 0) {
    Write-Host 'No ClaimDesk services are running.'
} elseif ($listOnly) {
    Write-Host 'These would be stopped:'
    $services | ForEach-Object { Write-Host ('  {0,-24} process {1}' -f $_.Kind, $_.Id) }
} else {
    foreach ($service in $services) {
        # /T ends the child processes too, such as uvicorn's worker.
        taskkill /PID $service.Id /T /F 2>$null | Out-Null
        # Windows ends a process a moment after taskkill returns; wait before checking.
        Wait-Process -Id $service.Id -Timeout 5 -ErrorAction SilentlyContinue
        if (Get-Process -Id $service.Id -ErrorAction SilentlyContinue) {
            Write-Host ('  Could not stop {0}, process {1}' -f $service.Kind, $service.Id)
        } else {
            Write-Host ('  Stopped {0}, process {1}' -f $service.Kind, $service.Id)
        }
    }
}

# Name anything still holding ClaimDesk's ports, so a clash is easy to spot.
if (-not $listOnly) { Start-Sleep -Milliseconds 500 }
$busy = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
    Where-Object { $ports -contains $_.LocalPort } |
    Sort-Object LocalPort, OwningProcess -Unique)
foreach ($listener in $busy) {
    $owner = Get-Process -Id $listener.OwningProcess -ErrorAction SilentlyContinue
    Write-Host ('Port {0} is held by {1} (process {2}).' -f $listener.LocalPort, $owner.ProcessName, $listener.OwningProcess)
}
if (-not $listOnly -and $busy.Count -eq 0) { Write-Host 'Ports 8000, 3000 and 3001 are free.' }
