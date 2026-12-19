$ErrorActionPreference = 'Stop'

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$webDirectory = Join-Path $repositoryRoot 'web'
$baseUrl = $null
$serverProcess = $null

function Test-SkillSathiWebApp([string]$Url) {
    try {
        $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 5
        return $response.StatusCode -eq 200 -and $response.Content.Contains('/src/main.tsx')
    } catch {
        $networkErrorTypes = @(
            'System.Net.WebException',
            'System.Net.Http.HttpRequestException',
            'System.Threading.Tasks.TaskCanceledException',
            'Microsoft.PowerShell.Commands.HttpResponseException'
        )
        if ($_.Exception.GetType().FullName -in $networkErrorTypes) {
            return $false
        }

        throw
    }
}

foreach ($port in 5173..5199) {
    $candidateUrl = "http://127.0.0.1:$port"

    $listeners = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
    if ($listeners.Count -gt 0) {
        if (Test-SkillSathiWebApp $candidateUrl) {
            $baseUrl = $candidateUrl
            break
        }
    } else {
        $baseUrl = $candidateUrl
        break
    }
}

if ($null -eq $baseUrl) {
    throw 'No available localhost port between 5173 and 5199. Close an unrelated service and press F5 again.'
}

$serverReady = Test-SkillSathiWebApp $baseUrl

if (-not $serverReady) {
    $npmCommand = Get-Command npm.cmd -ErrorAction Stop
    $logDirectory = Join-Path $PSScriptRoot 'build'
    New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null
    $port = ([uri]$baseUrl).Port
    $stdoutLog = Join-Path $logDirectory 'vite.stdout.log'
    $stderrLog = Join-Path $logDirectory 'vite.stderr.log'
    $arguments = @(
        '--prefix', "`"$webDirectory`"",
        'run', 'dev', '--',
        '--host', '127.0.0.1',
        '--port', "$port",
        '--strictPort',
        '--bypass-lock'
    )

    $serverProcess = Start-Process -FilePath $npmCommand.Source `
        -ArgumentList $arguments `
        -WorkingDirectory $repositoryRoot `
        -WindowStyle Hidden `
        -RedirectStandardOutput $stdoutLog `
        -RedirectStandardError $stderrLog `
        -PassThru

    for ($attempt = 0; $attempt -lt 45; $attempt++) {
        Start-Sleep -Seconds 1
        if (Test-SkillSathiWebApp $baseUrl) {
            $serverReady = $true
            break
        }

        if ($serverProcess.HasExited) {
            break
        }
    }
}

if (-not $serverReady) {
    $serverLogs = @()
    foreach ($logPath in @($stdoutLog, $stderrLog)) {
        if (Test-Path $logPath) {
            $serverLogs += Get-Content $logPath
        }
    }

    if ($serverLogs.Count -gt 0) {
        $serverLogs | Write-Error
    }

    throw "Skill Sathi did not start at $baseUrl. Check the Vite log files under selenium-tests\build."
}

Write-Host "Skill Sathi is available at $baseUrl"
Write-Host 'Starting Selenium TestNG tests in visible Chrome...'

$gradleWrapper = Join-Path $repositoryRoot 'android\gradlew.bat'
& $gradleWrapper -p $PSScriptRoot test --rerun-tasks "-DbaseUrl=$baseUrl" -Dheadless=false -DdemoPauseSeconds=2
exit $LASTEXITCODE
