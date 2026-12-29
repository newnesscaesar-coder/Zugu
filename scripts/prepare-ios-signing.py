"""Validate an App Store profile and configure only the native App target.

The signing certificate, profile and upload key belong in protected CI secrets.
Run this only after configure-ios.py and after importing the distribution identity.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import sys

ROOT = Path(__file__).resolve().parents[1]


def validate_profile(profile: dict, team: str, bundle: str, identities: str, now=None):
    now = now or dt.datetime.now(dt.timezone.utc)
    expiry = profile.get("ExpirationDate")
    if not isinstance(expiry, dt.datetime) or expiry.replace(tzinfo=dt.timezone.utc) <= now:
        raise ValueError("The Apple provisioning profile has expired or is invalid.")
    entitlement = profile.get("Entitlements", {})
    if not re.fullmatch(r"[A-Z0-9]{10}", team) or team not in profile.get("TeamIdentifier", []):
        raise ValueError("The provisioning profile does not belong to the configured Apple team.")
    if entitlement.get("application-identifier") != f"{team}.{bundle}":
        raise ValueError("The profile must match the exact ZuguRide bundle ID.")
    if entitlement.get("get-task-allow") is not False or "ProvisionedDevices" in profile or profile.get("ProvisionsAllDevices"):
        raise ValueError("Use an App Store distribution profile, not a development, ad hoc or enterprise profile.")
    if "Default" not in entitlement.get("com.apple.developer.applesignin", []):
        raise ValueError("Enable Sign in with Apple on the App ID and regenerate its profile.")
    profile_uuid = profile.get("UUID", "")
    if not re.fullmatch(r"[0-9A-Fa-f-]{36}", profile_uuid):
        raise ValueError("The provisioning profile has no valid UUID.")
    certs = {hashlib.sha1(c).hexdigest().upper() for c in profile.get("DeveloperCertificates", [])}
    valid = re.findall(r'\b([0-9A-Fa-f]{40})\s+"Apple Distribution:[^"]+"', identities)
    identity = next((h.upper() for h in valid if h.upper() in certs), None)
    if not identity:
        raise ValueError("The imported Apple Distribution certificate does not match the provisioning profile.")
    return profile_uuid, identity


def configure_project(project: Path, team: str, profile_uuid: str, identity: str):
    content = project.read_text()
    anchor = "CODE_SIGN_ENTITLEMENTS = App/App.entitlements;"
    if content.count(anchor) != 2 or content.count("CODE_SIGN_STYLE = Automatic;") != 2:
        raise ValueError("Generated Xcode App target differs from expected configuration; do not sign.")
    content = content.replace("CODE_SIGN_STYLE = Automatic;", "CODE_SIGN_STYLE = Manual;")
    content = content.replace(anchor, "\n\t\t\t\t".join([
        anchor, f"DEVELOPMENT_TEAM = {team};",
        f'PROVISIONING_PROFILE_SPECIFIER = "{profile_uuid}";',
        f'CODE_SIGN_IDENTITY = "{identity}";',
    ]))
    project.write_text(content)


def main():
    # security cms -D is run by the signing workflow; it provides the real Apple profile.
    decoded, identities_file, output = map(Path, sys.argv[1:4])
    team = os.environ.get("ZR_IOS_TEAM_ID", "")
    bundle = json.loads((ROOT / "capacitor.config.json").read_text())["appId"]
    profile_uuid, identity = validate_profile(plistlib.loads(decoded.read_bytes()), team, bundle, identities_file.read_text())
    configure_project(ROOT / "ios/App/App.xcodeproj/project.pbxproj", team, profile_uuid, identity)
    # The method and destination export a signed App Store binary for validation/upload.
    options = {
        "method": "app-store-connect",
        "destination": "export",
        "teamID": team,
        "signingStyle": "manual",
        "signingCertificate": identity,
        "provisioningProfiles": {bundle: profile_uuid},
        "manageAppVersionAndBuildNumber": False,
        "uploadSymbols": True,
        "stripSwiftSymbols": True,
    }
    (output / "ExportOptions.plist").write_bytes(plistlib.dumps(options))
    (output / "profile_uuid").write_text(profile_uuid)
    print("App Store profile, bundle identifier, entitlement and certificate match.")


if __name__ == "__main__":
    main()
