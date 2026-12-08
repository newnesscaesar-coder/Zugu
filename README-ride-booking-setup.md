# ZuguRide ride booking setup

This version adds Google and email/password authentication, current GPS pickup, Google Maps destination search, road-distance routing, boda/car fare estimates, and a Firestore ride request.

## Fare rates

- Boda: UGX 2,000 per kilometre
- Car: UGX 3,000 per kilometre
- Estimate formula: Google Maps road distance in kilometres × selected rate, rounded to the nearest shilling.

## Firebase setup

1. Register the Android app using package name `com.zuguride.app` and the Web app in the `zuguride-28851` Firebase project.
2. In Firebase Authentication, enable Google as a sign-in provider and add the app signing certificate's SHA-1 fingerprint. The Android build workflow prints this fingerprint in its run summary.
3. Download the updated `google-services.json` after Google sign-in is enabled and the SHA-1 is added. Place it at the repository root; the Android workflow copies it into the generated Android app.
4. Keep the Firebase web app config in `app-config.js`. The Android sign-in bridge uses the native Firebase Authentication plugin and passes the Google ID token to the Firebase JavaScript SDK so Firestore receives the signed-in rider.
5. Create a Cloud Firestore database and publish `firestore.rules` from this folder.

## Google Maps

1. Enable the Maps JavaScript API, Places API (New), Routes API, and Geocoding API on a Google Cloud project with billing enabled.
2. Create a key restricted to those APIs and the app's origin/package.
3. Enter it as `googleMapsApiKey` in `app-config.js`.

## Current scope

Ride requests are written to Firestore with a `searching` status. Driver discovery, live driver location, dispatch/acceptance, fare adjustments, and payments are not connected yet; they need a driver app or dispatch service. Location and Maps require Android permission and a configured API key.
