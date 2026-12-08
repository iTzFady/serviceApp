# Technical audit

The source trees are ServiceAppAPI at `6930ef3` and serviceApp at `6a5ae5c`. Expo Router and React Native implement Arabic client and worker flows: registration, sign-in, search, booking, request history, ratings, reports, chat, notifications and help. ASP.NET Core 8 controllers and SignalR hubs share an EF Core 9 PostgreSQL context. The tracked schema contains users, requests, ratings, reports, messages and notifications. Passwords use ASP.NET Identity's password hasher and clients authenticate with JWTs. Push delivery uses Expo and password reset uses Resend.

| Severity | Confirmed finding and location in the imported tree | Remediation and impact |
| --- | --- | --- |
| Critical | API history contains a populated `.env` at `e4c51ee` and a connection string at `1b76bea`. | Import clean snapshots. Treat affected credentials as exposed and rotate through the infrastructure owner. |
| Critical | `apps/api/Controllers/UserController.cs` accepts a role from public registration and returns complete user entities from the admin list. | Restrict self-registration to client/worker and project safe fields for admin output. Review existing privileged accounts. |
| Critical | `apps/api/Controllers/ChatController.cs` has unauthenticated read/write/upload routes. `apps/api/Hubs/ChatHub.cs` trusts sender identifiers and accepts read updates without checking recipients. | Bind identity to the authenticated principal and require conversation participation. |
| High | `apps/api/Controllers/RequestsController.cs` trusts the creator ID and lacks assignment/ownership checks on transitions. | Verify creator, assignee and cancellation ownership before changing a request. |
| High | The chat, registration and request controllers accept arbitrary uploads under the same origin. | Bound size and quantity, generate server filenames, validate image signatures and restrict publicly served types. |
| High | `apps/mobile/utility/aiHub.js` reads a provider credential from an Expo public variable. | Move provider access behind authenticated, throttled server endpoints. |
| High | `apps/api/Program.cs` assumes an untracked uploads directory exists at startup and allows a legacy HTTP browser origin. | Remove duplicate static-file middleware, configure origins and validate startup configuration. |
| Medium | `apps/mobile/hooks/useChatHub.js` can replace newly delivered messages with an older history response and uses temporary sender IDs. | Merge by persisted identity, cancel stale requests and clean up the connection. |
| Medium | Request and chat reads materialize unbounded results. Chat filters cast UUIDs to text. | Use native UUID predicates and read-only EF queries first. Measure ordering/index needs and design compatible pagination before release. |
| Medium | `apps/api/Services/PresenceService.cs` keeps one connection per user across two hubs. | Track connections independently and test reconnects. |
| Medium | Expo's initial Android build expects an untracked Firebase configuration file. | Make build inputs explicit and document signing and push configuration. |
| Low | JavaScript screens dominate the mobile project. The existing strict TypeScript configuration alone does not type-check those screens. | Type changed boundaries incrementally and track JavaScript debt. |

## Baseline and investigation

Both original worktrees were clean. Neither source contained an automated test suite or GitHub workflow. The API build hit NuGet DNS errors (NU1301). Only .NET 10 is installed locally. Android SDK tools are present, but the sandbox denies the ADB socket. Xcode simulator tooling is absent. See the modernization tracker for subsequent checks.

Investigate deployed JWT revocation after password reset or bans, old uploaded content, public profile/rating exposure, concurrent request transitions, rating/report invariants, dependency advisories, connection recovery, reverse-proxy TLS forwarding and real database query plans. Static inspection cannot verify deployment settings or runtime performance.

Prioritize credential incident handling, authorization and uploads, then verify the API/mobile contract and database behavior. Follow with reproducible builds, release gates, the public landing page and device validation.
