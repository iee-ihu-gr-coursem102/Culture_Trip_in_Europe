param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('setup', 'start', 'close')]
    [string]$Action,
    [switch]$OpenBrowser
)

$ErrorActionPreference = 'Stop'
$venvPath = Join-Path $PSScriptRoot '.venv'
$venvPython = Join-Path $venvPath 'Scripts\python.exe'
$runtimePath = Join-Path $PSScriptRoot '.local-server'
$statePath = Join-Path $runtimePath 'process.json'
$errorLog = Join-Path $runtimePath 'flask.err.log'
$webPort = 5000

function Find-Python312 {
    $ErrorActionPreference = 'Continue'
    $probe = 'import sys; sys.exit(1) if sys.version_info[:2] != (3, 12) else print(sys.executable)'
    if (Get-Command py.exe -ErrorAction SilentlyContinue) {
        $candidate = & py.exe -3.12 -c $probe 2>$null
        if ($LASTEXITCODE -eq 0) { return $candidate }
    }

    $python = Get-Command python.exe -ErrorAction SilentlyContinue
    if ($python -and $python.Source -notlike '*\Microsoft\WindowsApps\*') {
        $candidate = & $python.Source -c $probe 2>$null
        if ($LASTEXITCODE -eq 0) { return $candidate }
    }

    $candidate = Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe'
    if (Test-Path -LiteralPath $candidate) { return $candidate }
}

function Initialize-Environment {
    $probe = 'import sys; sys.exit(sys.version_info[:2] != (3, 12) or sys.prefix == sys.base_prefix)'
    $usable = $false
    if (Test-Path -LiteralPath $venvPython) {
        & $venvPython -c $probe
        $usable = $LASTEXITCODE -eq 0
    }

    if (-not $usable) {
        $python = Find-Python312
        if (-not $python) {
            if (-not (Get-Command winget.exe -ErrorAction SilentlyContinue)) {
                throw 'Python 3.12 is required. Install it from python.org or enable Windows Package Manager, then run setup.bat again.'
            }
            & winget.exe install --id Python.Python.3.12 --exact --source winget --scope user --accept-package-agreements --accept-source-agreements
            if ($LASTEXITCODE -ne 0) { throw 'Windows Package Manager could not install Python 3.12.' }
            $python = Find-Python312
            if (-not $python) { throw 'Python 3.12 was installed. Open a new terminal and run setup.bat again.' }
        }

        & $python -m venv $venvPath
        if ($LASTEXITCODE -ne 0) { throw 'Could not create the virtual environment.' }
    }

    & $venvPython -m pip --version | Out-Null
    if ($LASTEXITCODE -ne 0) {
        & $venvPython -m ensurepip --upgrade
        if ($LASTEXITCODE -ne 0) { throw 'Could not install pip in the virtual environment.' }
    }
    & $venvPython -m pip --disable-pip-version-check install -r (Join-Path $PSScriptRoot 'requirements.txt')
    if ($LASTEXITCODE -ne 0) { throw 'Could not install the backend dependencies.' }
}

function Get-ServerProcess {
    if (-not (Test-Path -LiteralPath $statePath)) { return }
    $state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
    if ($state.processId -and $state.startedAt) {
        $server = Get-Process -Id $state.processId -ErrorAction SilentlyContinue
        if ($server) {
            $started = $server.StartTime
            if ($null -ne $started -and [string]$started.ToUniversalTime().Ticks -eq $state.startedAt) {
                return $server
            }
        }
    }
    Remove-Item -LiteralPath $statePath
}

function Stop-ServerProcess($server) {
    & taskkill.exe /PID $server.Id /T /F | Out-Host
    if ($LASTEXITCODE -ne 0 -and -not $server.HasExited) { throw 'Could not stop the server.' }
    Remove-Item -LiteralPath $statePath -ErrorAction SilentlyContinue
}

function Stop-MySQL {
    if (Test-Path -LiteralPath (Join-Path $PSScriptRoot '.mysql\mysql.pid')) {
        & $venvPython (Join-Path $PSScriptRoot 'startup.py') close
        if ($LASTEXITCODE -ne 0) { throw 'Could not stop the project MySQL instance.' }
    }
}

function Start-Server {
    $frontendPath = Join-Path (Split-Path -Parent $PSScriptRoot) 'Frontend'
    $homepage = Join-Path $frontendPath 'index.html'
    if (-not (Test-Path -LiteralPath $homepage -PathType Leaf)) {
        throw "Homepage missing: $homepage"
    }

    $server = Get-ServerProcess
    if ($server) {
        $state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
        if ($state.port) { $webPort = [int]$state.port }
        $siteUrl = "http://127.0.0.1:$webPort/"
        Write-Host "The server is already running at $siteUrl"
        if ($OpenBrowser) { Start-Process -FilePath $siteUrl }
        return
    }

    Initialize-Environment
    foreach ($webPort in @(5000, 5001)) {
        $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $webPort)
        try {
            $listener.Start()
            break
        }
        catch {
            if ($webPort -eq 5001) { throw 'Both web ports 5000 and 5001 are in use.' }
            Write-Host 'Port 5000 is busy. Trying port 5001.'
        }
        finally { $listener.Stop() }
    }
    $siteUrl = "http://127.0.0.1:$webPort/"

    & $venvPython (Join-Path $PSScriptRoot 'startup.py')
    if ($LASTEXITCODE -ne 0) { throw 'Startup configuration failed. Check the message above and run start.bat again.' }

    try {
        New-Item -ItemType Directory -Force -Path $runtimePath | Out-Null
        $server = Start-Process -FilePath $venvPython -ArgumentList "-m uvicorn server:app --host 127.0.0.1 --port $webPort" `
        -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $runtimePath 'flask.log') -RedirectStandardError $errorLog
        @{
            port = $webPort
            processId = $server.Id
            startedAt = [string]$server.StartTime.ToUniversalTime().Ticks
        } | ConvertTo-Json | Set-Content -LiteralPath $statePath
        for ($attempt = 0; $attempt -lt 20; $attempt++) {
            if ($server.HasExited) { break }
            try {
                Invoke-WebRequest -Uri $siteUrl -UseBasicParsing -TimeoutSec 1 | Out-Null
                Write-Host "The server is running at $siteUrl"
                break
            }
            catch { Start-Sleep -Milliseconds 250 }
        }
        if ($attempt -ge 20 -or $server.HasExited) { throw "The server did not start. See $errorLog" }
    }
    catch {
        if ($server -and -not $server.HasExited) { Stop-ServerProcess $server }
        else { Remove-Item -LiteralPath $statePath -ErrorAction SilentlyContinue }
        Stop-MySQL
        throw
    }
    if ($OpenBrowser) { Start-Process -FilePath $siteUrl }
}

try {
    switch ($Action) {
        'setup' { Initialize-Environment }
        'start' { Start-Server }
        'close' {
            $server = Get-ServerProcess
            if ($server) { Stop-ServerProcess $server }
            else { Write-Host 'The web server is already stopped.' }
            Stop-MySQL
        }
    }
}
catch {
    [Console]::Error.WriteLine("local-server.ps1 line $($_.InvocationInfo.ScriptLineNumber): $($_.Exception.Message)")
    exit 1
}
