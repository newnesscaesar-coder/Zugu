# Zugu dispatch pilot
The customer app currently uses WhatsApp. The preview branch customer index.html, app-extras.js and customer-dispatch.js implement a Firestore reservation for instant ordinary rides and uncomplicated immediate delivery. The provided index.patch documents the change relative to the customer production index. The Android packaging workflow includes the new helper. Merge only the customer change after testing and approval; do not enable before checking rules and provisioning approved riders. The existing customer app and legacy Firestore matches remain unchanged.
 
## Privacy and matching
Admin creates `dispatchRidersV1/{Firebase Auth UID}` with approved (boolean), services (array such as ride:boda, deliver:boda), online (boolean, initially false), heartbeatAt (timestamp), offerId (empty string). Never include names, phones, vehicle records, photos, GPS or any other private data in this availability collection. A rider can change presence only, not approve themselves. A signed-in customer searches up to 30 approved online anonymous records, filters by requested service and freshness, and reserves one using a Firestore transaction. This pilot is first eligible, NOT nearest-rider matching. One active request per customer and one per rider; matching can be retried if no eligible online rider. The exact pickup and destination are visible only to the customer and assigned approved rider while active. Client-supplied fare is an estimate, not an authoritative payout. No wallet settlement, background push notification or payment is included. Existing WhatsApp fallback remains for no available rider after customer confirmation; scheduled and complex bookings stay in WhatsApp.
 
## Deployment
Use the existing Firebase project, no plan upgrade. Compare `security.rules` with the current published rules; apply only additive dispatch matches and preserve all legacy permissions. Run emulator tests before publishing. Rider build remains a preview until approved. Customer production APK must be updated separately to start submitting dispatch requests. Test on two devices with distinct accounts; approve the actual rider with the required service first, go online, and request a real pickup with consent. Test cancel, decline and complete as well; no real financial records are generated. Do not seed fake rider approvals or customer orders in production.

## Rider 0.6 phone alerts and private ride history (preview; activation required)
The Android client uses local notifications for confirmed foreground offers and registers its Firebase Cloud Messaging token in the private, owner-write-only `dispatchRiderDevicesV1/{uid}/installations/{id}` collection. Never copy tokens into public availability records. The `notifyAssignedRider` server trigger sends a generic high-priority alert only for a current assigned offer. The `saveRiderBookingHistory` trigger stores a minimized per-rider record of a terminal booking without addresses or customer IDs. Only the assigned rider may read their own history; only the backend may create it. Rider notifications depend on Android permission, FCM registration, connectivity, and an eligible assigned offer. The existing 3-minute foreground heartbeat eligibility lease is unchanged; this is not always-on background dispatch.

Before deployment, review the exact live project/rules, run the emulator tests, and confirm Cloud Functions is enabled on the project's existing billing plan (do not upgrade it without owner approval). From an authorized Firebase CLI session in the repository:
```sh
npm --prefix dispatch/functions ci
npm --prefix dispatch/functions test
firebase deploy --config dispatch/firebase.json --project zuguride-28851 --only firestore:rules,functions:notifyAssignedRider,functions:saveRiderBookingHistory
```
Do not use a client Firebase API key as an admin credential. Verify with approved rider and customer accounts on two real phones: allow notifications, go online, offer booking foreground and background, tap an alert, cancel/decline/complete, verify private history and sign-out. A stale/cancelled alert must not open an order. These changes do not modify the customer APK or enable payments.

## Selected free-plan deployment alternative: Hostinger

When Firebase is on Spark, use `hostinger/` instead of the Cloud Functions
deployment above. See [Hostinger instructions](hostinger/README.md) for the
persistent notification/history worker and optional one-minute scheduled fallback.
This preview has not been activated in production. Confirm the hosting plan,
secure server credentials, rules, permissions and actual two-device delivery
before publishing. Do not run both backends.
