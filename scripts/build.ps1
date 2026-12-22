# Windows: needs Docker Desktop. Usage: .\scripts\build.ps1 [-Clean] [shield ...]
param([switch]$Clean, [Parameter(ValueFromRemainingArguments)]$Only)
$repo = (Resolve-Path "$PSScriptRoot\..").Path
$flags = @(); if ($Clean) { $flags += "--clean" }
docker run --rm -e IN_ZMK_DOCKER=1 -v "${repo}:/repo" -w /repo zmkfirmware/zmk-build-arm:3.5-branch bash scripts/build.sh @flags @Only
