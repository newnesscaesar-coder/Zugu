#!/usr/bin/env bash
# Run on a trusted macOS runner with Xcode 26+ and the requested release secrets.
# Never upload a signed app as a public GitHub release or artifact.
set -euo pipefail
umask 077
for key in ZR_IOS_TEAM_ID ZR_IOS_DIST_P12_BASE64 ZR_IOS_DIST_P12_PASSWORD ZR_IOS_PROFILE_BASE64 ZR_ASC_KEY_ID ZR_ASC_ISSUER_ID ZR_ASC_PRIVATE_KEY_BASE64; do
  if [[ -z "${!key:-}" ]]; then echo "Missing release configuration: $key" >&2; exit 1; fi
done
[[ "$ZR_ASC_KEY_ID" =~ ^[A-Z0-9]{10}$ ]] || { echo "Invalid App Store Connect key ID" >&2; exit 1; }
[[ "$ZR_ASC_ISSUER_ID" =~ ^[a-fA-F0-9-]{36}$ ]] || { echo "Invalid App Store Connect issuer ID" >&2; exit 1; }
[[ -f ios/App/App/GoogleService-Info.plist ]] || { echo "Firebase iOS configuration must be bundled before release." >&2; exit 1; }

WORK=$(mktemp -d "${RUNNER_TEMP:-/tmp}/zr-ios-signing.XXXXXX")
KEYCHAIN="$WORK/build.keychain-db"
KEYCHAIN_PASSWORD=$(openssl rand -hex 32)
PROFILE_INSTALLED=""
API_KEY_FILE=""
# Delete transient credentials whether the archive succeeds or fails.
cleanup() {
  security delete-keychain "$KEYCHAIN" >/dev/null 2>&1 || true
  [[ -z "$PROFILE_INSTALLED" ]] || rm -f "$PROFILE_INSTALLED"
  [[ -z "$API_KEY_FILE" ]] || rm -f "$API_KEY_FILE"
  rm -rf "$WORK"
}
trap cleanup EXIT
export WORK
# Write only the authorized credentials, never echo or print their contents.
python3 - <<'PY'
import base64, os
from pathlib import Path
work=Path(os.environ['WORK'])
for env,name in [('ZR_IOS_DIST_P12_BASE64','distribution.p12'),('ZR_IOS_PROFILE_BASE64','app.mobileprovision'),('ZR_ASC_PRIVATE_KEY_BASE64','auth.p8')]:
    (work/name).write_bytes(base64.b64decode(os.environ[env],validate=True))
PY
security create-keychain -p "$KEYCHAIN_PASSWORD" "$KEYCHAIN"
security set-keychain-settings -lut 3600 "$KEYCHAIN"
security unlock-keychain -p "$KEYCHAIN_PASSWORD" "$KEYCHAIN"
security import "$WORK/distribution.p12" -P "$ZR_IOS_DIST_P12_PASSWORD" -T /usr/bin/codesign -T /usr/bin/security -t cert -f pkcs12 -k "$KEYCHAIN"
security set-key-partition-list -S apple-tool:,apple: -k "$KEYCHAIN_PASSWORD" "$KEYCHAIN" >/dev/null
security list-keychains -d user -s "$KEYCHAIN"
security find-identity -v -p codesigning "$KEYCHAIN" > "$WORK/identities.txt"
security cms -D -i "$WORK/app.mobileprovision" > "$WORK/profile.plist"
python3 scripts/prepare-ios-signing.py "$WORK/profile.plist" "$WORK/identities.txt" "$WORK"
PROFILE_UUID=$(cat "$WORK/profile_uuid")
# Xcode 16+ provisioning profile directory; also support standard mobile-device location.
mkdir -p "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
PROFILE_INSTALLED="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles/$PROFILE_UUID.mobileprovision"
cp "$WORK/app.mobileprovision" "$PROFILE_INSTALLED"
# Unique build number for reruns, avoiding duplicate App Store build numbers.
xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$WORK/ZuguRide.xcarchive" \
  archive OTHER_CODE_SIGN_FLAGS="--keychain $KEYCHAIN"
xcodebuild -exportArchive -archivePath "$WORK/ZuguRide.xcarchive" \
  -exportPath "$WORK/export" -exportOptionsPlist "$WORK/ExportOptions.plist"
shopt -s nullglob
IPAS=("$WORK/export/"*.ipa)
[[ ${#IPAS[@]} -eq 1 ]] || { echo "Expected exactly one signed IPA" >&2; exit 1; }
# Keep app credentials private and submit via Apple, not a public artifact.
mkdir -p "$HOME/.appstoreconnect/private_keys"
API_KEY_FILE="$HOME/.appstoreconnect/private_keys/AuthKey_$ZR_ASC_KEY_ID.p8"
[[ ! -e "$API_KEY_FILE" ]] || { echo "App Store Connect authentication file already exists" >&2; API_KEY_FILE=""; exit 1; }
cp "$WORK/auth.p8" "$API_KEY_FILE"
xcrun altool --validate-app -f "${IPAS[0]}" -t ios --apiKey "$ZR_ASC_KEY_ID" --apiIssuer "$ZR_ASC_ISSUER_ID"
xcrun altool --upload-app -f "${IPAS[0]}" -t ios --apiKey "$ZR_ASC_KEY_ID" --apiIssuer "$ZR_ASC_ISSUER_ID"
echo "Upload accepted by Apple. Wait for App Store Connect processing and add the build to TestFlight before claiming installation is possible."
