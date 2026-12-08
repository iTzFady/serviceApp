# Service

Service connects customers in Egypt with nearby tradespeople. Customers can filter by district and specialty, send requests with photos, and coordinate by chat or phone. Workers can set their availability and accept or decline requests. Both can review past work, leave ratings and report problems. The mobile interface is in Arabic.

The ASP.NET Core host serves the landing page at `/`. The page links directly to the latest signed Android APK once a public release repository is configured and a release includes the expected artifact. See [deployment and releases](docs/DEPLOYMENT.md) and the [screenshot capture notes](docs/screenshots/README.md).

## System layout

```mermaid
flowchart LR
    Mobile[Expo React Native] -->|HTTPS and JWT| API[ASP.NET Core]
    Mobile <-->|SignalR| API
    Web[Release landing page] --> API
    API --> Postgres[(PostgreSQL)]
    API --> Media[Persistent photo storage]
    API --> Push[Expo push]
    API --> Mail[Resend]
    API --> Help[Optional help provider]
    API --> GitHub[GitHub Releases]
```

| Path | Contents |
| --- | --- |
| [apps/mobile](apps/mobile) | Expo Router screens, context state, native secure storage and typed HTTP setup |
| [apps/api](apps/api) | Controllers, SignalR hubs, EF migrations and the Razor landing page |
| [tests/api](tests/api) | ASP.NET TestServer authorization, upload and landing regressions |
| [docs](docs) | Audit, architecture, release process and modernization status |

Read the [architecture and interface map](docs/architecture/OVERVIEW.md) for authentication, API routes, data persistence and runtime dependencies. Development OpenAPI is at `/openapi/v1.json`.

## Run locally

Install the .NET 10 SDK and Node.js 22 or 24 with npm. From the repository root, use:

```sh
./scripts/dev.sh --seed
```

The command starts a private PostgreSQL instance, creates the development database on first run, applies missing EF migrations, waits for the API, and starts Expo. On macOS it installs PostgreSQL 17 through Homebrew if no PostgreSQL tools are available. On Linux, provide an existing PostgreSQL installation or set `SERVICEAPP_POSTGRES_BIN` to its binary directory. Initial dependency downloads require registry access.

Open the Expo app at `http://localhost:8081` and the API landing page at `http://127.0.0.1:5168`. With `--seed`, sign in as `customer@example.invalid` or `worker@example.invalid` with the local-only demo password `LocalDemo123!`. Press Ctrl-C to stop Expo, the API, and the dev database. The database and logs are kept in `artifacts/dev/` for the next run.

Use `./scripts/dev.sh --android --seed` with a running emulator or USB-connected device and a compatible Expo client. It uses ADB to connect the device to the local API. Use `./scripts/dev.sh --api-only` to start the API and database by themselves. Set `SERVICEAPP_API_PORT` or `SERVICEAPP_EXPO_PORT` if those ports are in use.

### Manual setup

Create a local PostgreSQL database and user. Give that user permission to apply migrations on the development database. In a shell from the repository root, export the API settings and run the migrations.

```sh
export ASPNETCORE_ENVIRONMENT=Development
export ConnectionStrings__DefaultConnection='Host=localhost;Database=service_app;Username=service_app;Password=YOUR_LOCAL_PASSWORD;SSL Mode=Prefer'
export Jwt__Key="$(openssl rand -base64 48)"
cd apps/api
dotnet tool restore
dotnet ef database update
dotnet run --launch-profile http
```

The API listens at `http://localhost:5168` under that profile. Open `/` for the landing page and `/health/ready` to check database connectivity. See [example configuration](.env.example) and [deployment](docs/DEPLOYMENT.md) for email provider, help, browser origins, TLS and release settings.

In a second shell, run the mobile app. Use `10.0.2.2` for Android Emulator, `localhost` for iOS Simulator, or a reachable HTTPS development origin on physical devices. Browser development requires allowing the browser origin in the API's CORS configuration.

```sh
cd apps/mobile
npm ci
printf '%s\n' 'EXPO_PUBLIC_API_URL=http://10.0.2.2:5168' > .env.local
npm start
```

For native Android builds, place the matching Firebase configuration at `apps/mobile/google-services.json` and use `npm run android` with a running emulator or device. On macOS with Xcode, use `npm run ios` for a local simulator build. The [tag workflow](.github/workflows/release.yml) is the production Android build entry point. Test the Firebase setup and app links before distribution.

## Verify and release

```sh
dotnet test tests/api/ServiceApp.Tests.csproj
cd apps/mobile
npm run typecheck
npm run lint
npm test
npm audit --audit-level=high
npx --no-install expo export --platform android
```

[CI](.github/workflows/ci.yml) rebuilds the API and bundles Android JavaScript with registry advisory checks. [MonsterASP deployment](docs/MONSTERASP.md) covers the IIS upload package. [Deployment and release setup](docs/DEPLOYMENT.md) explains production configuration, migrations, signing, package checksums and rollout. A missing APK or unset release repository produces an unavailable state on the landing page.

If the app cannot reach the API, verify the origin for that device type, the API health endpoints and any proxy or firewall. If release downloads are unavailable, verify the public repo setting and asset naming. See [security](SECURITY.md) and the [implementation tracker](docs/MODERNIZATION.md) for release gates, performance notes and verification status.

See [CONTRIBUTING](CONTRIBUTING.md) before submitting changes. The original source trees contain no license grant. Obtain owner approval and applicable asset rights before public distribution.
