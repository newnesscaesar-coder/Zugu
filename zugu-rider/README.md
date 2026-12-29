# Zugu Rider — separate provider app preview (0.1.0)

Native app identity: `com.zuguride.rider` / Zugu Rider.
Uses the existing ZuguRide ZR icon and original rider photo. The customer app and its
WhatsApp ordering flow are untouched. A separate Capacitor package supports Android
and iOS project generation. This branch is a first driver-side development milestone,
not an operational ride-hailing service.

## Preview
```sh
cd zugu-rider
npm ci
npm test
npm run preview
# http://127.0.0.1:4174/
```
An Android GitHub Actions job generates a debug APK and uploads it as an artifact;
there is no production signing or auto-update publication. It is deliberately labeled
Demo mode. Use Home > Go online > accept > arrive > start > complete to try the
booking and wallet flow, including simulated commission debt and repayment. Device
data stores only test fixtures in localStorage. Reset via Profile.

## Pricing source
Original user-provided **Zugu ride price rules 2.docx**, sections 1, 2, 3, 6, 7, 8 and 9.
Configuration is separated from UI in `server/pricing.json`; the reusable engine lives
in `server/engine.mjs`. Only the clearly labeled preview copies that config and logic
to static demo assets. Launch commission: boda ride/delivery and tukutuku delivery
8%; approved car ride 12%; pickup/van/truck delivery, negotiated transport and rent
10%. The service charge is commissionable; tips, deposits and other pass-throughs
are not. Cash commission consumes available balance then increases debt. Online
net earnings settle outstanding commission then credit the wallet (debt offset is
a proposed settlement behavior for client confirmation). Warning at UGX 10,000,
lock at UGX 15,000; partially repaying a restricted account does not restore new
booking access until its debt is cleared. No active job is interrupted. No duplicate
commission for the same completed booking. The preview uses cash and hypothetical
confirmed online transactions, not real funds. Rental/commercial samples use
approved quotes, not a newly invented rental pricing policy.

## Required before live release
- Register distinct rider application IDs with Firebase and Android/iOS distribution.
- Implement authenticated provider accounts, identity and vehicle verification,
  per-service approval and availability. No genuine driver documents are collected
  by this preview.
- Implement a secure transactional backend, not localStorage, for dispatch and
  concurrent job acceptance, quote snapshots, idempotent settlement, refunds,
  pending/available/outstanding wallet balances, audited admin pricing changes by
  city/class/effective date, payment-provider webhooks and reconciliation.
- Connect customer bookings to real dispatch instead of the existing WhatsApp
  routing only after approval. Implement live maps, verified location permissions,
  background notifications, delivery proof and rental handover. Never expose
  customer locations to unassigned drivers.
- Agree on discounted-fare commission, cancellations, ride waiting, electric-boda
  surcharge, rental extras, and any promotional dates with the client; do not
  finalize undefined pricing or payment policy in code.
- Confirm Android signing, device verification, release updates and Apple Developer
  membership/signing if native iOS distribution is intended.

## 0.2.0 preview
- Existing ZuguRide visual language: dark forest theme, lime gradient buttons,
  white Google button, five thin bottom-navigation icons, circular map controls.
- Firebase email/password sign-in, sign-up, password reset and session restoration
  use the existing project's public client configuration. Signing in establishes
  identity only; no rider is approved for live bookings. Preview mode is explicitly
  separate and uses fake bookings. Google popup is wired for web; Android Google
  sign-in requires registering the distinct Rider package with its signing SHA
  and providing its native Firebase config/plugin before activation. No production
  provider records or financial records are created by this preview.
- In-app Google Maps uses the existing project's key, approximate demo landmarks
  and optional foreground GPS permission. The road route is obtained from Google
  when available; it is never a live dispatch route, and sample fares are not
  recalculated from GPS. Physical-device permissions, key restrictions and live API
  responses require testing; no location is sent to a dispatch backend.
- Profile > Settings > App updates checks the Rider-specific release tags only.
  The build workflow signs Rider with the project's existing signing secrets if
  available; otherwise it produces a test APK and disallows publishing. A separate,
  explicitly requested workflow action publishes rider-android-<build> with
  --latest=false and never changes the customer app's latest release. Do not
  publish until the user approves. The first 0.1 preview was debug-signed;
  replacing it may require uninstall/reinstall due to a different signature.
