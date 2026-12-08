# Product and UX review

Service has two dependent journeys. Customers have to find an available worker and send a complete request. Workers have to recognize a worthwhile request and respond promptly. The most useful near-term signal is how many valid requests reach an accepted state, alongside time to acceptance. The recommendations below are based on the app's routes, state handling and interface copy. Funnel data, customer interviews and native usability sessions are still needed.

| Priority | UX finding | Product decision and verification |
| --- | --- | --- |
| P0 | A browser reload erased the session. Reopening a request or conversation could also lose the in-memory profile it depends on. | Keep sign-in across reload in the same tab and restore the profile when the session loads. Verify reload on Home, Requests, and Chat. Logout and genuine token expiry should still return users to sign-in. |
| P1 | Empty lists, failed loads, missing profiles and invalid links could appear identical or leave users looking at a spinner. | Give each state a distinct icon and plain Arabic copy. Use a clear action where recovery is possible. Verify zero results, offline, deleted profile and invalid URL separately. |
| P1 | Search filters help narrow results, but a sparse district can lead to a dead end. | Keep filter reset visible when no worker matches. Before investing in broader discovery, measure searches with zero results by district and specialty and talk to users in those areas. |
| P1 | Booking and worker responses happen on separate screens. A customer may have to infer whether the worker received or acted on the request. | Test submission, acceptance and completion with two accounts. Use consistent Arabic status labels and surface the expected next action for each role. Measure submission-to-acceptance and time to first response. |
| P2 | Notifications and the account menu provide secondary access to core tasks. Their accessibility and deep-link behavior depend on the device. | Test Arabic layout, large text, TalkBack, VoiceOver and keyboard focus. Verify that opening a notification lands on the relevant request when its link is valid, and shows recovery when the request is unavailable. |

## What changed

Browser sessions now persist across reloads in the same tab. Native sessions still use SecureStore. The app distinguishes a failed account action from a rejected authenticated request. Home, search, requests, history, notifications and chat use a shared icon-led status layout. Missing profiles offer a path home. Profile and search request failures offer retry. An unmatched route has a dedicated page.

## Manual scenarios

1. Sign in and reload Home, then repeat on a bookmarked request history or conversation. Verify that the same account is restored. Sign out and reload again.
2. Select a specialty and district combination with zero matches. Clear the filters and confirm the list recovers.
3. Check a new account's request lists, notifications and first conversation. Verify that each screen explains what will appear there.
4. Open a missing profile and an unmatched route. Verify recovery links. Disconnect the network and verify the load-failure message and retry.
5. Exercise the complete customer-to-worker request flow at large font sizes and with assistive technology.

## Follow-up improvements

- Sign-in now places field validation beside the input, explains connection and throttling failures, supports password autofill and keyboard submission, and keeps the credentials in place when a request fails.
- Worker search matches Arabic specialty and district labels alongside worker names.
- Booking combines the chosen date and time on native and web, validates both before sending, and opens the active requests list on success. A timed-out submission asks the customer to check their requests before retrying.
- Worker decisions keep request details open when the API reports a conflict or the outcome is uncertain. Successful updates confirm the change before the modal closes.

For the next manual pass, enter an email with surrounding spaces, submit from the password keyboard, search for «سباك», choose a time different from the date picker's current time, and confirm it on the submitted request. Test a worker transition with stale request details and verify the conflict message.
