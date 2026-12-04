# Incident-based report assignment

Report verification uses the incident pin, not the reporter's home barangay. Resident profiles and household assignments are unchanged.

## Creation and review

- Mobile outbox jobs keep their existing IDs and photo uploads and retry through authenticated POST /reports/submit. The backend validates the report owner and coordinates, derives the target barangay, and atomically creates a report and its road-condition mirror. Replaying the same job does not create another report.
- The existing official POST /reports form also derives the barangay from coordinates. A missing or outside-town pin is rejected. Body-supplied barangay, reporter and verification fields cannot redirect a resident's report or approve it.
- An authenticated BO submission is automatically Verified, including incidents outside the BO's assigned barangay. The server derives the role from the active profile and records the submitter, verifier and submission audit atomically. Resident submissions remain Pending; only a BO assigned to the incident barangay can review them. Existing authorized LGU direct-submission behavior is preserved.
- Verification lists and review permissions continue to use reports.barangayId, which now contains the incident barangay. Residents retain access to their own reports. Client-side report and road-mirror creation is denied by Firestore rules; review updates cannot change routing coordinates, area, or forge reviewer identity/timestamps.
- For a road extent, the primary incident pin (the first endpoint) determines the verification barangay. The extent is retained for map display.

## Boundary data

src/config/barangayBoundaries.json contains the nine OpenStreetMap administrative boundary relations for Balagtas, retrieved through Nominatim. Each feature includes its original relation URL; retrieval time, attribution and ODbL-1.0 license are recorded in the file. The geometry is used server-side without network geocoding during submissions. Boundary gaps and ambiguous shared edges produce an explicit location error, never a fallback to a resident address. Have the LGU validate these polygons against its current GIS boundaries before broad rollout.

## Rollout

1. Deploy the updated backend before switching the mobile upload path; /reports/submit must be reachable. Deployments must include the new JSON config, which TypeScript copies into dist/config.
2. Update the mobile application and verify submissions before deploying the paired Firestore rules. Older apps that create reports directly will need updating once those rules are deployed. An old queued report without a usable map pin needs user review; it is not silently assigned to their home area.
3. A preview of existing pending report corrections can be obtained from ligtas-backend with: npm run build, then node scripts/reroute-pending-reports.cjs. The script is read-only by default. Review the proposed assignments, then explicitly use --apply to update eligible pending records and their mirrors transactionally. Verified/rejected/resolved history is skipped. No report IDs, descriptions, timestamps, attachments, user profiles, household or evacuation records are deleted.

## Download QR

The household QR modal offers Download QR alongside sharing. Android saves the existing rendered PNG (including the household reference) using the system folder picker, without requiring MediaLibraryNext in Expo Go. Cancelling the picker does not report success. iOS loads the legacy media-library implementation only when saving to photos with write-only permission; web downloads a PNG file. A new native APK build is required for the media-library dependency and permission plugin. Expo Go includes the module in SDK 57; physical-device saving still needs a device smoke test.
