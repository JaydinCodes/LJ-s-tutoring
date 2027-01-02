# Read-only pre-class gate. Run from a staffed operator workstation.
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
try {
    $env:SUPABASE_URL = $url
    $env:SUPABASE_ANON_KEY = $key
    $env:PRODUCTION_ORIGINS = 'https://projectodysseus.live,https://admin.projectodysseus.live,https://tutor.projectodysseus.live,https://student.projectodysseus.live'
    & node (Join-Path $repoRoot 'scripts/probe-production-health.cjs')
    $healthExit = $LASTEXITCODE
    & node (Join-Path $repoRoot 'scripts/verify-production-security-headers.cjs')
    $headersExit = $LASTEXITCODE
} finally {
    foreach ($name in $previous.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process')
    }
}

if ($healthExit -ne 0 -or $headersExit -ne 0) {
    [Console]::Error.WriteLine('Public pre-class checks require review. Follow the production incident runbook.')
    exit 1
}
Write-Output 'Public pre-class checks passed. Record the synthetic role journey and alert coverage before clearing the class.'
