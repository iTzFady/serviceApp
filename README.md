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

Install .NET 10, Node.js 22, npm, and PostgreSQL. For Android native builds install Android Studio, the corresponding SDK and JDK 17. On macOS, iOS development requires Xcode and a simulator, with Apple signing required for devices and distribution.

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

[CI](.github/workflows/ci.yml) rebuilds the API and bundles Android JavaScript with registry advisory checks. [Deployment and release setup](docs/DEPLOYMENT.md) explains production configuration, migrations, signing, package checksums and rollout. A missing APK or unset release repository produces an unavailable state on the landing page.

If the app cannot reach the API, verify the origin for that device type, the API health endpoints and any proxy or firewall. If release downloads are unavailable, verify the public repo setting and asset naming. See [security](SECURITY.md) and the [implementation tracker](docs/MODERNIZATION.md) for release gates, performance notes and verification status.

See [CONTRIBUTING](CONTRIBUTING.md) before submitting changes. The original source trees contain no license grant. Obtain owner approval and applicable asset rights before public distribution.
