param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('setup', 'start', 'close')]
    [string]$Action
)

$ErrorActionPreference = 'Stop'
$venvPath = Join-Path $PSScriptRoot '.venv'
$venvPython = Join-Path $venvPath 'Scripts\python.exe'
$runtimePath = Join-Path $PSScriptRoot '.local-server'
$statePath = Join-Path $runtimePath 'process.json'
$errorLog = Join-Path $runtimePath 'flask.err.log'
$siteUrl = 'http://127.0.0.1:5000/'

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
    $server = Get-Process -Id $state.processId -ErrorAction SilentlyContinue
    if ($server -and [string]$server.StartTime.ToUniversalTime().Ticks -eq $state.startedAt) {
        return $server
    }
    Remove-Item -LiteralPath $statePath
}

function Stop-ServerProcess($server) {
    & taskkill.exe /PID $server.Id /T /F | Out-Host
    if ($LASTEXITCODE -ne 0 -and -not $server.HasExited) { throw 'Could not stop Flask.' }
    Remove-Item -LiteralPath $statePath -ErrorAction SilentlyContinue
}

function Start-Server {
    $frontendPath = Join-Path (Split-Path -Parent $PSScriptRoot) 'Frontend'
    $homepage = Join-Path $frontendPath 'index.html'
    $guestHomepage = Join-Path $frontendPath 'guest_index.html'
    if (-not (Test-Path -LiteralPath $homepage -PathType Leaf) -and
        -not (Test-Path -LiteralPath $guestHomepage -PathType Leaf)) {
        throw "Homepage missing. Expected index.html or guest_index.html in $frontendPath."
    }

    $server = Get-ServerProcess
    if ($server) {
        Write-Host "Flask is already running at $siteUrl"
        return
    }

    Initialize-Environment
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 5000)
    try { $listener.Start() }
    catch { throw 'Port 5000 is already in use.' }
    finally { $listener.Stop() }

    New-Item -ItemType Directory -Force -Path $runtimePath | Out-Null
    $server = Start-Process -FilePath $venvPython -ArgumentList '-m flask --app app run --host 127.0.0.1 --port 5000 --no-reload --no-debugger' `
        -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $runtimePath 'flask.log') -RedirectStandardError $errorLog
    try {
        @{
            processId = $server.Id
            startedAt = [string]$server.StartTime.ToUniversalTime().Ticks
        } | ConvertTo-Json | Set-Content -LiteralPath $statePath
        for ($attempt = 0; $attempt -lt 20; $attempt++) {
            if ($server.HasExited) { break }
            try {
                Invoke-WebRequest -Uri $siteUrl -UseBasicParsing -TimeoutSec 1 | Out-Null
                Write-Host "Flask is running at $siteUrl"
                return
            }
            catch { Start-Sleep -Milliseconds 250 }
        }
        throw "Flask did not start. See $errorLog"
    }
    catch {
        if (-not $server.HasExited) { Stop-ServerProcess $server }
        else { Remove-Item -LiteralPath $statePath -ErrorAction SilentlyContinue }
        throw
    }
}

try {
    switch ($Action) {
        'setup' { Initialize-Environment }
        'start' { Start-Server }
        'close' {
            $server = Get-ServerProcess
            if ($server) { Stop-ServerProcess $server }
            else { Write-Host 'Flask is already stopped.' }
        }
    }
}
catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
}
