# StadiumIQ 100% Readiness Plan

This plan targets the two remaining score gaps: Google Services depth and code quality evidence.
The goal is not to add disconnected APIs, but to show a complete Google Cloud workflow for live
stadium operations.

## Target Architecture

```mermaid
flowchart LR
  Admin[Admin Command Center] --> FirestoreEvents[Firestore stadium_events]
  FirestoreEvents --> Functions[Cloud Functions v2]
  Functions --> Gemini[Gemini 2.5 Flash]
  Functions --> Decisions[Firestore ai_decisions]
  Functions --> LiveData[Firestore live/*]
  Functions --> FCM[Firebase Cloud Messaging]
  Functions --> Telemetry[Firestore analytics_events]
  Telemetry --> BigQuery[Firestore to BigQuery Extension]
  Admin --> Maps[Google Maps Routes + Places]
  FCM --> Fan[Fan PWA]
  LiveData --> Fan
  BigQuery --> Dashboard[Looker Studio / Ops Analytics]
```

## Google Services Evidence

| Service | Current / Added Use | Score Value | Official Docs |
| --- | --- | --- | --- |
| Cloud Functions v2 | Firestore-triggered AI decisions plus callable Gemini and FCM endpoints | Server-side orchestration, auth/App Check aware APIs | https://firebase.google.com/docs/functions |
| Gemini | Incident summaries, chat guidance, operational decisions | AI/ML across workflow | https://ai.google.dev/gemini-api/docs/structured-output |
| Firestore | Live zones, routing, incentives, notifications, AI decisions | Real-time sync between admin and fan app | https://firebase.google.com/docs/firestore |
| Firebase Cloud Messaging | Fan push alert registration and broadcast endpoint | True fan PWA alerts | https://firebase.google.com/docs/cloud-messaging |
| Firebase App Check | Client initialization plus callable enforcement | Abuse protection for expensive AI/FCM endpoints | https://firebase.google.com/docs/app-check |
| Firebase Remote Config | Crowd spike threshold controls agent safety level | Runtime tuning without redeploy | https://firebase.google.com/docs/remote-config |
| Firebase Performance | Custom traces around Gemini decision rendering | Performance visibility | https://firebase.google.com/docs/perf-mon |
| Firebase Storage | Incident imagery upload with dedicated rules | Evidence/ops media handling | https://firebase.google.com/docs/storage |
| BigQuery | `analytics_events` collection is ready for Firestore-to-BigQuery export | SQL analytics and ML anomaly detection | https://firebase.google.com/docs/firestore/solutions/bigquery |
| Maps Platform | Live map, routes, places integration path | Geospatial routing and venue services | https://developers.google.com/maps/documentation/routes |

## Next Implementation Milestones

1. Install the Firestore to BigQuery extension for:
   - `analytics_events`
   - `stadium_events`
   - `ai_decisions`

2. Add a Looker Studio dashboard:
   - AI decisions by scenario
   - Average density by zone
   - Notification delivery volume
   - Incident response latency

3. Upgrade `SmartMap`:
   - Add polygons for every stadium zone
   - Use Routes API Compute Routes for walking paths
   - Use Nearby Search (New) with field masks for concessions/services

4. Add Firebase Emulator tests:
   - Firestore rules for admin, fan, and unauthenticated users
   - Callable function auth failures
   - AI fallback behavior when `GEMINI_API_KEY` is absent

5. Add CI:
   - `npm run verify`
   - `npm --prefix functions run build`
   - Firebase rules tests
   - Lighthouse or Playwright accessibility smoke test

## Demo Checklist

- Sign in as an admin user with the `admin` custom claim.
- Trigger `post-game-exodus` from the admin dashboard.
- Confirm a `stadium_events` document is created.
- Confirm `analyzeCrowdSpike` writes an `ai_decisions` document.
- Confirm fan notification updates in Firestore and the fan PWA.
- Enable push alerts in fan mode and verify FCM token registration.
- Run a test `sendFanBroadcast` callable as admin.
- Show `analytics_events` entries ready for BigQuery export.
- Run `npm run verify` before submission.

## Security Notes

- Store `GEMINI_API_KEY` as a Cloud Functions secret.
- Restrict browser API keys by HTTP referrer.
- Restrict Maps APIs to only the required APIs.
- Enable App Check enforcement after validating token metrics.
- Grant Cloud Functions service account only the required Firebase/BigQuery/FCM roles.
- Keep Storage writes image-only and below 10 MB.

## Cost Controls

- Use Gemini Flash for operational responses.
- Keep AI prompts short and structured.
- Use BigQuery partitioned tables for exported telemetry.
- Use Places field masks so only necessary fields are billed.
- Cache common routes between sections and gates.
