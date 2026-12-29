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

## TestFlight build pipeline (Apple Developer membership required)

The `ios-testflight.yml` workflow uses macOS 26 with an iOS 26 SDK, builds a Release archive for a physical iPhone (not the simulator), validates the signature/profile and exports an App Store distribution IPA, then validates and uploads it to App Store Connect. The binary and signing credentials are kept in temporary runner storage and are not published to this public repository.

1. The rightful app owner enrolls in the [Apple Developer Program](https://developer.apple.com/programs/enroll/). For company enrollment, use the client's legal entity and D-U-N-S number; for an individual, use the appropriate individual enrollment. The account holder accepts the agreements/payment.
2. In Certificates, Identifiers & Profiles, register explicit App ID `com.zuguride.app` (if available), enable Sign in with Apple, create an Apple Distribution identity and an **App Store Connect distribution** provisioning profile for that ID. Create a ZuguRide record in [App Store Connect](https://appstoreconnect.apple.com/).
3. Retrieve the existing Firebase iOS configuration file from the registered Apple app (the iOS app registration and sign-in providers already exist). Configure the matching iOS Google OAuth callback and signing capability; repeat real-device validation. The release workflow refuses to upload without the Firebase plist.
4. Set up a protected GitHub Actions environment called `ios-testflight`, ideally with required review and branch/tag restrictions. Enter these values as **environment secrets** (no keys or passwords in Git, chat or workflow logs):
   - `ZR_IOS_FIREBASE_PLIST_BASE64`
   - `ZR_IOS_TEAM_ID`
   - `ZR_IOS_DIST_P12_BASE64` and `ZR_IOS_DIST_P12_PASSWORD`
   - `ZR_IOS_PROFILE_BASE64`
   - `ZR_ASC_KEY_ID`, `ZR_ASC_ISSUER_ID`, `ZR_ASC_PRIVATE_KEY_BASE64` (App Store Connect API key for authorized uploads).
   - Optional `ZR_IOS_MAPS_KEY` and environment variable `ZR_IOS_APP_STORE_ID`.
5. After verifying the iPhone simulator build and consciously approving a beta upload, run the workflow for the `ios-compatibility` branch if GitHub permits dispatch or push an intentional `ios-testflight-*` tag pointing to the reviewed iOS commit. Do not tag or run it until the environment is configured.
6. Wait for Apple to process the signed upload. Complete the required TestFlight agreements, compliance questions and beta information. Add an internal tester (client's authorized App Store Connect account) or complete external TestFlight beta review and invite the tester. Install TestFlight on the iPhone and accept the invitation. Confirm that ZuguRide installs, launches and passes the real-device checks above. Only then call the iOS app installable. Public App Store publication is a separate review process.

**Signing preflight:** Local tests use synthetic data only. They check the expected bundle, team, certificate, expiry, App Store profile type and Apple sign-in capability. The real Xcode archive, Apple upload and installation must still be verified using the client's actual account and device.
