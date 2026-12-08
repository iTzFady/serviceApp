# Security

Report security issues privately to the repository owner. Include affected versions, component, impact and enough context to identify the issue. Avoid sending credentials, personal data or production data exports.

## Configuration

Set a random 32-byte or longer JWT signing secret through a secret store. Use TLS at the public API, web client and PostgreSQL boundaries. If terminating TLS at a reverse proxy, trust only the configured proxy and strip untrusted forwarded headers. Apply perimeter limits in addition to the process-local account and assistant limits. Keep mobile `EXPO_PUBLIC_*` variables public by design. Use Expo SecureStore for native JWT storage. Web stores its bearer token in per-tab session storage, with in-memory fallback when browser storage is unavailable. Production web should move to an HttpOnly cookie session before handling real customer data.

The API verifies the JWT signature, issuer, audience, lifetime and subject. Public registration permits Client and Worker roles. Service request mutations and chat enforce authenticated ownership or participation. Registration, request and chat upload paths accept JPEG, PNG and WebP signatures and server-generated filenames, with size and count limits. Review old uploads separately and keep upload storage off executable application paths.

## Credential incident

The original API history contains a populated `.env` in `e4c51ee` and a historical database connection string in `1b76bea`. Treat the JWT key and database credentials as exposed. Rotate and revoke them, update secret stores and review database and authentication logs. Verify user roles and revoke unauthorized privileged accounts. If the public Expo help token was ever included in a bundle, revoke it upstream and issue a least-privilege server-only key. Review any other credentials in old builds and backups. The new Git repository imports tracked snapshots and preserves provenance in [AUDIT.md](docs/AUDIT.md). Original repositories remain available locally for authorized incident review.

## Release limitations

- Existing bearer tokens remain valid until expiry or key rotation after account bans or password reset. Existing plaintext reset tokens must be reissued.
- Request and chat image URLs remain publicly readable when known. Plan authenticated attachment retrieval, storage migration, lifecycle policy and image decoding or re-encoding before production.
- Public profile and rating contracts require a privacy review. Legacy account confirmation is not enabled for new registrations.
- Distributed rate limiting, notification delivery retries, real-device verification and advisory scans require an environment with the corresponding infrastructure and registry access.
