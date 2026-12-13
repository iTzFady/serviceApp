# Modernization report

## Completed

| Area | Changes |
| --- | --- |
| Repository | New Git monorepo with independent builds under `apps/api` and `apps/mobile`. Original repositories remain untouched. Snapshot provenance and evidence are in [AUDIT.md](AUDIT.md). Credential-bearing legacy history stays outside the monorepo. |
| API | .NET 10, EF Core 10 and Npgsql 10. Removed unused direct packages and replaced the legacy email registration with a typed HTTP client. Added exception Problem Details, throttling, development OpenAPI, TLS/proxy settings and process and database probes. Retained the initial PostgreSQL migration and checked model drift. |
| Security | Restricted privileged registration and user list fields. Enforced caller and ownership checks for chat, booking, ratings and reports. Bounded image uploads, restricted static media types, protected the server-side help key and made password reset redemption atomic. Added a request-status concurrency check and safe push failure logging. |
| Mobile | Kept Expo Router and existing business flows. Typed the API hook, session context and storage. Native uses SecureStore and browser uses per-tab session storage. Fixed chat merge and retry behavior, canceled stale data loads and improved accessibility and network failure states. |
| Landing and release | Added a responsive Razor homepage with release metadata caching and Android download fallback. Extended it with feature, audience, install and FAQ sections, and covered both release states with TestServer tests. Added CI, a tag-triggered signed APK and AAB build, backend packaging and checksums. |
| Documentation | Added setup, architecture, deployment, security, screen-level UI/UX, performance and screenshot capture information. |

## Verification

- Original backend restore hit NU1301 for NuGet DNS. Original mobile installation hit npm DNS. An offline mobile retry found an uncached `zod-to-json-schema` package.
- The monorepo API and test projects built in Release from the local NuGet cache with zero warnings and errors. The API publishes to a framework-dependent ASP.NET Core 10 artifact. The EF CLI found no pending model changes and generated idempotent SQL. The available EF CLI is 10.0.11 and reported that it was two patches behind the runtime packages.
- The standard .NET runner aborts when VSTest tries to bind a denied local socket. An in-process run passed 16 TestServer and release-provider cases. The PostgreSQL workflow test is configured in CI and requires a disposable database.
- The mobile Node suite passes. The mobile source parses/transpiles with TypeScript from an existing local installation. Expo-aware type checking, linting and Android bundling remain blocked by npm dependency installation. npm and NuGet advisory scans both failed on registry DNS.
- All three workflows now live in `.github/workflows`, parse as YAML and are discoverable by GitHub. Relative links in 12 documentation files resolve. Version matching passes for `v1.0.0`. `scripts/package-monsterasp.sh` produced a ZIP whose `SHA256SUMS` verify, EF reported no pending model changes, and the published app served the landing page and `/health/live`. The CI advisory gate now passes after upgrading `Microsoft.AspNetCore.OpenApi` to 10.0.16 and pinning `Microsoft.Bcl.Cryptography` to 10.0.16. Hosted Actions execution, the SFTP upload, Gradle signing and Android install verification are pending.
- The mobile `npm audit --audit-level=high` gate passes after `npm audit fix` and a `picomatch` 2.3.2 update in the lockfile. Fifteen moderate advisories remain in Expo and React Native build tooling without a non-breaking fix; the gate only fails on high and critical.
- The landing page renders without horizontal overflow at 375, 768 and 1280 pixels, loads only same-origin assets under its CSP, and serves the APK download or the fallback depending on the release.
- [Performance](PERFORMANCE.md) records the measured 33.8% landing illustration byte reduction and the methodology. API latency and native performance metrics are pending.

## Compatibility and rollout

Chat REST callers must authenticate and use their own ID. Spoofed chat and request mutations are rejected. Image uploads now accept bounded JPEG, PNG and WebP files. The admin list returns selected fields. Browser authentication survives tab reloads and still expires with the API token. Old password-reset links must be reissued. The PostgreSQL schema remains compatible. Coordinate API and mobile rollout and review cached legacy photos.

## Pending production gates

1. Rotate historical credentials, review privileged accounts, and confirm licensing and asset rights before distributing.
2. Run both pipelines with registry access. Verify PostgreSQL integration, test existing-data migrations in staging, and verify Android APK and AAB signatures with configured credentials.
3. Validate auth, booking, chat, ratings, push, email links and failure handling on Android and applicable iOS runtimes. Capture high-resolution screenshots from a demo dataset.
4. Resolve access to stored private media, abuse limits across deployments, token invalidation after bans or password changes, and privacy review of public endpoints before production.
5. Measure database query plans and device performance, then scope compatible pagination and index changes. Review request rating projections and durable push delivery.
6. Confirm staging URL, Firebase and Expo credentials, signing identity, verified app links and GitHub release settings. Production release, deployment and remote settings require owner authorization.
