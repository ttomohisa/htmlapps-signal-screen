$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

$targetCheck = Join-Path $PSScriptRoot "check-release-target.ps1"
$commit = "a" * 40
$other = "b" * 40
$annotation = "c" * 40
$tag = "v1.1.1"
$ref = "refs/tags/$tag"

function git {
  if ($args.Count -ne 6 -or $args[0] -ne "ls-remote" -or $args[1] -ne "--exit-code" -or $args[2] -ne "--tags" -or $args[3] -ne "origin" -or $args[4] -ne $ref -or $args[5] -ne "${ref}^{}") {
    throw "Bad Git invocation: $args"
  }
  $global:LASTEXITCODE = $releaseGuardCase.Code
  $releaseGuardCase.Response
}

$cases = @(
  @{ Name = "unused tag"; Code = 2; Response = @(); ErrorText = "" },
  @{ Name = "same lightweight tag"; Code = 0; Response = @("$commit`t$ref"); ErrorText = "" },
  @{ Name = "same annotated tag"; Code = 0; Response = @("$annotation`t$ref", "$commit`t${ref}^{}"); ErrorText = "" },
  @{ Name = "wrong lightweight tag"; Code = 0; Response = @("$other`t$ref"); ErrorText = "points to" },
  @{ Name = "wrong annotated tag"; Code = 0; Response = @("$annotation`t$ref", "$other`t${ref}^{}"); ErrorText = "points to" },
  @{ Name = "unrelated ref"; Code = 0; Response = @("$commit`trefs/tags/unrelated"); ErrorText = "Unexpected remote tag response" },
  @{ Name = "bad remote lookup"; Code = 128; Response = @(); ErrorText = "Could not verify" }
)
foreach ($case in $cases) {
  $releaseGuardCase = $case
  $failure = ""
  try {
    & $targetCheck -Tag $tag -Commit $commit
  } catch {
    $failure = $_.Exception.Message
  }
  if (($case.ErrorText -eq "" -and $failure) -or ($case.ErrorText -ne "" -and $failure -notlike "*$($case.ErrorText)*")) {
    throw "$($case.Name) failed: $failure (expected '$($case.ErrorText)')"
  }
}
$global:LASTEXITCODE = 0
Write-Host "[OK] Release tag target guard: $($cases.Count) scenarios."
