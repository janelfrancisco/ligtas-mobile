# Resident interface update — 12 November 2026

- Household heads can edit member names and relationships in Edit Household.
- Add Household Member sits immediately below the member list and opens an add form. QR sharing remains inside the enlarged QR dialog.
- A confirmed LGU/MDRRMO emergency activation switches regular resident views to emergency mode and announces the activation to residents already using either view. Each activation is announced once per account/device. Residents can use the header toggle when official emergency mode is inactive; official activation keeps emergency mode on.
- New account registration requires email. The verification button remains disabled until Firebase confirms use of the email verification link. Status is checked when returning to the app and every five seconds while the screen is active.
- Emergency alert navigation appears only for announcements of evacuation center openings or available space. Closed/full center announcements and general warnings have no Navigate Now action.

## Backend requirement

Deploy/restart the paired `ligtas-backend` update with the mobile changes. Member editing calls authenticated `PATCH /households/:id/details` at the existing `EXPO_PUBLIC_API_URL`. No Firestore rules change is required. Without that backend endpoint, the form reports that editing is unavailable.

The endpoint saves details and members atomically, checks ownership, preserves existing member IDs and linked accounts, rejects stale edits, and blocks member changes during active evacuation check-ins. Adding an unlinked member does not grant another resident account household access; linked accounts still use the membership request/approval flow. Existing household members cannot be removed by this form.

Local tests use fixtures; no live household, registration, or emergency-setting records were changed.

## Household reference recovery and Android branding

The launcher name is `LigTAS`, using the existing official transparent logo for the standard and Android adaptive icons. Rebuild and install the APK to apply launcher changes; Expo Go reloads do not update the installed icon/name.

The household screen and QR footer show the existing internal household ID until a short `HH-…` reference is assigned. On opening a household without a reference, the app requests authenticated `POST /households/:id/reference`. Deploy/restart the paired backend and configure `EXPO_PUBLIC_API_URL` to enable this recovery. The endpoint verifies membership inside the transaction, allocates a reference once, and preserves existing references. It handles households created while the new-record watcher was offline without scanning or rewriting other households.

Resident, official and emergency tabs use back history. Android Back also closes in-screen household/report forms and goes back through QR registration steps before leaving their screen. Unread alerts use the existing per-account notification read state, with the blue dot beside the type badge.

## Emergency activation notifications

Emergency-map provider credits are positioned at the top left. Other maps keep their existing credits placement.

On startup, signed-in residents fetch the current official emergency setting alongside the live listener. An active official setting routes to the emergency interface, including when an older local cache says Regular. Offline startup can only use the last saved setting until connectivity returns. Remember Me and account verification requirements remain in effect.

An active emergency revision appears in the resident notification inbox and triggers the activation popup once per account/device. The paired backend's existing notification worker also queues one push per enabled resident device per activation. Delivery checks that the setting is still active and its revision is current; deactivated or superseded activations are skipped. Tapping an emergency push opens the emergency interface after the app loads the official setting.

Deploy/restart the paired backend with `ENABLE_NOTIFICATION_WORKERS=true` and install an updated APK with push permission enabled for background notification delivery. Expo Go on Android does not support this project's native push registration. No live activation or push was sent during local fixture tests.
