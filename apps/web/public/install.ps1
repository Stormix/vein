# Installs Vein for Claude Code and Codex on Windows x64.
#   irm https://vein.stormix.dev/install.ps1 | iex
# It downloads the latest release, checks its hash, unpacks it to %LOCALAPPDATA%\Programs\Vein, lists what
# Vein would change in Claude Code and Codex, and asks before it changes anything there.
& {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

    function Say-Failed($why) { Write-Host "$why Nothing was installed." -ForegroundColor Red }

    $source = if ($env:VEIN_INSTALL_FROM) { $env:VEIN_INSTALL_FROM } else { 'https://github.com/stormixlabs/vein/releases/latest/download' }
    $folder = Join-Path $env:LOCALAPPDATA 'Programs\Vein'
    $vein = Join-Path $folder 'vein.exe'
    $work = Join-Path ([IO.Path]::GetTempPath()) ("vein-install-" + [Guid]::NewGuid().ToString('N'))

    $chip = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
    if ($env:OS -ne 'Windows_NT' -or $chip -ne 'AMD64') {
        Say-Failed 'This script installs Vein on Windows x64. For Linux and macOS, see https://vein.stormix.dev/#install.'
        return
    }

    New-Item -ItemType Directory -Path $work | Out-Null
    try {
        $sums = Join-Path $work 'SHA256SUMS.txt'
        try {
            Invoke-WebRequest -UseBasicParsing -Uri "$source/SHA256SUMS.txt" -OutFile $sums
        } catch {
            if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 404) {
                Say-Failed 'Vein has no release to download yet.'
            } else {
                Say-Failed "Unable to reach the download: $($_.Exception.Message) Check your connection and try again."
            }
            return
        }
        $line = Get-Content $sums | Where-Object { $_ -match '^([0-9a-f]{64})\s+\*?(vein-[\w.\-]+-windows-x86_64\.zip)$' } | Select-Object -First 1
        if (-not $line) { Say-Failed 'The release has no package for Windows x64.'; return }
        $null = $line -match '^([0-9a-f]{64})\s+\*?(\S+)$'
        $wanted = $Matches[1]
        $name = $Matches[2]

        Write-Host "Downloading $name"
        $zip = Join-Path $work $name
        Invoke-WebRequest -UseBasicParsing -Uri "$source/$name" -OutFile $zip
        if ((Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant() -ne $wanted) {
            Say-Failed 'The download does not match its published hash. Try again later.'
            return
        }
        $new = Join-Path $work 'new'
        Expand-Archive -Path $zip -DestinationPath $new
        foreach ($part in 'vein.exe', 'vein-service.exe', 'skills') {
            if (-not (Test-Path (Join-Path $new $part))) { Say-Failed "The package has no $part."; return }
        }

        # A running service holds its own program open.
        if (Test-Path $vein) { & $vein service stop | Out-Null }
        New-Item -ItemType Directory -Path $folder -Force | Out-Null
        Copy-Item -Path (Join-Path $new '*') -Destination $folder -Recurse -Force
        Write-Host "Unpacked to $folder`n"
    } finally {
        Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
    }

    $changes = & $vein install --dry-run
    $changes | Write-Host
    if ($LASTEXITCODE -ne 0) { return }
    if (-not $changes) {
        & $vein service start
        Write-Host 'Vein is up to date.'
        return
    }
    Write-Host ''
    if ([Console]::IsInputRedirected) {
        Write-Host "Nothing in Claude Code or Codex has changed yet. To make these changes, run:`n  & `"$vein`" install --yes"
        return
    }
    if ((Read-Host 'Make these changes? (y/N)') -match '^\s*y(es)?\s*$') {
        & $vein install --yes
    } else {
        Write-Host "Nothing in Claude Code or Codex has changed. When you're ready, run:`n  & `"$vein`" install --yes"
    }
}
