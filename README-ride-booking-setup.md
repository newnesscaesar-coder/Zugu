# ZuguRide ride booking setup

This version adds a rider sign-in gate, Google or email/password authentication, current GPS pickup, Google Maps destination search, road-distance routing, boda/car fare estimates, and a Firestore ride request.

## Fare rates

- Boda: UGX 2,000 per kilometre
- Car: UGX 3,000 per kilometre
- Estimate formula: Google Maps road distance in kilometres × selected rate, rounded to the nearest shilling.

## Firebase

1. Create a Firebase project and register a Web app.
2. In Authentication, enable Google and Email/Password providers.
3. Create a Cloud Firestore database.
4. Publish `firestore.rules` from this folder in Firestore Rules.
5. Copy `app-config.example.js` to `app-config.js` and enter the Firebase web app values.
6. Add the app's sign-in domain to Firebase Authentication's authorized domains. For Android Google sign-in, Android app identity and SHA certificate configuration may also be required.

## Google Maps

1. Create a Cloud project and enable billing. Maps usage is pay-as-you-go; set a budget alert before testing.
2. Enable the Maps JavaScript API, Places API (New), Routes API, and Geocoding API.
3. Create an API key restricted to those four APIs. Once the app origin is finalized, add the matching website restriction for its Android WebView.
4. Enter it as `googleMapsApiKey` in `app-config.js`.
5. Copy the configured `app-config.js` into `www/app-config.js` before rebuilding the Android app. Android location permissions are added by `scripts/configure.py`.

## Current scope

Ride requests are written to Firestore with a `searching` status. Driver discovery, live driver location, dispatch/acceptance, fare adjustments, and payments are not connected yet; they need a driver app or dispatch service. Location and Maps require Android permission and a configured device/API key.
