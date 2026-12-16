param(
  [Parameter(Mandatory)]
  [ValidatePattern('^v\d+\.\d+\.\d+$')]
  [string]$Tag,
  [Parameter(Mandatory)]
  [ValidatePattern('^[0-9a-f]{40}$')]
  [string]$Commit
)
$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest
# ls-remote exits 2 for an unused tag. Other errors must stop publication.
$PSNativeCommandUseErrorActionPreference = $false
$ref = "refs/tags/$Tag"
$peeled = "${ref}^{}"
$lines = @(git ls-remote --exit-code --tags origin $ref $peeled)
$result = $LASTEXITCODE
if ($result -eq 2 -and $lines.Count -eq 0) {
  Write-Host "Tag $Tag is unused; GitHub may create it at $Commit."
  return
}
if ($result -ne 0) { throw "Could not verify the remote tag target for $Tag (git exit $result)." }
$tags = @{}
foreach ($line in $lines) {
  if ($line -notmatch '^([0-9a-f]{40})\t(.+)$') { throw "Unexpected remote tag response for $Tag." }
  $oid = $Matches[1]
  $name = $Matches[2]
  if (($name -ne $ref -and $name -ne $peeled) -or $tags.ContainsKey($name)) {
    throw "Unexpected remote tag response for $Tag."
  }
  $tags[$name] = $oid
}
if (-not $tags.ContainsKey($ref)) { throw "Unexpected remote tag response for $Tag." }
$target = if ($tags.ContainsKey($peeled)) { $tags[$peeled] } else { $tags[$ref] }
if ($target -ne $Commit) { throw "Tag $Tag points to $target, not $Commit. No release was published." }
Write-Host "Tag $Tag already points to $Commit."
