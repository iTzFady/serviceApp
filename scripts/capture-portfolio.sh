#!/usr/bin/env bash
set -euo pipefail

platform=${1:-}
if [[ "$platform" != android && "$platform" != ios ]]; then
  printf 'Usage: %s {android|ios}\n' "$0" >&2
  exit 2
fi

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
printf 'Use a running demo build and keep personal data and credentials off-screen.\n'
printf 'For each screen, press Enter to capture, s to skip, or q to finish.\n\n'

while IFS='|' read -r filename instruction; do
  printf '%s\n> ' "$instruction"
  IFS= read -r reply </dev/tty || exit 0
  case $reply in
    q|Q) break ;;
    s|S) continue ;;
    "") "$script_dir/capture-screenshot.sh" "$platform" "$filename" ;;
    *) printf 'Skipped %s.\n' "$filename" ;;
  esac
done <<'SCREENS'
sign-in|Open sign-in and leave both fields blank.
customer-home|Sign in with the demo customer and open Home.
worker-search|Search for a service such as سباك and show a matching worker.
request-details|Open a demo request and show its details.
worker-requests|Switch to the demo worker and show the incoming requests.
chat|Open a conversation with only demo messages.
request-history|Open the history after completing a demo request.
notifications|Open notifications with synthetic data.
SCREENS
