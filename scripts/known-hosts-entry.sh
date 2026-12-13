#!/usr/bin/env bash
# Print the known-hosts entry pinned by the MonsterASP deploy workflow.
# Fingerprints go to stderr so only the entry itself ends up in the secret.
# Usage: ./scripts/known-hosts-entry.sh HOST [PORT]
set -euo pipefail

host=${1:?Usage: $0 HOST [PORT]}
port=${2:-22}

if [[ ! $host =~ ^[A-Za-z0-9][A-Za-z0-9.-]+$ ]]; then
  echo "Pass the server name from the Deploy page, without a scheme or path." >&2
  exit 2
fi
if [[ ! $port =~ ^[1-9][0-9]{0,4}$ ]] || (( port > 65535 )); then
  echo "Port must be between 1 and 65535." >&2
  exit 2
fi

entry=$host
if [[ $port != 22 ]]; then entry="[$host]:$port"; fi

dir=$(mktemp -d "${TMPDIR:-/tmp}/known-hosts.XXXXXX")
trap 'rm -rf "$dir"' EXIT

if ! ssh-keyscan -T 10 -p "$port" -t rsa,ecdsa,ed25519 "$host" >"$dir/raw" 2>/dev/null; then
  echo "Could not scan $host:$port. Check the SFTP port on the Deploy page; SSH answers on 22 when the page lists no separate port." >&2
  exit 1
fi
grep -v '^#' "$dir/raw" | sort -u >"$dir/known_hosts" || true
if [[ ! -s $dir/known_hosts ]]; then
  echo "No host keys returned for $host:$port." >&2
  exit 1
fi

if ! ssh-keygen -F "$entry" -f "$dir/known_hosts" >/dev/null; then
  echo "Scanned keys do not list $entry." >&2
  exit 1
fi

cat >&2 <<'TEXT'
Compare these fingerprints with the host key reported by MonsterASP support or
shown once by an SFTP client you trust. Store the entry only after they match.
TEXT
ssh-keygen -lf "$dir/known_hosts" >&2
cat "$dir/known_hosts"
