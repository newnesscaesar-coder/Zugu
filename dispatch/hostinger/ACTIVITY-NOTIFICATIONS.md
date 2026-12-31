# Activity notification preview

The existing booking-offer path and channel remain unchanged. The Hostinger worker
adds private per-account events for accepted/cancelled/declined/expired/completed
bookings, with different customer and rider thank-you messages. The event key
is stable per role and request; delivery claims are server-only. The worker
never sends fare, trip locations or payment confirmation on the lock screen.

Deployment order: deploy the matching Firestore rules, update the Hostinger
worker from this preview branch and restart it, then install updated APKs.
Users need to grant Android notification permission; verify the two devices
with a completed test ride before release. Device registration and actual
FCM delivery have not been verified by pure unit tests.

Promotions are optional and disabled by default. For an approved promotion,
create a local JSON file with a unique stable campaign id, role (customer or
rider), actual approved title and body, and explicit recipient UIDs. Run
`node send-promotion.mjs /path/to/campaign.json` in the authenticated worker
environment. The script checks the role-specific opt-in, uses stable event IDs,
and does not send to users who opted out. Do not commit campaign files, UIDs,
or credentials. No campaign has been sent automatically.

Customer saved vehicle hire reminders are local Android schedules at 24 hours
and 1 hour; saved hire is not a confirmed booking. The current rider dispatch
system does not yet support advance assigned bookings. Do not invent riders'
future reservations.
