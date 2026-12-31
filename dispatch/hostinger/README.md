# Zugu Ride — Hostinger dispatch backend (preview)

This is the Hostinger alternative to Firebase Cloud Functions. It uses the existing
Firebase project `zuguride-28851`, Firestore, and Firebase Cloud Messaging (FCM);
it does not require a Firebase Blaze upgrade. Firebase Spark usage limits still
apply. It does not replace the customer or rider Android apps, change pricing, or
move the database. Deploy only one backend option (do not also deploy the
Cloud Functions notification/history triggers).

## Before deploying

1. Confirm the existing Hostinger plan supports Node.js 22 and an always-running
   worker. A VPS is the recommended environment for continuous Firestore
   listening. Do not buy or upgrade anything without the owner's approval.
   If the existing hosting supports a Node.js command scheduled every minute,
   the optional scheduled mode below can be evaluated instead.
2. Create a separate app/service or subdomain; leave the client's other sites alone.
3. With authorized Google Cloud/Firebase access, provision a dedicated server
   service identity with only required Firestore data read/write and FCM send
   permissions, e.g. evaluate Firestore Datastore User and Firebase Cloud Messaging
   API Admin roles against current IAM requirements. These are server-side
   privileges and can bypass client rules; keep the credential tightly restricted
   and rotate/revoke it if exposed. Never use a Firebase client API key, commit a
   service-account key, put it in an APK, or share a key in chat.
4. Configure `FIREBASE_PROJECT_ID=zuguride-28851` and either
   `FIREBASE_SERVICE_ACCOUNT_JSON` (secure hosting environment setting) or
   `GOOGLE_APPLICATION_CREDENTIALS` (path to a securely permissioned server file
   outside the repository/web root). Configure PORT if the host requires it.
5. Compare current production Firestore rules with the tested preview rules
   (`../security.rules` in the repository), preserving all unrelated permissions.
   Apply only approved additive changes after rules tests. Do **not** deploy
   Functions on the free plan. Do not enable or publish untested changes.

## Always-running mode (preferred)

From this directory, on supported hosting:
```sh
npm ci
npm test
npm start
```
Run under the host's managed service/supervisor with automatic restart.
A private-configuration-free endpoint, `GET /health`, reports ready only after
the Firestore listener has received its first snapshot and an FCM dry-run verifies messaging access; HTTP 503 means starting
or reconnecting. Health alone is not proof of delivery to a physical phone. No public API exposes
orders, device tokens, or history. Keep logs private and use HTTPS if exposed.

## Scheduled mode (fallback, only after verifying hosting support)

Instead of starting the continuous listener, securely configure the same
environment and schedule `npm run dispatch:tick` every minute from this
directory using the hosting cron mechanism (Node.js 22 must be available).
The job finishes after a bounded query of the last five minutes of changed
orders, up to 250. Notifications can be delayed by the schedule and offers
may expire before delivery. A longer interval is not suitable for the current
two-minute offer TTL. Do not expose an unauthenticated HTTP endpoint to trigger
the job. Repeated overlapping runs use the same per-request transaction claims.

## Verification before release

- Run the tests, including the isolated Firestore emulator:
  `firebase emulators:exec --config ../firebase.json --only firestore --project demo-zugu-hostinger "node --test emulator.test.mjs"`
  (from this directory, if Firebase CLI and its emulator prerequisites are installed).
- Confirm the listener or scheduled command actually runs on the chosen plan.
- Use two consenting real phones, separate signed-in accounts, and a genuinely
  approved online rider. Allow Android notification permission; send a booking
  from the customer, check foreground and background alerts, sound, tap-to-open,
  then accept/decline/cancel/complete, check history and stale notification
  behavior. Do not create fake production test accounts or bookings without
  approval. Check sign-out and that unrelated riders cannot see the booking.
- Approved riders default to online, with an explicit offline choice retained.
  Foreground heartbeat is refreshed at sign-in/resume and every minute. A registered
  Android push installation and the continuously running worker's fresh readiness
  record allow a rider to receive background booking offers after the foreground
  lease expires. No device token is public. Registration expires after 30 days
  without renewal, invalid tokens are removed, and a stopped worker's readiness
  expires after three minutes. Android notification permission and connectivity
  are still required; a force-stopped app may not receive notifications. Expired
  unaccepted offers release the reservation. Background GPS is unchanged and not
  enabled by this release.
- Current request data is one order document per customer; the persistent
  listener's bounded catch-up scan and scheduled five-minute scan cannot recover
  old overwritten orders after an outage. Firestore usage must be monitored as
  volumes increase. FCM delivery is best-effort, not exactly once: the backend
  deduplicates sends per device via transactional claims and stable notification
  tags but a process crash can cause retries. History excludes addresses and
  customer IDs. The ledger is backend-only; apply a reviewed retention policy
  before scaling.
