# Read-only pre-class gate and optional five-minute watch for a staffed class.
param([ValidateScript({ $_ -ge 0 })][int]$WatchMinutes = 0)

$ErrorActionPreference = 'Stop'
$repoRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
[void](Get-Command node -ErrorAction Stop)
$spec = [IO.File]::ReadAllText((Join-Path $repoRoot '.do/app.yaml'))
$url = [regex]::Match($spec, 'https://[a-z]+\.supabase\.co').Value
$key = [regex]::Match($spec, 'ey[\w.-]+(?=\s)').Value
if (!$url -or !$key) { throw 'The deployment spec needs its browser-public Supabase configuration.' }

$previous = @{
    SUPABASE_URL = $env:SUPABASE_URL
    SUPABASE_ANON_KEY = $env:SUPABASE_ANON_KEY
    PRODUCTION_ORIGINS = $env:PRODUCTION_ORIGINS
}

function Invoke-PublicChecks {
    $details = @(& node (Join-Path $repoRoot 'scripts/probe-production-health.cjs'))
    $healthExit = $LASTEXITCODE
    $details += @(& node (Join-Path $repoRoot 'scripts/verify-production-security-headers.cjs'))
    $headersExit = $LASTEXITCODE
    [pscustomobject]@{ Healthy = ($healthExit -eq 0 -and $headersExit -eq 0); Details = $details }
}

function Write-MonitorAlert([string]$Message) {
    [Console]::Write([char]7)
    Write-Warning $Message
}

try {
    $env:SUPABASE_URL = $url
    $env:SUPABASE_ANON_KEY = $key
    $env:PRODUCTION_ORIGINS = 'https://projectodysseus.live,https://admin.projectodysseus.live,https://tutor.projectodysseus.live,https://student.projectodysseus.live'
    if ($WatchMinutes -eq 0) {
        $result = Invoke-PublicChecks
        $result.Details
        if (!$result.Healthy) {
            [Console]::Error.WriteLine('Public pre-class checks require review. Follow the production incident runbook.')
            exit 1
        }
        Write-Output 'Public pre-class checks passed. Record the synthetic role journey and alert coverage before clearing the class.'
        exit 0
    }

    $endsAt = (Get-Date).ToUniversalTime().AddMinutes($WatchMinutes)
    $previousHealthy = $null
    $lastSample = $null
    $hadProblem = $false
    do {
        $checkStarted = (Get-Date).ToUniversalTime()
        if ($null -ne $lastSample -and $checkStarted -gt $lastSample.AddMinutes(6)) {
            Write-MonitorAlert ("${checkStarted}: no public sample arrived in the past six minutes. Review the coverage gap.")
            $hadProblem = $true
        }

        $result = Invoke-PublicChecks
        $lastSample = (Get-Date).ToUniversalTime()
        $timestamp = $lastSample.ToString('o')
        if ($result.Healthy) {
            $state = if ($previousHealthy -eq $false) { 'public checks recovered' } else { 'public checks healthy' }
            Write-Output "${timestamp} $state"
        } else {
            if ($previousHealthy -ne $false) {
                Write-MonitorAlert "${timestamp} public checks require review. Follow the production incident runbook."
            }
            $result.Details
            $hadProblem = $true
        }
        $previousHealthy = $result.Healthy

        # Target five minutes between check starts, including probe execution time.
        $nextCheck = $checkStarted.AddMinutes(5)
        $wait = [Math]::Min(($nextCheck - $lastSample).TotalMilliseconds, ($endsAt - $lastSample).TotalMilliseconds)
        if ($wait -gt 0) { Start-Sleep -Milliseconds ([int][Math]::Ceiling($wait)) }
    } while ((Get-Date).ToUniversalTime() -lt $endsAt)

    if ((Get-Date).ToUniversalTime() -gt $lastSample.AddMinutes(6)) {
        Write-MonitorAlert 'Monitoring was stale at the end of the watch. Review the final class window.'
        $hadProblem = $true
    }
    if ($hadProblem) { exit 1 }
} finally {
    foreach ($name in $previous.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process')
    }
}
