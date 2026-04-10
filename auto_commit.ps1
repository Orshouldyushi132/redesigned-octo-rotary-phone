param(
  [string]$Message,
  [switch]$Push
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Invoke-Git {
  param(
    [Parameter(Mandatory = $true)]
    [string[]]$Arguments
  )

  $stdoutPath = [System.IO.Path]::GetTempFileName()
  $stderrPath = [System.IO.Path]::GetTempFileName()

  function Quote-Argument {
    param([string]$Value)

    if ($null -eq $Value -or $Value.Length -eq 0) {
      return '""'
    }

    if ($Value -match '[\s",]') {
      return '"' + ($Value -replace '(\\*)"', '$1$1\"') + '"'
    }

    return $Value
  }

  try {
    $argumentString = ($Arguments | ForEach-Object { Quote-Argument $_ }) -join " "
    $process = Start-Process `
      -FilePath "git" `
      -ArgumentList $argumentString `
      -NoNewWindow `
      -Wait `
      -PassThru `
      -RedirectStandardOutput $stdoutPath `
      -RedirectStandardError $stderrPath

    $stdout = if (Test-Path $stdoutPath) { Get-Content -Raw $stdoutPath } else { "" }
    $stderr = if (Test-Path $stderrPath) { Get-Content -Raw $stderrPath } else { "" }

    if (-not [string]::IsNullOrWhiteSpace($stderr)) {
      Write-Host ($stderr.Trim())
    }

    if ($process.ExitCode -ne 0) {
      throw "git $($Arguments -join ' ') failed.`n$stdout$stderr"
    }

    return $stdout -split "`r?`n"
  }
  finally {
    Remove-Item -LiteralPath $stdoutPath, $stderrPath -ErrorAction SilentlyContinue
  }
}

function Get-ChangedFiles {
  $statusLines = & git status --porcelain
  if ($LASTEXITCODE -ne 0) {
    throw "git status failed."
  }

  $files = @()
  foreach ($line in $statusLines) {
    if ([string]::IsNullOrWhiteSpace($line)) {
      continue
    }

    $path = $line.Substring(3)
    if ($path.Contains(" -> ")) {
      $path = $path.Split(" -> ")[-1]
    }
    $files += $path
  }

  return $files | Sort-Object -Unique
}

function Join-Subjects {
  param(
    [string[]]$Items
  )

  $clean = $Items | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -Unique
  if ($clean.Count -eq 0) {
    return "update project files"
  }
  if ($clean.Count -eq 1) {
    return $clean[0]
  }
  if ($clean.Count -eq 2) {
    return "$($clean[0]) and $($clean[1])"
  }

  return "$($clean[0]), $($clean[1]), and $($clean[2])"
}

function New-AutoCommitMessage {
  param(
    [string[]]$Files,
    [string]$DiffText
  )

  $subjects = New-Object System.Collections.Generic.List[string]
  $docOnly = $true
  $opsOnly = $true

  foreach ($file in $Files) {
    if ($file -notmatch '\.md$') {
      $docOnly = $false
    }
    if ($file -notmatch '(\.ps1|\.cmd|\.gitignore|\.md)$') {
      $opsOnly = $false
    }
  }

  if ($Files -contains "auto_commit.ps1" -or $Files -contains "auto_commit.cmd") {
    $subjects.Add("add commit automation")
  }

  if ($Files -contains ".gitignore") {
    $subjects.Add("ignore local cache files")
  }

  $clientFiles = @("index.html", "styles.css", "app.js")
  if ($Files | Where-Object { $clientFiles -contains $_ }) {
    if ($DiffText -match 'tutorial|HQ|legend|formulaTokens|playerBase|shopSummary|frontTarget') {
      $subjects.Add("refresh gameplay UI")
    } else {
      $subjects.Add("update game client")
    }
  }

  if ($Files -contains "server.py") {
    if ($DiffText -match 'oracle|OPENAI_API_KEY|responses') {
      $subjects.Add("refine oracle integration")
    } else {
      $subjects.Add("update local server")
    }
  }

  if ($Files -contains "README.md") {
    if ($subjects.Count -gt 0) {
      $subjects.Add("document setup")
    } else {
      $subjects.Add("update docs")
    }
  }

  if ($subjects.Count -eq 0) {
    $topFiles = $Files | Select-Object -First 2 | ForEach-Object { "update $_" }
    foreach ($item in $topFiles) {
      $subjects.Add($item)
    }
  }

  $type = "feat"
  if ($docOnly) {
    $type = "docs"
  } elseif ($opsOnly -and -not ($Files | Where-Object { $_ -in @("index.html", "styles.css", "app.js", "server.py") })) {
    $type = "chore"
  }

  return "${type}: $(Join-Subjects -Items $subjects)"
}

$insideRepo = & git rev-parse --is-inside-work-tree 2>$null
if ($LASTEXITCODE -ne 0 -or $insideRepo.Trim() -ne "true") {
  throw "Current directory is not inside a git repository."
}

$changedFiles = Get-ChangedFiles
if ($changedFiles.Count -eq 0) {
  Write-Host "No changes to commit."
  exit 0
}

Invoke-Git -Arguments @("add", "-A") | Out-Null

if ([string]::IsNullOrWhiteSpace($Message)) {
  $cachedDiff = Invoke-Git -Arguments @("diff", "--cached", "--no-color", "--unified=0")
  $Message = New-AutoCommitMessage -Files $changedFiles -DiffText ($cachedDiff -join "`n")
}

Invoke-Git -Arguments @("commit", "-m", $Message) | Out-Null
Write-Host "Committed with message: $Message"

if ($Push) {
  Invoke-Git -Arguments @("push") | Out-Null
  Write-Host "Pushed current branch."
}
