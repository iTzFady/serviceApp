#!/usr/bin/env bash
set -euo pipefail

platform=${1:-}
screen=${2:-}
if [[ ! $screen =~ ^[a-z0-9]+(-[a-z0-9]+)*$ || ! $platform =~ ^(android|ios)$ ]]; then
  echo "Usage: $0 {android|ios} screen-name" >&2
  exit 2
fi

root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
destination="$root/docs/screenshots/$platform/$screen.png"
if [[ -e $destination ]]; then
  echo "The screenshot already exists at $destination." >&2
  exit 1
fi

temporary=$(mktemp "$root/docs/screenshots/$platform/.capture.XXXXXX")
trap 'rm -f "$temporary"' EXIT

case $platform in
  android) adb exec-out screencap -p > "$temporary" ;;
  ios) xcrun simctl io booted screenshot --type=png "$temporary" ;;
esac

signature=$(od -An -tx1 -N8 "$temporary" | tr -d ' \n')
if [[ $signature != 89504e470d0a1a0a ]]; then
  echo "The device did not return a PNG screenshot." >&2
  exit 1
fi

mv "$temporary" "$destination"
printf 'Captured %s\n' "$destination"
