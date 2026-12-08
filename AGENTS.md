# Repository conventions

- Build the .NET API in `apps/api` and Expo independently in `apps/mobile`. Workflows run from the repository root unless they set a job working directory.
- Keep controller contracts and SignalR event names compatible. Match JWT identity to resource ownership and use DTOs for external write operations.
- Keep PostgreSQL migrations reviewable and additive where possible. Test against a disposable database and preserve existing uploaded file paths if changing storage.
- Never track credentials, Firebase build inputs, APK signing material, tokens, request photos or private demo data.
- Verify API work with `dotnet test tests/api/ServiceApp.Tests.csproj`. In `apps/mobile`, use `npm ci`, `npm run typecheck`, `npm run lint`, and `npm test`.
- Run `node scripts/check-release.mjs vX.Y.Z` before tagging and review [release configuration](docs/DEPLOYMENT.md).
- Keep confirmed results and environmental blockers current in [MODERNIZATION.md](docs/MODERNIZATION.md).
