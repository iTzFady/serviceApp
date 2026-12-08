#!/usr/bin/env bash
set -euo pipefail

root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
output="$root/artifacts/monsterasp"
mkdir -p "$output"
stage=$(mktemp -d "$output/.package.XXXXXX")
trap 'rm -rf "$stage"' EXIT

project="$root/apps/api/ServiceApp.csproj"
flags=()
if [[ "${1:-}" == --no-restore ]]; then
  flags+=(--no-restore)
elif [[ $# -gt 0 ]]; then
  echo "Usage: $0 [--no-restore]" >&2
  exit 2
fi

dotnet publish "$project" -c Release -p:PublishProfile=MonsterAsp -o "$stage/site" ${flags[@]+"${flags[@]}"}
test -s "$stage/site/web.config"
test -s "$stage/site/ServiceApp.dll"
test -s "$stage/site/wwwroot/landing/site.css"

# The design-time factory builds the EF model. Script generation never connects.
export ConnectionStrings__DefaultConnection='Host=localhost;Database=script_generation_only'
(
  cd "$root/apps/api"
  if [[ -n "${SERVICE_EF:-}" ]]; then
    ef=("$SERVICE_EF")
  else
    dotnet tool restore
    ef=(dotnet ef)
  fi
  "${ef[@]}" migrations has-pending-model-changes --configuration Release --no-build
  "${ef[@]}" migrations script --idempotent --configuration Release --no-build --output "$stage/migrations.sql"
)
test -s "$stage/migrations.sql"

(
  cd "$stage/site"
  zip -qr "$stage/service-monsterasp.zip" .
)
(
  cd "$stage"
  if command -v sha256sum >/dev/null; then
    sha256sum service-monsterasp.zip migrations.sql > SHA256SUMS
  else
    shasum -a 256 service-monsterasp.zip migrations.sql > SHA256SUMS
  fi
)
for file in service-monsterasp.zip migrations.sql SHA256SUMS; do
  mv "$stage/$file" "$output/$file"
done
printf 'Prepared MonsterASP package in %s\n' "$output"
