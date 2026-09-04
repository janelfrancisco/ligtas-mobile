# Emergency Module Note

This note describes what the LigTAS Emergency side should do, based on the system needs for flood alerts, evacuation assistance, emergency response, and LGU/barangay monitoring.

## Purpose

Emergency mode should help a resident act quickly during an active flood or danger situation. It should prioritize clear instructions, critical alerts, nearby evacuation centers, and direct contact with responders.

## Resident Emergency Flow

1. Enter Emergency mode from the app header.
2. Show only urgent information first:
   - Critical flood alerts.
   - Evacuation notices.
   - Nearby evacuation centers.
   - Emergency hotlines.
3. Let the resident open the nearest evacuation center and navigate to it.
4. Let the resident call emergency contacts with one tap.
5. Keep prepared/safety reminders available, but do not let them crowd the emergency screen.
6. If Firebase has no emergency data yet, show a calm empty state instead of fake emergency information.

## Emergency Alerts

Emergency alerts should come from the Firestore `alerts` collection.

Expected behavior:
- Show alerts marked as critical, severe, emergency, evacuation, or active flood warning.
- Sort newest alerts first.
- Include title, message, source, severity, affected barangay, and published time.
- Link alerts to a related location when coordinates or an address are available.
- Do not show draft alerts to residents unless an official publishes them.

Recommended fields:

```text
title
message
alertType
severityLevel
status
source
createdBy
barangayIds
publishedAt
createdAt
updatedAt
latitude
longitude
```

## Evacuation Centers

Evacuation centers should come from the Firestore `evacuationCenters` collection.

Expected behavior:
- Show available centers on the emergency evacuation screen.
- Show occupancy, capacity, status, address, and landmark.
- Let residents navigate to a selected center.
- Let officials update capacity and status from the official side.
- Keep sample evacuation center data only for demo until real LGU data is complete.

Recommended fields:

```text
name
address
barangayId
latitude
longitude
capacity
occupancy
status
landmark
contactNumber
updatedAt
```

## Hotlines

Emergency hotlines should eventually move from hardcoded app data to Firestore.

Expected behavior:
- Show MDRRMO, barangay, police, fire, ambulance, and Red Cross contacts.
- Make each number tappable using the phone dialer.
- Let LGU/barangay officials update contact numbers without changing app code.

Recommended collection:

```text
emergencyContacts
```

Recommended fields:

```text
name
number
type
barangayId
priority
isActive
updatedAt
```

## Official/LGU Responsibilities

Barangay officials and LGU/MDRRMO users should be able to support Emergency mode by managing the backend data:

1. Publish emergency alerts.
2. Update evacuation center status and capacity.
3. Verify resident flood and road reports.
4. Record evacuation check-ins.
5. Maintain emergency contact numbers.
6. Monitor which households have checked in.

## Backend Work Still Needed

1. Create Firebase-backed emergency contacts instead of the current hardcoded hotline list.
2. Add official alert publishing so draft alerts can become visible resident emergency alerts.
3. Add evacuation center capacity updates from the official side.
4. Connect emergency alerts to barangay filtering so residents see the most relevant warnings first.
5. Add notification triggers later for critical published alerts.

## Important Rule

Emergency screens must use real Firebase data. If data is missing, show an empty state or setup message. Do not invent active emergencies, fake flood warnings, or fake evacuation capacity during production use.
