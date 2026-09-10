# LigTAS Mobile Functional Handoff

Updated: 2026-09-05

## Scope

Based on the Community Flood Alert and Emergency Response System paper, physical PDF pages 33-35 (printed pages 29-31). This pass implements the non-map resident and official workflows. The existing map, route geometry, road matching, map components, and emergency evacuation map were not edited. Existing changes made before this pass were preserved.

The screen theme, navigation, and main layouts remain. Small functional additions include email registration, household approval controls, a real QR scanner, check-out, pending-upload status, and report details. This is not a claim that the paper's separate LGU website or every production requirement is finished.

## Implemented

| Paper requirement | Current implementation |
| --- | --- |
| Resident registration and account access | Real email registration, normalized Philippine contact number, assigned barangay, remembered sessions, role checks, live profile refresh, bounded profile reads. |
| Password recovery | Registered-email reset link; current-password verification for password changes; verification link to connect an email to an older mobile-only account. Fake OTP flow removed. |
| Resident reports | Persistent per-account submission queue, photo copied out of temporary picker cache, real shared photo URL, automatic upload while the app is open after reconnecting, stable submission IDs to avoid duplicate record writes. |
| Report feed and My Reports | Verified public feed; private own reports; newest entries first; live details, status and submitted photo. Failed uploads remain visible for retry or deliberate removal. |
| Official report verification | Assigned-barangay access for BO; municipality-wide access for LGU; review actor and time recorded; linked report/road review changes are atomic. Existing road matching is preserved. |
| Report prioritization | Critical/High/Normal derived from entered water level and road status; priority does not automatically verify a report or prove that a road is safe. |
| Household registration | Unique household ID, real versioned QR containing only that ID, members, creator ownership, canonical barangay, live account link. |
| Household membership | Request by household ID; head approval/rejection; membership, request decision and account link saved together. Rejection cannot grant membership. |
| QR and manual attendance | Camera QR scan plus typed household ID; selected present members; manual attendance input; per-account offline queue. |
| Evacuation records and occupancy | Atomic attendance/center/active-member updates, duplicate-scan protection, capacity and closed-center checks, recorded check-out without double decrement. |
| Advisories | Only LGU can publish advisories. Residents see published, relevant, non-expired advisories; saved drafts are not presented as active warnings. |
| Notification inbox and settings | Area/category filtering, own-report updates, preferences and read state, validated navigation to the relevant record, private per-installation device registrations. Android Expo Go does not load unsupported remote-push registration. |
| Preparedness and emergency information | Saved checklist and public contact/center caches; emergency numbers come from saved active contacts instead of placeholder numbers. No invented live weather or road-sensor data. |

## Account Compatibility

- New accounts sign in using the registered email. The contact number is not a new phone-password authentication provider.
- Older mobile-only accounts continue to use their existing normalized phone login. After connecting and verifying a real email, use that email to sign in and recover the account.
- Existing `BARANGAY_OFFICIAL`, `barangay_official`, `barangayOfficial`, `LGU_ADMIN`, `lgu_mdrrmo`, `lguAdmin`, and `mdrrmo` role values are recognized without changing those saved roles.
- Self-editing cannot promote an account or assign arbitrary household membership. LGU administration retains account provisioning access.
- Official report submission requires an assigned barangay. An administrator must assign this for an official profile that does not have one. The existing profile form does not provide a barangay reassignment control.

## Live Changes Made

- Published the tested access rules to project `ligtas-d7a4c`. Deployment compilation succeeded and the downloaded rules hash matched the local file.
- Deployed rules SHA256: `fa4be3aa809a1f4ab849c3b203ec6b20846987916fa26b08c12d17d534dffd85`.
- Repaired seven existing household records with verifiable owners: filled missing barangay and member-account access metadata only. No ownership was guessed, no existing membership links were reassigned, and no records were deleted.
- Repair writes used update-time preconditions to avoid overwriting concurrent changes.
- Local backups are under `.expo/data-backups/`, which is ignored by Git. They contain private records and must not be committed or shared publicly.
- One household has no verifiable owner and was left unchanged for administrator review.
- One older evacuation record has no individual member IDs. It was not rewritten or used to invent attendance/occupancy. It needs administrator reconciliation before reliable check-out or duplicate-member handling is possible for that old entry.
- No test reports, sample users, live advisories, or notifications were created during final verification. The sample evacuation center was preserved.

## Contracts Other Clients Must Follow

- Resident feed queries must select `verification == 'Verified'`; own-report queries must select `reporterId == signedInUid`.
- BO review and attendance queries must select the account's `barangayId`; LGU may query all. An older client that queries every private report as a resident/BO will now be denied.
- A resident report is created as `Pending`; only authorized review may change its verification. New reports include `priority`, `barangayId`, `reporterId`, and `submittedByOfficial`.
- Household approval and attendance must use the paired writes in `src/services/households.ts` and `src/services/attendance.ts`, not unrelated counter updates.
- Road-condition and evacuation-center map reads remain available. The unused `watchMapReports` helper was not changed; it must not be reused for an unrestricted resident query.
- No separate website code was changed or tested in this pass.

## Not Yet Production-Verified

1. Remote push delivery: the event queue, bounded retries, device checks, receipt checks and cleanup code are in `functions/`. They are NOT deployed. The project currently reports billing disabled; enabling a billable plan requires owner approval and was not attempted.
2. Native push credentials: a real EAS project ID, Android FCM credentials, an installed development/production build, and a physical-device delivery test are still required. No key or credential was fabricated. The in-app inbox can work in Expo Go, but Android remote push cannot.
3. Delivery is best-effort/at-least-once, not a guaranteed emergency channel. A provider receipt is not proof that a person received or read a message. A process failure after network acceptance can result in a retry.
4. Offline coverage: unsent reports and attendance survive app restarts on the device and retry when the authenticated app is active and connected. Household lookup and reference data require a previous successful cache load, otherwise use manual attendance. Cold-start sign-in/profile loading while completely offline is not guaranteed, and a closed app is not a guaranteed background uploader.
5. A new-account authentication success followed by a failed initial profile write can still require administrator account repair; no existing accounts are deleted automatically to hide this condition.
6. Camera scanning, image upload from two separate phones, email delivery, and native notification taps need physical-device acceptance testing. No authorized phone or emulator was connected to ADB during final checks.
7. Language preference does not translate the entire app. Independent live weather ingestion, LGU website management and institutional acceptance/testing remain outside this pass. Use official published advisories, not simulated live information.

## Verification

- `npx tsc --noEmit`: passed.
- `npm test`: 9 passed (phone/role validation, recovery, QR parsing, priority, alert visibility, read timeouts, attendance planning).
- `npm run test:rules`: 9 passed in isolated project `demo-ligtas-tests`; no live records used. Covers role escalation, scoped queries, draft privacy, membership approval/rejection, coupled occupancy writes, duplicate/closed/full/other-area attendance and private device tokens.
- `npm --prefix functions test`: 2 passed (targeting/preferences and retry policy). This is not a deployed end-to-end push test.
- `npx expo lint`: no errors; 9 pre-existing warnings remain in untouched map files and `SuccessScreen.tsx`.
- `npx expo export --platform android --output-dir .expo/qa-android --max-workers 2`: passed, 2,013 modules, 7.82 MB bundle. This is a JavaScript bundle check, not an APK/device test.
- `git diff --check`: passed; Git reports Windows line-ending normalization warnings only.
- Map file hashes match the versions captured before this pass, including the already-modified `mapData.ts`.

For Windows rule tests, set `JAVA_HOME=F:\Android\jbr` and include its `bin` directory on `PATH` before running the npm script. The notification worker declares Node 22; local policy tests also passed on the available Node 24 runtime.

No commit or GitHub push was performed in this pass.
