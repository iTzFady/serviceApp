# UI and accessibility review

This review covers Expo Router screens and variations found in source. Device rendering, contrast in context, VoiceOver, TalkBack and keyboard behavior still need runtime verification. Changes maintain the existing Arabic copy and application identity.

| Screen or flow | Finding and recommendation | Priority | Impact | Effort |
| --- | --- | --- | --- | --- |
| Onboarding | Verify slide reading order and skip controls, including large text. | Medium | Faster onboarding with assistive technology | Low |
| Sign-in | Shared button and input semantics added. Verify autofill, text scaling and password visibility labels. | High | Easier sign-in with a screen reader | Low |
| Register | Shared labels and disabled/busy semantics added. Test the long worker form and soft keyboard on a small screen. | High | Fewer registration errors | Medium |
| Forgot password | Shared form semantics added. Check duplicate submission and provide clear resend feedback when the mail service is unavailable. | Medium | More predictable recovery | Low |
| Reset and confirm email | Corrected the reset request body and link encoding. Verify universal-link behavior and readout of invalid links. | High | More reliable recovery and confirmation | Medium |
| Customer home and account menu | Added an offline/failure retry and labeled icon controls. Refresh starts immediately and preserves loaded results during pull-to-refresh. Test all account actions in the modal. | High | Users can recover without exiting or signing in again | Low |
| Search | Test the no-results state and announce count changes after filtering. Verify regional Arabic search terms. | Medium | Clearer worker discovery | Low |
| Request worker and photos | Give users a persistent field-level error when file type or count is rejected. Test scheduling and image permission flow. | High | Fewer abandoned bookings | Medium |
| Client request list and history | Verify empty and failure states, and preserve focus when a request disappears after a transition. | Medium | Easier status tracking | Medium |
| Worker requests | Verify availability toggle labels and state announcement. Test conflict recovery and distinct accept/decline states. | High | Fewer accidental request actions | Medium |
| Request details, ratings, reports and contact modals | Verify dismiss/back interaction, focus return, star control labels and phone fallbacks. | High | Accessible completion of core actions | Medium |
| Chat | Added explicit retry and send failure states, preserved failed drafts and labeled send, back and attachment actions. Verify long conversation scrolling and late-arriving receipts on both platforms. | High | More reliable messaging | Medium |
| Notifications | Removed logging of notification payloads. Verify permission denial, empty state and routing on a device. | Medium | Clearer push behavior | Medium |
| Help assistant and support | Preserved the Arabic input and retry feedback. Verify assistant unavailability, keyboard behavior and visibility of external support links. | Medium | More predictable help access | Low |

Validate dark mode in native builds before applying a larger theming change. A full typography and navigation redesign would need device evidence and separate product approval.
