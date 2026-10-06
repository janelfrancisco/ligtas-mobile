# Mobile polish — residents and Barangay Officials

Updated September 27, 2026. Changes are local; no cloud build or GitHub push was performed.

## Residents
- Header separates the brand/menu/notifications from the Regular/Emergency switch, giving the controls room on narrow phones.
- Menu and notification touch targets are 44 points; the menu scrolls on short screens and uses safe-area padding.
- Home distinguishes loading, connection failure, and an empty alert feed, with a retry action.
- Alert cards open the corresponding details page. Home content has a maximum width and space below the last card for the report button.
- Failed logout keeps the current session screen instead of navigating to login.

## Barangay Officials
- Dashboard summary and quick-action cards wrap on narrow screens.
- Priority Feed includes active alerts, with Critical before High before Normal, and explicit loading, error, and empty states.
- Alerts screen has retry feedback and separate messages for empty filters.
- Rejected reports use red; verified and resolved reports use green.
- Larger notification/filter controls; bottom tabs hide when the keyboard opens.

## Shared forms
- Focused inputs have a visible border and default screen-reader labels from their field labels.
- Validation errors announce politely, buttons expose busy/disabled state, and text-button loading indicators remain visible.
- Scrolling dismisses the keyboard; supported platforms adjust scrolling for the keyboard.
- New status messages have Filipino translations.

## Verification
- TypeScript: passed.
- Existing automated tests: 15 passed.
- Native appearance and touch behavior still need a device check. An Android JavaScript export validates packaging, not an APK installation or device UI.

## Device check
1. Sign in as a resident. Check Home, each quick action, an alert detail, and the scrolling menu.
2. Check form focus/errors with the keyboard open and with large system text.
3. Sign in as a Barangay Official. Check dashboard card wrapping, alert filters/details, and existing report/QR/evacuation flows.
4. Check both roles in English and Filipino, and on a narrow phone.
5. If a connection error occurs, check the retry button restores the feed after reconnecting.

- Targeted ESLint checks: passed for all files changed in this polish pass.
- BO read indicators update locally without reopening the Firestore listener. Read state remains session-only, as before.
- Android JavaScript export: passed (7.5 MB Hermes bundle). No APK or iOS build was produced.
