# Build and deployment

## API

For shared IIS hosting, follow [Deploy Service to MonsterASP.NET](MONSTERASP.md).

Build and publish from the monorepo root.

```sh
dotnet publish apps/api/ServiceApp.csproj -c Release -o artifacts/api
docker build -t service-api:local apps/api
```

Deploy the publish directory with the ASP.NET Core 10 runtime or use the non-root container on port 8080. Put the process behind a TLS-terminating reverse proxy, limit direct access, and set `Site__TrustedProxy` to the immediate proxy's IP. Forward the original scheme and client IP from that trusted edge. Set `AllowedHosts` to exact deployment hostnames, give CORS only explicit browser origins via `Cors__Origins__0`, and set `Site__PublicUrl` to the canonical HTTPS URL for social previews. Keep log access restricted and redact access tokens and reset token query strings.

Required settings are `Jwt__Key` and `ConnectionStrings__DefaultConnection`. Use TLS with hostname and certificate verification for a remote database. The legacy `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS` settings are also supported with `VerifyFull`. Keep shared signing settings coordinated across instances. `Jwt__Issuer`, `Jwt__Audience` and `Jwt__ExpiresInMinutes` can override defaults. The default lifetime is 60 minutes.

Configure `CLIENT_URL` to the hosted Expo web client base serving `/reset`. Add `ElasticEmail__ApiKey` and `ElasticEmail__FromEmail` for Resend. Verify the sender and reset link handling in staging. Set `Help__ApiKey` and optionally `Help__Model` for the support assistant, and review the provider's data handling. Set `Release__Repository` to the actual public GitHub owner/repository. The landing page finds `service-vX.Y.Z-android.apk` attached to the latest stable release.

Persist `wwwroot/chat`, `wwwroot/uploads` and `wwwroot/profilePictures` with ownership appropriate to the runtime user. Restrict access to health probes and monitor both `/health/live` and `/health/ready`. The initial deployment should use one instance while presence and media remain process-local. Horizontal scaling needs compatible shared storage and SignalR backplane design.

## Database and migration rollout

The .NET/EF upgrade and request concurrency metadata do not intentionally change the database schema. Check the model, generate a reviewable script and verify it in staging with a scrubbed schema or disposable database.

```sh
cd apps/api
dotnet tool restore
dotnet ef migrations has-pending-model-changes
dotnet ef migrations script --idempotent --output ../../artifacts/service-migrations.sql
```

Create `artifacts/` before generating SQL. CI applies the migration to a disposable PostgreSQL service and exercises booking, rating and chat. Locally, set `SERVICEAPP_TEST_POSTGRES` to a dedicated test database to enable that test. Back up the database and media, compare the script against production migration history and schema, then apply it separately with a migration account. Use limited runtime permissions. Test the rollback with a database restore and coordinate rollback of changes to code, stored media and credentials. Legacy password-reset links need reissuing. Roll out a mobile build with the chat contract changes at the same time as the API.

## GitHub Releases

Configure a GitHub environment called `release` with required reviewers and restricted version tags. Enforce protected tags or repository rules so only maintainers can initiate publication. The pipeline publishes artifacts to the triggering repository and performs no infrastructure deploy.

| Setting in the release environment | Purpose |
| --- | --- |
| Variable `PUBLIC_API_URL` | HTTPS origin embedded in the app |
| Variable `SERVICE_LINK_HOST` | Host for Android links and Expo Router origin |
| Variable `ANDROID_VERSION_CODE` | Monotonically increasing Android build number |
| Secret `GOOGLE_SERVICES_JSON_BASE64` | Base64-encoded Google Services JSON for package `com.faaady.serviceapp` |
| Secret `ANDROID_KEYSTORE_BASE64` | Base64-encoded release keystore |
| Secret `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| Secret `ANDROID_KEY_ALIAS` | Signing key alias |
| Secret `ANDROID_KEY_PASSWORD` | Signing key password |

Keep the original Android signing identity if existing installs must upgrade in place. For Play App Signing, confirm whether the key used for direct APK installation differs from the key Google uses for Play installs. Configure Firebase/Expo push credentials separately and verify delivery on hardware. Configure Digital Asset Links for verified Android HTTPS links and ensure the Expo web reset route works independently. The legacy iOS project has no verified distribution setup.

Bump versions in `apps/mobile/package.json`, `package-lock.json`, `app.json` and `apps/api/ServiceApp.csproj`. Increment the Android code. Run `node scripts/check-release.mjs vX.Y.Z`. When publication has been authorized, create and push that tag. CI builds and checks both apps, verifies signed APK and AAB files, publishes the API archive, and uploads `SHA256SUMS` with GitHub-generated release notes.
