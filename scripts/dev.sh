#!/usr/bin/env bash
set -euo pipefail
umask 077

usage() {
  cat <<'HELP'
Usage: ./scripts/dev.sh [--web | --android | --api-only] [--seed]

Starts the local PostgreSQL database, applies EF migrations, and runs the API.
Starts Expo for web by default. Android requires a running ADB device.
--seed adds a demo customer and worker to the local development database.

Optional ports: SERVICEAPP_API_PORT (5168), SERVICEAPP_EXPO_PORT (8081).
HELP
}

mode=web
seed=false
for option in "$@"; do
  case $option in
    --web|--android|--api-only) mode=${option#--} ;;
    --seed) seed=true ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
  esac
done

root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
api="$root/apps/api"
mobile="$root/apps/mobile"
state="$root/artifacts/dev"
api_port=${SERVICEAPP_API_PORT:-5168}
expo_port=${SERVICEAPP_EXPO_PORT:-8081}
api_url="http://127.0.0.1:$api_port"
db_port=55432
db_name=service_dev
db_user=service_dev

die() { printf '%s\n' "$*" >&2; exit 1; }

for port in "$api_port" "$expo_port"; do
  if [[ ! "$port" =~ ^[1-9][0-9]{0,4}$ ]] || ((port > 65535)); then
    die "Use a port number between 1 and 65535."
  fi
done
command -v dotnet >/dev/null || die "Install the .NET 10 SDK."
dotnet --list-sdks | grep '^10\.' >/dev/null || die "Install the .NET 10 SDK."
if [[ "$mode" != api-only ]]; then
  command -v npm >/dev/null || die "Install Node.js 22 or 24 with npm."
  [[ "$api_port" != "$expo_port" ]] || die "Choose different ports for API and Expo."
fi
if [[ "$mode" == android ]]; then
  command -v adb >/dev/null || die "Install Android SDK platform tools and make adb available on PATH."
  adb get-state >/dev/null || die "Start an Android emulator or connect an authorized device first."
fi
if command -v lsof >/dev/null; then
  if lsof -nP -iTCP:"$api_port" -sTCP:LISTEN >/dev/null; then
    die "API port $api_port is in use. Stop the other app or set SERVICEAPP_API_PORT."
  fi
  if [[ "$mode" != api-only ]] && lsof -nP -iTCP:"$expo_port" -sTCP:LISTEN >/dev/null; then
    die "Expo port $expo_port is in use. Stop the other app or set SERVICEAPP_EXPO_PORT."
  fi
fi

find_postgres_bin() {
  local folder pg_ctl_path
  pg_ctl_path=$(command -v pg_ctl || true)
  for folder in "${SERVICEAPP_POSTGRES_BIN:-}" /opt/homebrew/opt/postgresql@17/bin \
    /usr/local/opt/postgresql@17/bin /usr/lib/postgresql/17/bin "${pg_ctl_path%/*}"; do
    if [[ -n "$folder" && -x "$folder/initdb" && -x "$folder/pg_ctl" && -x "$folder/psql" && -x "$folder/createdb" ]]; then
      printf '%s\n' "$folder"
      return
    fi
  done
  return 1
}

if ! postgres=$(find_postgres_bin); then
  if [[ "$(uname -s)" != Darwin ]] || ! command -v brew >/dev/null; then
    die "Install PostgreSQL 17 or point SERVICEAPP_POSTGRES_BIN at its bin directory."
  fi
  brew install postgresql@17
  postgres="$(brew --prefix postgresql@17)/bin"
fi

mkdir -p "$state"
lock="$state/running.lock"
mkdir "$lock" 2>/dev/null || die "A dev session is already running. See $state for logs."
socket=
api_pid=
db_started=false
cleanup() {
  if [[ -n "$api_pid" ]]; then
    kill "$api_pid" 2>/dev/null || true
    wait "$api_pid" 2>/dev/null || true
  fi
  if [[ "$db_started" == true ]]; then
    "$postgres/pg_ctl" -D "$state/postgres" -m fast stop >/dev/null || true
  fi
  if [[ -n "$socket" ]]; then rmdir "$socket" 2>/dev/null || true; fi
  rmdir "$lock" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
socket=$(mktemp -d /tmp/service-dev.XXXXXX)

if [[ ! -s "$state/postgres/PG_VERSION" ]]; then
  "$postgres/initdb" -D "$state/postgres" -U "$db_user" --auth-local=trust \
    --auth-host=scram-sha-256 --no-locale --encoding=UTF8
fi
# Only processes that can access the private Unix socket can connect.
"$postgres/pg_ctl" -D "$state/postgres" -l "$state/postgres.log" \
  -o "-p $db_port -c listen_addresses='' -c unix_socket_directories='$socket'" -w start
db_started=true

db_args=(-h "$socket" -p "$db_port" -U "$db_user")
if [[ $("$postgres/psql" "${db_args[@]}" -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname = '$db_name'") != 1 ]]; then
  "$postgres/createdb" "${db_args[@]}" "$db_name"
fi

if [[ ! -s "$state/jwt-key" ]]; then openssl rand -base64 48 > "$state/jwt-key"; fi
export Jwt__Key="$(cat "$state/jwt-key")"
export ConnectionStrings__DefaultConnection="Host=$socket;Port=$db_port;Database=$db_name;Username=$db_user;SSL Mode=Disable"
export ASPNETCORE_ENVIRONMENT=Development
export Cors__Origins__0="http://localhost:$expo_port"
export Cors__Origins__1="http://127.0.0.1:$expo_port"
export EXPO_PUBLIC_API_URL="$api_url"

cd "$api"
dotnet build ServiceApp.csproj
dotnet tool restore
dotnet ef database update --no-build --project ServiceApp.csproj
dotnet "$api/bin/Debug/net10.0/ServiceApp.dll" --urls "$api_url" > "$state/api.log" 2>&1 &
api_pid=$!

for ((attempt=0; attempt<40; attempt++)); do
  if curl --noproxy '*' -fsS --max-time 2 "$api_url/health/ready" >/dev/null 2>&1; then break; fi
  kill -0 "$api_pid" 2>/dev/null || break
  sleep 1
done
if ! curl --noproxy '*' -fsS --max-time 2 "$api_url/health/ready" >/dev/null; then
  tail -n 30 "$state/api.log" >&2
  die "API did not become ready. See $state/api.log."
fi

seed_account() {
  local email=$1 role=$2 name=$3 phone=$4
  shift 4
  local account_exists
  account_exists=$("$postgres/psql" "${db_args[@]}" -d "$db_name" -Atc "SELECT 1 FROM \"Users\" WHERE \"Email\" = '$email'")
  if [[ "$account_exists" != 1 ]]; then
    curl --noproxy '*' -fsS --max-time 10 -o /dev/null "$api_url/api/user/register" \
      --form-string "email=$email" --form-string "role=$role" --form-string "name=$name" \
      --form-string "phoneNumber=$phone" --form-string 'password=LocalDemo123!' "$@"
  fi
  local status
  status=$(curl --noproxy '*' -sS --max-time 10 -o /dev/null -w '%{http_code}' \
    -H 'Content-Type: application/json' \
    --data "{\"email\":\"$email\",\"password\":\"LocalDemo123!\"}" "$api_url/api/user/login")
  if [[ "$status" != 200 ]]; then
    if [[ "$account_exists" == 1 && "$status" == 401 ]]; then
      die "Demo sign-in failed for $email. This local account already exists. Use its current password or register a different demo account. See $state/api.log."
    fi
    die "Demo sign-in failed for $email (HTTP $status). See $state/api.log."
  fi
}
if [[ "$seed" == true ]]; then
  seed_account customer@example.invalid Client "عميل تجريبي" 01000000001
  seed_account worker@example.invalid Worker "فني تجريبي" 01000000002 \
    --form-string 'workerSpecialty=Plumber' --form-string 'region=Central District'
  printf '\nDemo accounts verified: customer@example.invalid and worker@example.invalid\nDemo password: LocalDemo123!\n'
else
  printf '\nTo create the demo accounts, start this launcher with --seed.\n'
fi

printf '\nAPI: %s/\nOpenAPI: %s/openapi/v1.json\nAPI log: %s/api.log\n\n' "$api_url" "$api_url" "$state"
if [[ "$mode" == api-only ]]; then
  wait "$api_pid"
  exit
fi

cd "$mobile"
if [[ ! -x node_modules/.bin/expo ]] || ! npm ls --depth=0 --silent >/dev/null 2>&1; then
  npm ci --prefer-offline
fi
if [[ "$mode" == android ]]; then
  adb reverse "tcp:$api_port" "tcp:$api_port"
  npm run start -- --android --localhost --port "$expo_port"
else
  npm run web -- --localhost --port "$expo_port"
fi
