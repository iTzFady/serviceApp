#!/usr/bin/env bash
# Upload the packaged API to MonsterASP over SFTP and verify the published site.
# Usage: ./scripts/deploy-monsterasp.sh <artifact-dir> <commit-sha>
#        ./scripts/deploy-monsterasp.sh --verify
set -euo pipefail
umask 077

site_from_env() {
  : "${MONSTERASP_SITE_URL:?Configure MONSTERASP_SITE_URL}"
  site=${MONSTERASP_SITE_URL%/}
  if [[ ! $site =~ ^https://[A-Za-z0-9][A-Za-z0-9.-]+$ ]]; then
    echo "MONSTERASP_SITE_URL must be an HTTPS origin, for example https://site.example.com." >&2
    exit 2
  fi
}

work=$(mktemp -d "${TMPDIR:-/tmp}/service-monsterasp.XXXXXX")
trap 'rm -rf "$work"' EXIT

http_code=
body=
probe() {
  http_code=$(curl --proto '=https' --silent --connect-timeout 4 --max-time 12 \
    -o "$work/body" -w '%{http_code}' "$1" 2>/dev/null) || http_code=000
  body=$(head -c 4000 "$work/body" 2>/dev/null || true)
  body=${body%$'\n'}
}

describe() {
  local text=${1//$'\r'/}
  text=${text//$'\n'/ }
  if [[ -z $text ]]; then
    printf '(empty)'
  else
    printf '%s' "${text:0:80}"
  fi
}

explain() {
  local root_code=$1 root_body=$2 live_code=$3 ready_code=$4 rev_code=$5 expected=$6
  if [[ $root_code == 000 ]]; then
    printf '  %s\n' "The site did not answer over HTTPS. Check that it is started and that its certificate is valid."
  elif grep -qi 'monsterasp' <<<"$root_body"; then
    printf '  %s\n' "The site answers with the MonsterASP placeholder page, so IIS is not running the published app."
    printf '  %s\n' "Set Scripting to .NET 10 with the InProcess hosting model, start the site, and confirm that"
    printf '  %s\n' "MONSTERASP_SITE_URL is the domain of the website whose /wwwroot receives this upload."
  elif [[ $live_code == 404 ]]; then
    printf '  %s\n' "The document root answered but has no /health/live, so the upload did not reach the served root."
    printf '  %s\n' "Confirm that the SFTP account on the Deploy page belongs to the same website as this domain."
  elif [[ $live_code == 200 && $ready_code != 200 ]]; then
    printf '  %s\n' "The app is running but readiness failed. Check ConnectionStrings__DefaultConnection and the database."
  elif [[ -n $expected && $rev_code != 200 ]]; then
    printf '  %s\n' "The revision file is missing, so the served root does not contain the uploaded package."
  fi
  if [[ -n $expected ]]; then
    printf '  %s\n' "Uploaded files; inspect IIS logs and the site's environment variables before retrying."
  fi
}

check_site() {
  local expected=$1 failed=0
  probe "$site/health/live"
  local live_code=$http_code live_body=$body
  probe "$site/health/ready"
  local ready_code=$http_code ready_body=$body
  probe "$site/"
  local root_code=$http_code root_body=$body
  local rev_code=- rev_body=
  if [[ -n $expected ]]; then
    probe "$site/deployed-revision.txt"
    rev_code=$http_code rev_body=$body
  fi

  [[ $live_code == 200 && $live_body == Healthy ]] || failed=1
  [[ $ready_code == 200 && $ready_body == Healthy ]] || failed=1
  [[ $root_code == 200 ]] || failed=1
  if [[ -n $expected ]] && [[ $rev_code != 200 || $rev_body != "$expected" ]]; then failed=1; fi
  (( failed == 0 )) && return 0

  {
    printf 'Site checks failed for %s\n' "$site"
    printf '  %-10s %-4s %s\n' liveness "$live_code" "$(describe "$live_body")"
    printf '  %-10s %-4s %s\n' readiness "$ready_code" "$(describe "$ready_body")"
    printf '  %-10s %-4s %s\n' root "$root_code" "$(describe "$root_body")"
    if [[ -n $expected ]]; then
      printf '  %-10s %-4s %s\n' revision "$rev_code" "expected $expected, received $(describe "$rev_body")"
    fi
  } >&2
  explain "$root_code" "$root_body" "$live_code" "$ready_code" "$rev_code" "$expected"
  return 1
}

if [[ ${1:-} == --verify ]]; then
  site_from_env
  if diagnostics=$(check_site "" 2>&1); then
    printf 'Site checks passed for %s\n' "$site"
    exit 0
  fi
  printf '%s\n' "$diagnostics" >&2
  exit 1
fi

artifact_dir=${1:?Pass the directory containing the MonsterASP build artifact, or --verify}
revision=${2:?Pass the Git commit SHA}
: "${MONSTERASP_SITE_URL:?Configure MONSTERASP_SITE_URL}"
: "${MONSTERASP_SFTP_HOST:?Configure MONSTERASP_SFTP_HOST}"
: "${MONSTERASP_SFTP_USER:?Configure MONSTERASP_SFTP_USER}"
: "${LFTP_PASSWORD:?Configure MONSTERASP_SFTP_PASSWORD}"
: "${MONSTERASP_SFTP_KNOWN_HOSTS:?Configure MONSTERASP_SFTP_KNOWN_HOSTS}"
site_from_env

host=$MONSTERASP_SFTP_HOST
port=${MONSTERASP_SFTP_PORT:-22}
if [[ ! $host =~ ^[A-Za-z0-9][A-Za-z0-9.-]+$ ||
      ! $port =~ ^[1-9][0-9]{0,4}$ ]] || (( port > 65535 )); then
  echo "Configure an SFTP hostname and valid port." >&2
  exit 2
fi
if [[ ! $MONSTERASP_SFTP_USER =~ ^[A-Za-z0-9_][A-Za-z0-9_.@-]*$ ||
      ! $revision =~ ^[0-9a-f]{40}$ ]]; then
  echo "Check the SFTP username and build revision." >&2
  exit 2
fi

artifact_dir=$(cd "$artifact_dir" && pwd)
(cd "$artifact_dir" && sha256sum --check SHA256SUMS)

stage=$work/stage
mkdir -p "$stage"
unzip -q "$artifact_dir/service-monsterasp.zip" -d "$stage/site"
test -s "$stage/site/web.config"
test -s "$stage/site/ServiceApp.dll"
test -d "$stage/site/wwwroot"
printf '%s\n' "$revision" > "$stage/site/wwwroot/deployed-revision.txt"
printf '%s\n' "$MONSTERASP_SFTP_KNOWN_HOSTS" > "$stage/known_hosts"
host_entry=$host
if [[ $port != 22 ]]; then host_entry="[$host]:$port"; fi
if ! ssh-keygen -F "$host_entry" -f "$stage/known_hosts" >/dev/null; then
  echo "The pinned known_hosts entry does not match the SFTP hostname and port." >&2
  exit 2
fi

cat > "$stage/app_offline.htm" <<'HTML'
<!doctype html><html lang="en"><meta charset="utf-8"><title>Service maintenance</title><h1>Service is being updated</h1><p>Please try again in a few minutes.</p></html>
HTML
cat > "$stage/connection.lftp" <<EOF_LFTP
set cmd:fail-exit yes
set net:max-retries 2
set net:timeout 20s
set sftp:auto-confirm no
set sftp:connect-program "ssh -a -x -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$stage/known_hosts -o GlobalKnownHostsFile=/dev/null -o ConnectTimeout=10"
open --env-password -u "$MONSTERASP_SFTP_USER" "sftp://$host:$port"
cd /wwwroot
lcd "$stage"
EOF_LFTP

run_sftp() {
  cat "$stage/connection.lftp" - > "$stage/transfer.lftp"
  lftp -f "$stage/transfer.lftp" </dev/null
}

# Keep maintenance already scheduled by another operator intact.
entries=$(run_sftp <<'LFTP'
cls -1a
LFTP
)
if grep -Fxiq app_offline.htm <<<"$entries"; then
  run_sftp <<'LFTP'
get app_offline.htm -o existing-offline.htm
LFTP
  if ! cmp -s "$stage/app_offline.htm" "$stage/existing-offline.htm"; then
    echo "The site is already offline for a different maintenance operation." >&2
    exit 1
  fi
else
  run_sftp <<'LFTP'
put app_offline.htm
LFTP
fi

echo "Maintenance page is active. If upload is interrupted, rerun a verified deployment or restore the prior files before bringing the site back."
sleep 10
run_sftp <<'LFTP'
mirror --reverse --transfer-all --no-perms --no-symlinks --overwrite --max-errors=1 --exclude-glob wwwroot/chat/ --exclude-glob wwwroot/uploads/ --exclude-glob wwwroot/profilePictures/ site .
rm app_offline.htm
LFTP

for ((attempt = 1; attempt <= 12; attempt++)); do
  if diagnostics=$(check_site "$revision" 2>&1); then
    printf 'Verified revision %s on %s\n' "$revision" "$site"
    exit 0
  fi
  sleep 5
done

printf '%s\n' "$diagnostics" >&2
echo "Uploaded files but could not verify the new revision, landing page, and health checks." >&2
echo "Run './scripts/deploy-monsterasp.sh --verify' after fixing the site, or restore the previous package." >&2
exit 1
