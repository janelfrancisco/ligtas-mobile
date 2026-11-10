# LigTAS backend handoff

Updated 8 September 2026. Project: `F:\Ligtas\ligtas-mobile`. Firebase project: `ligtas-d7a4c`.

## What is already connected

The mobile app uses Expo SDK 54 / React Native and Firebase Authentication plus Cloud Firestore. Its service layer handles accounts, resident reports, barangay review, household membership, evacuation attendance and the in-app advisory feed. Report images currently use Cloudinary. A separate Express server or website is not required for these existing workflows.

This update builds on the existing implementation and preserves the earlier uncommitted work. It supersedes the road-data access description in `mobile-functional-checklist.md`.

## Changes in this update

- **Private road reports:** the `roadConditions` copy now has the same access boundary as the source report. Pending/rejected records are accessible to their reporter and authorized officials, not the general public. Public queries explicitly select `verification == 'Verified'` before data leaves Firestore.
- **Consistent verification:** new road reports and their map copies must be written together with matching source, ownership, location and verification data. Review decisions must update both records together. A rejected report cannot leave its linked map copy publicly verified.
- **Attendance checks:** registered household attendance must use the household's actual barangay. Manual entries use a separate `MANUAL-...` identifier and cannot disguise an existing household. Attendance counts must be positive integers, at most 100 per entry. Existing atomic occupancy updates, capacity checks and duplicate-scan protection remain.
- **Notification worker:** new delivery records trigger an immediate delivery attempt; scheduled processing handles retries and receipts. Changes to an advisory's audience, category, expiry or fallback message invalidate stale queued deliveries. Invalid expiry values and empty explicit barangay targeting fail closed.
- **Official accounts:** the provisioning command previews one explicitly specified account. Fixed sample passwords and automatic credential printing were removed. Creation requires administrator credentials, a unique password, and `--apply`; existing accounts are never overwritten. This update did not create or change any live account.
- **Compatibility:** only verified road updates appear on the public map. Old sample/unverified/resolved road entries are not treated as current verified conditions. Map layout, road geometry and matching logic were not changed.

## Deployment status

Firestore rules were deployed successfully to `ligtas-d7a4c` and re-downloaded for verification on 8 September 2026. The deployed source exactly matches the tested local file. Live anonymous checks returned HTTP 403 for an unrestricted road query and HTTP 200 for the verified-only query. Only document IDs were selected in the successful read probe; no report content was displayed.

Deployed SHA-256: `bf91a2370d51094eb6a0d57db934712885e7bfec677d8a336bae6617cc15dd4d`.

Ruleset: `projects/ligtas-d7a4c/rulesets/8bfce2d4-3999-440d-a454-8c24a91b8732`.

Notification functions are prepared locally but were not deployed in this update. A read-only Cloud Billing check returned `billingEnabled: false`. The mobile `app.json` has no EAS project ID configured. The function-list command did not complete successfully, so no new claim is made about previously deployed functions.

To activate remote notifications:

1. The Firebase project owner must authorize and enable the Blaze billing plan. Firebase requires Blaze for deployed Cloud Functions. No billing change was made in this task.
2. Link the mobile app to the team's EAS project and configure Android FCM credentials, using the existing Firebase project. The project ID and credentials must come from the owner; they must not be invented or committed as private keys.
3. After setup, deploy the existing function codebase from the project folder:

   ```powershell
   npm --prefix functions ci
   npx firebase deploy --only functions:ligtas-notifications --project ligtas-d7a4c
   ```

4. Install a development or production build on an authorized physical Android phone. Sign in, enable push notifications, and verify one approved test advisory from publication through receipt and notification tap. Publishing a test advisory requires choosing an authorized test audience first.

The in-app advisory feed remains separate from remote push. A provider receipt does not prove that a person read a warning. Delivery timing, phone permissions and real-device behavior still need acceptance testing.

## Working with official accounts

Preview first, substituting actual account details and an existing barangay document ID:

```powershell
npm run seed:official-account -- --project ligtas-d7a4c --email staff@example.org --name "Staff Name" --role BARANGAY_OFFICIAL --barangay barangay_borol_1st
```

For creation, configure administrator Application Default Credentials and set `LIGTAS_INITIAL_PASSWORD` securely to a unique password of at least 12 characters, then repeat with `--apply`. Do not paste a private credential file into chat or commit it to the repository. No email is sent automatically. The existing-account case deliberately stops for administrator review.

## Validation

- Firestore emulator: 12 tests passed in isolated `demo-ligtas-tests`; covers private road reads, atomic paired review, household access, role escalation, draft alerts, scoped attendance, capacity, duplicate scans and forged household area.
- Notification policy and worker: 8 tests passed with in-memory Firestore/provider adapters, including immediate dispatch, lease reuse, stale decisions, preferences, expiration and bounded retries. No live push messages were sent.
- Mobile/service and provisioning tests: 15 passed.
- TypeScript check: passed.
- Git whitespace check: passed; existing Windows line-ending notices are not code errors.

Repeat checks from the project folder:

```powershell
npm test
npm --prefix functions test
npx tsc --noEmit
$env:JAVA_HOME = 'F:\Android\jbr'
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
npm run test:rules
```

## Remaining operational work

- Cross-platform account activity uses `EXPO_PUBLIC_API_URL` as the backend base URL. Set it in the EAS environment used by the build profile (the `preview` environment for `eas build --profile preview`) to the deployed backend origin already used by the website's `REACT_APP_API_URL`; it is a public URL, not a secret. Interactive sign-in posts to `/users/login`; restored sessions and foreground returns post to `/users/activity`. If the URL is unset, the existing Firebase mobile flows continue, but activity timestamps are not sent to the backend. A new mobile build with this variable is required to enable the integration on devices.
- Use the updated mobile checkout/build with the new verified-only query. An older build that downloads the entire road collection will receive a permission error.
- Existing road entries with a missing or inconsistent source link require administrator reconciliation before review. No records were bulk rewritten or deleted.
- Existing attendance supports one active evacuation center per household. Moving a household requires checkout followed by a new check-in. Split households, per-person transfers and duplicate manual identities need a separately designed workflow.
- The Cloudinary upload preset configuration and actual two-phone photo sharing were not changed or verified. Existing sample accounts were not audited or rotated.
- Complete physical-device tests for registration, household approval, QR check-in/check-out, offline queue retry and notifications before final acceptance.

## References

- [Firebase function deployment and billing prerequisites](https://firebase.google.com/docs/functions/get-started)
- [Firebase Admin SDK and administrator credentials](https://firebase.google.com/docs/admin/setup)
- [Expo push notification setup](https://docs.expo.dev/push-notifications/push-notifications-setup/)
- [Expo SDK 54 reference](https://docs.expo.dev/versions/v54.0.0/)

No website was built, no commit or push was made, and no user records or real alerts were created as tests.
