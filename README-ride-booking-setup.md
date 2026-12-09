# ZuguRide ride booking setup

This version supports current GPS pickup, Google Maps destination search and routing, the ZuguRide fare rules, and a live Firestore ride-request status screen.

## Fare rates

- Boda: UGX 500 base + UGX 500/km + UGX 70/min; minimum UGX 2,000.
- Standard car: UGX 1,500 base + UGX 1,000/km + UGX 100/min; minimum UGX 6,000.
- XL/family car: UGX 2,000 base + UGX 1,300/km + UGX 120/min; minimum UGX 8,000.
- Premium/executive: UGX 3,000 base + UGX 1,800/km + UGX 150/min; minimum UGX 12,000.
- Formula: base + road kilometres × per-km rate + estimated minutes × per-minute rate, then apply the minimum fare.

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

Ride requests are written to Firestore with a `searching` status. The rider screen listens for a dispatch/driver service to update the request to `accepted` or `driver_assigned` and add driver details (`driverName`, `driverVehicle`, `vehiclePlate`, `driverPhone`). A driver app or dispatch service must write that assignment; this repository does not currently include one. Location, Places search, routing and reverse geocoding require Android location permission and a configured Google Maps key.
