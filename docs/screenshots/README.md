# Application screenshots

Capture requires installed Expo dependencies, a running Android emulator or iOS simulator, and a reachable API with a disposable PostgreSQL database. In this workspace npm registry resolution failed, ADB could not listen on its local socket, and Xcode simulator utilities were unavailable. The landing page uses the application's worker illustration. Authentic screen captures are pending.

## Demo run

1. Set up the API against an empty demo database. Create two synthetic accounts through the app, a customer and a worker, using contact information reserved for local testing and fictional photos. Do not contact real numbers or enable outbound integrations during capture.
2. Complete a request using both accounts. Send a short demo conversation and add a rating. Keep an active request and one completed request for the list and history states.
3. Open a release-like build without dev overlays. Set the same screen dimensions, font scale, language and appearance for each capture.
4. Save full-resolution unframed PNG files into the matching platform folder. Capture `sign-in.png`, `customer-home.png`, `worker-search.png`, `request-details.png`, `worker-requests.png`, `request-history.png`, `chat.png`, `notifications.png` and `profile-menu.png`. This app exposes account actions in a profile menu. It has no standalone settings screen.
5. Review for credentials, personal information and overlays, then link representative captures from the homepage and README. Store optional portfolio compositions in `showcase/`.

```sh
# Show the screen to capture, then select the matching platform.
./scripts/capture-screenshot.sh android worker-search
./scripts/capture-screenshot.sh ios worker-search
```
