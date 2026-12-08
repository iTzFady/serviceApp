#!/usr/bin/env bash
set -euo pipefail
umask 077

artifact_dir=${1:?Pass the directory containing the MonsterASP build artifact}
revision=${2:?Pass the Git commit SHA}
: "${MONSTERASP_SITE_URL:?Configure MONSTERASP_SITE_URL}"
: "${MONSTERASP_SFTP_HOST:?Configure MONSTERASP_SFTP_HOST}"
: "${MONSTERASP_SFTP_USER:?Configure MONSTERASP_SFTP_USER}"
: "${LFTP_PASSWORD:?Configure MONSTERASP_SFTP_PASSWORD}"
: "${MONSTERASP_SFTP_KNOWN_HOSTS:?Configure MONSTERASP_SFTP_KNOWN_HOSTS}"

host=$MONSTERASP_SFTP_HOST
port=${MONSTERASP_SFTP_PORT:-22}
site=${MONSTERASP_SITE_URL%/}
if [[ ! $host =~ ^[A-Za-z0-9][A-Za-z0-9.-]+$ ||
      ! $port =~ ^[1-9][0-9]{0,4}$ ]] || (( port > 65535 )); then
  echo "Configure an SFTP hostname and valid port." >&2
  exit 2
fi
if [[ ! $MONSTERASP_SFTP_USER =~ ^[A-Za-z0-9_][A-Za-z0-9_.@-]*$ ||
      ! $site =~ ^https://[A-Za-z0-9][A-Za-z0-9.-]+$ ||
      ! $revision =~ ^[0-9a-f]{40}$ ]]; then
  echo "Check the SFTP username, HTTPS site origin, and build revision." >&2
  exit 2
fi

artifact_dir=$(cd "$artifact_dir" && pwd)
(cd "$artifact_dir" && sha256sum --check SHA256SUMS)

stage=$(mktemp -d /tmp/service-monsterasp.XXXXXX)
trap 'rm -rf "$stage"' EXIT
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

probe() {
  curl --proto '=https' --fail --silent --connect-timeout 4 --max-time 8 "$@"
}
for ((attempt = 1; attempt <= 12; attempt++)); do
  if [[ $(probe -H 'Cache-Control: no-cache' "$site/deployed-revision.txt?sha=$revision") == "$revision" &&
        $(probe "$site/health/live") == Healthy &&
        $(probe "$site/health/ready") == Healthy &&
        $(probe -o /dev/null -w '%{http_code}' "$site/") == 200 ]]; then
    printf 'Verified revision %s on %s\n' "$revision" "$site"
    exit 0
  fi
  sleep 5
done

echo "Uploaded files but could not verify the new revision, landing page, and health checks. Inspect IIS logs and restore the previous package if needed." >&2
exit 1
