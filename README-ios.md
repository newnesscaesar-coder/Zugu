# ZuguRide for iPhone

This branch adds iOS support to the existing Capacitor 7.4.3 application. It keeps the same booking screens, UGX pricing, assets, Firebase JS account state, in-app maps and WhatsApp handoff. The Android release on main is not changed by this branch.

## Build and test

The iOS compatibility workflow runs on the iOS development branch, compiles a real unsigned Xcode simulator app, attempts a launch on an available iPhone simulator, and saves a simulator app ZIP and screenshot. These are not installable on an ordinary physical iPhone.

Local macOS development (Xcode, CocoaPods, Node 22, Python 3 and Pillow):
```sh
npm ci
python3 -m pip install Pillow
npm run prepare:web
npm test
npm run build:auth
npx cap add ios
python3 scripts/configure-ios.py
(cd ios/App && pod install)
npx cap open ios
```
For later edits run `npm run ios:prepare` so that Capacitor's generated Podfile, Google sign-in subspec and plist configuration are refreshed in the correct order. Run these commands from the repository root. Do not commit generated Firebase files or Apple signing material.

## Configure the same Firebase project
- Register a new **iOS app** in the existing Firebase project using bundle ID `com.zuguride.app` (the existing Android identity is unchanged).
- Download its iOS `GoogleService-Info.plist`. Enable Google and Apple providers in Firebase Authentication. The iOS app uses native Google/Apple credential acquisition, then signs in to the existing Firebase JS SDK so Firestore uses the same account session.
- In GitHub Actions repository secrets add `ZR_IOS_FIREBASE_PLIST_BASE64` containing the base64 encoding of that plist. For local builds use the same environment variable. The configuration script validates the bundle and project before bundling it and registers its reversed Google client ID. The iOS plugin is deliberately not registered when the plist is absent (avoids a Firebase startup crash). In this mode Google and Apple sign-in show setup messages; email/password can still use the existing JS Firebase service.
- Apple sign-in also needs the Apple developer App ID's Sign in with Apple capability, an appropriate provisioning profile and Firebase's Apple provider configuration.
- Maps still use the existing JavaScript Maps SDK and fare calculation. Verify Maps key restrictions against the iOS WebView and the required Maps/Places/Routes APIs. If a dedicated client key is needed, configure `ZR_IOS_MAPS_KEY` in GitHub Actions; it will be shipped in the client, so restrict its APIs and monitor usage. Do not supply a server-side credential.

## App Store/TestFlight release gates

- Activate Apple Developer membership, create the App Store Connect record and configure signing certificates and provisioning. Set numeric listing ID in Actions variable `ZR_IOS_APP_STORE_ID` after the app listing exists. The updater uses the App Store only, never APKs.
- Test onboarding (no initial fingerprint/passcode request), subsequent launches, Face ID/Touch ID/passcode success and cancellation, two-minute inactivity and background app-switcher privacy on real iPhones.
- Test sign-in, account switching, location permissions, map/route access, correct fare calculation, service booking including scheduled hires and WhatsApp handoff.
- Test local notification authorization and tap handling. Remote push notifications require a separate APNs/FCM enrollment and backend that sends notifications; local reminders alone do not provide remote pushes.
- Complete App Store privacy disclosures, privacy manifests/required-reason audits, account deletion and Apple sign-in token revocation requirements, and production device testing before submission. User account deletion and remote push handling are not implemented by this compatibility patch.
