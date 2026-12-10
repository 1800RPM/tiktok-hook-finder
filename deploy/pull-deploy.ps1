# Runs on the server laptop every 5 minutes (Scheduled Task "TikTok auto-deploy").
# Pulls master from GitHub. The client server reads files fresh and the API runs with
# `bun --watch`, so a pull is all it takes to go live.
# Live state the server writes (hooks.db, sound pools, recent topics) is not in git;
# it is backed up around the pull anyway, so a commit that ever touches it cannot wipe it.

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$log = Join-Path $repo 'deploy\deploy.log'
function Write-Log($msg) { "$(Get-Date -Format 's') $msg" | Add-Content -Path $log -Encoding utf8 }

Set-Location $repo
git fetch -q origin master
$local = (git rev-parse HEAD).Trim()
$remote = (git rev-parse origin/master).Trim()
if ($local -eq $remote) { exit 0 }

$live = @('server\data\hooks.db', 'server\data\trends_snapshot.json') +
    (Get-ChildItem 'server\data' -File | Where-Object { $_.Name -match '_(recent_topics|sound_pool|history)\.json$' } | ForEach-Object { "server\data\$($_.Name)" })
$backup = Join-Path $env:TEMP "tiktok-live-backup-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
New-Item -ItemType Directory -Force $backup | Out-Null
foreach ($f in $live) { if (Test-Path $f) { Copy-Item $f (Join-Path $backup (Split-Path $f -Leaf)) } }

$changed = git diff --name-only $local $remote
git pull -q --ff-only origin master
if ($LASTEXITCODE -ne 0) { Write-Log "pull FAILED at $local -> $remote (local edits on the laptop?)"; exit 1 }

foreach ($f in $live) {
    $saved = Join-Path $backup (Split-Path $f -Leaf)
    if ((Test-Path $saved) -and -not (Test-Path $f)) { Copy-Item $saved $f }
}

if ($changed -match '(^|/)(package\.json|bun\.lock)$') {
    bun install | Out-Null
    Push-Location server; bun install | Out-Null; Pop-Location
    Write-Log 'dependencies changed: bun install done'
}
Write-Log "deployed $($remote.Substring(0,7))"
