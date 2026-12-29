# Zugu Rider 0.3.0 — Android account and update release

Distinct native package: `com.zuguride.rider`. Customer ZuguRide is unaffected.

- Google sign-in uses the native Firebase Authentication plugin, the Rider Android
  Firebase app and permanent signing certificate verified in Firebase settings.
  The resulting Google ID token is exchanged for a Firebase JS SDK credential.
  Email/password, password reset, restoration and logout remain supported.
- The Android config uses the registered Rider app ID and the existing project's
  public API key and OAuth web client ID; only public client identifiers are included.
  SHA-1 and SHA-256 are registered for the Rider package. CI verifies the signer.
- Automatic APK update checks on launch and foreground resume, even before login;
  manual checks are available in sign-in and Profile > Settings > App updates.
  Releases are restricted to `rider-android-N`, ignoring customer releases.
- No demo sign-in bypass, fake bookings, wallet transactions or approval indicators.
  Genuine sign-in authenticates identity but does not grant provider approval.
- Embedded Google Maps and foreground position remain. Live dispatch, rider
  verification, wallets, payment, notification and customer booking integration
  remain unconnected. Their unavailable states are visible instead of fake data.

## Build and testing
```sh
npm ci
npm test
npm run prepare:preview
npm run build:auth
npx cap add android
bash scripts/android-brand.sh
npx cap sync android
```
The release workflow requires the permanent key. Its fingerprints were registered
with the project; changing that key would break Google auth and existing installs.
A genuine Google sign-in must be verified on an actual Android device.

## Pricing and backend
The supplied Zugu ride price rules 2.docx inform `server/pricing.json` and
`server/engine.mjs`. The engine tests remain intact, but financial calculations
must ultimately run on a secure server with authorised rider identities, verified
jobs and transactional settlement. Commission rules remain visible in the app.
Commission warning UGX 10,000, lock UGX 15,000, subject to the provided rules.

## 0.4.0 dispatch preview
Signed-in avatar is loaded from Firebase account profile data. The live dashboard
subscribes to the approved rider's reservation and its authorised order; tapping
the notification opens the real pickup marker and GPS-to-pickup road ETA. It shows
the customer fare and estimated service earnings net of the established commission.
See `../dispatch/README.md` for preview customer and Firestore deployment steps.
The rider must be approved by a trusted administrator, not by sign-in alone.

## 0.5.0 live location
Real Google Maps uses the same standard road-map styling as the customer app.
An approved assigned rider shares fresh GPS fixes only during an accepted booking,
while Zugu Rider is in the foreground. Customer tracking shows the road ETA and
pickup distance, hides stale positions, and stops when the booking ends. The
nested booking location rules were validated with the Firestore emulator. Device
GPS and real two-phone booking verification remain required; background location
and payment settlement are not included.
