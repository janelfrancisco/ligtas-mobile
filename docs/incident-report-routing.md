# Incident-based report assignment

Report verification uses the incident pin, not the reporter's home barangay. Resident profiles and household assignments are unchanged.

## Creation and review

- Mobile outbox jobs keep their existing IDs and photo uploads and retry through authenticated POST /reports/submit. The backend validates the report owner and coordinates, derives the target barangay, and atomically creates a report and its road-condition mirror. Replaying the same job does not create another report.
- The existing official POST /reports form also derives the barangay from coordinates. A missing or outside-town pin is rejected. Body-supplied barangay, reporter and verification fields cannot redirect a resident's report or approve it.
- An authenticated BO submission is automatically Verified, including incidents outside the BO's assigned barangay. The server derives the role from the active profile and records the submitter, verifier and submission audit atomically. Resident submissions remain Pending; only a BO assigned to the incident barangay can review them. Existing authorized LGU direct-submission behavior is preserved.
- The mobile verification queue uses GET /reports/pending-queue. Every active BO can inspect pending report summaries across Balagtas. The queue displays the barangay derived from the saved incident pin. Full details and review actions are available to the assigned BO, and municipality administrators can inspect the reports through their existing access.
- A missing pin, a pin outside the polygons, or a pin with a boundary or ambiguous match appears as Needs location review / Unassigned. The backend checks the polygon again inside the verification or verify-and-group transaction. Residents retain access to their own reports. Firestore rules reserve report and road-mirror creation and review updates for the backend and keep the existing read rules.
- For a road extent, the primary incident pin (the first endpoint) determines the verification barangay. The extent is retained for map display.

## Flood map consolidation

Mobile and web compute display groups from their existing, authorized report results. A connected group is drawn as one selectable flood layer, with one marker and the individual reports listed newest first. The maximum reported water level summarizes the reports in the group. Each report retains its own water level and metadata. Web Map Monitoring shares the same grouped locations between its map and its sidebar.

- Full saved routes retain their shape and breaks. For a legacy report with two affected pins, the map restores the extent along connected mapped road geometry when the endpoints are within 40 m and the match is clear. An unmatched endpoint-only report retains its saved incident pin. A report with only one pin does not gain coverage.
- Saved path edges overlap when they are nearly collinear and cover the same geographic interval. The default tolerance is 1 mm for coordinate arithmetic. A matching mapped road ID permits up to 0.75 m of lateral difference on edges within about 2° of alignment. Nearby parallel roads with different or missing road IDs cannot qualify based on proximity alone.
- Shared vertices connect affected edges while known different roads remain separate at junctions. The renderer removes overlapping portions and joins their remaining edges at the retained extent. Branches use the same selectable layer. Unreported gaps remain separate, and invalid or outside-town vertices break paths.
- A point can support one unambiguous saved extent on the same road without extending it. A point cannot connect two extents. Point-only groups require matching road information within 5 m or nearly coincident coordinates within 1 m when the road is unknown. Known different roads remain separate. When a group has a line, its count marker sits on the reported coverage.
- The Resident map uses its existing approved-report subscription. Web staff can see Pending records according to their existing access. Pending records are evaluated separately and contribute no verified coverage or count. Inactive flood reports leave active groups when the underlying data refreshes. Web continues using its authenticated map resource with the existing refresh cadence and also refreshes on reconnect.
- Related Reports uses the same geographic rule for eligible flood records in the caller’s scope. The web can reject reports, resolve verified reports, and group already-verified reports. The backend checks every selected report’s status in the grouping transaction. Mobile BOs retain both verification actions for their assigned incidents. Existing incident membership does not change map geometry or individual report access.

The backend and Mobile share the flood coverage and road-routing logic. Web uses ES2020 modules generated with the Mobile repository’s TypeScript compiler. Run `node --test tests/flood-map-parity.cjs` in the backend, with `LIGTAS_MOBILE_PATH` and `LIGTAS_WEB_PATH` set to the application roots when needed. It checks the shared sources and road ways, then runs both map adapters with the same saved routes, legacy extents, point-only reports, and review statuses.

## Boundary data

src/config/barangayBoundaries.json contains the nine OpenStreetMap administrative boundary relations for Balagtas, retrieved through Nominatim. Each feature includes its original relation URL; retrieval time, attribution and ODbL-1.0 license are recorded in the file. The geometry is used server-side without network geocoding during submissions. Boundary gaps and ambiguous shared edges produce an explicit location error, never a fallback to a resident address. Have the LGU validate these polygons against its current GIS boundaries before broad rollout.

## Rollout

1. Deploy the updated backend before switching the mobile upload path; /reports/submit must be reachable. Deployments must include the new JSON config, which TypeScript copies into dist/config.
2. Make the updated report API available before rolling out the mobile queue. Verify submissions and review through the API before applying the paired Firestore rules. Older clients that write directly to Firestore need updating first. A queued report without a usable pin remains available for location review.
3. A preview of existing pending report corrections can be obtained from ligtas-backend with: npm run build, then node scripts/reroute-pending-reports.cjs. The script is read-only by default. Review the proposed assignments, then explicitly use --apply to update eligible pending records and their mirrors transactionally. Verified/rejected/resolved history is skipped. No report IDs, descriptions, timestamps, attachments, user profiles, household or evacuation records are deleted.

## Download QR

The household QR modal offers Download QR alongside sharing. Android saves the existing rendered PNG (including the household reference) using the system folder picker, without requiring MediaLibraryNext in Expo Go. Cancelling the picker does not report success. iOS loads the legacy media-library implementation only when saving to photos with write-only permission; web downloads a PNG file. A new native APK build is required for the media-library dependency and permission plugin. Expo Go includes the module in SDK 57; physical-device saving still needs a device smoke test.
