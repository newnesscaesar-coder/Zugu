"""Verify signing preflight locally without an Apple certificate or private key."""
import datetime as dt
import hashlib
import importlib.util
from pathlib import Path
import unittest
import tempfile

spec = importlib.util.spec_from_file_location("signing", Path(__file__).resolve().parents[1] / "scripts/prepare-ios-signing.py")
signing = importlib.util.module_from_spec(spec)
spec.loader.exec_module(signing)
TEAM = "ABCD123456"
BUNDLE = "com.zuguride.app"
CERT = b"synthetic test certificate, not a key"
HASH = hashlib.sha1(CERT).hexdigest().upper()
NOW = dt.datetime(2026, 12, 29, tzinfo=dt.timezone.utc)
def profile():
    return {
        "TeamIdentifier": [TEAM],
        "UUID": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        "ExpirationDate": dt.datetime(2027, 12, 29),
        "DeveloperCertificates": [CERT],
        "Entitlements": {
            "application-identifier": TEAM + "." + BUNDLE,
            "get-task-allow": False,
            "com.apple.developer.applesignin": ["Default"],
        },
    }
IDENTITIES = f'  1) {HASH} "Apple Distribution: Example (ABCD123456)"'
class SigningPreflightTests(unittest.TestCase):
    def check(self, p):
        return signing.validate_profile(p, TEAM, BUNDLE, IDENTITIES, NOW)
    def test_matching_app_store_profile(self):
        uuid, h = self.check(profile())
        self.assertEqual(h, HASH)
    def test_expired_profile(self):
        p = profile(); p["ExpirationDate"] = dt.datetime(2025, 1, 1)
        with self.assertRaisesRegex(ValueError, "expired"):
            self.check(p)
    def test_no_ad_hoc_or_development_profile(self):
        p = profile(); p["ProvisionedDevices"] = ["fixture"]
        with self.assertRaisesRegex(ValueError, "App Store distribution"):
            self.check(p)
    def test_wrong_bundle(self):
        p = profile(); p["Entitlements"]["application-identifier"] = TEAM + ".com.other.app"
        with self.assertRaisesRegex(ValueError, "bundle ID"):
            self.check(p)
    def test_missing_apple_signin_entitlement(self):
        p = profile(); del p["Entitlements"]["com.apple.developer.applesignin"]
        with self.assertRaisesRegex(ValueError, "Sign in with Apple"):
            self.check(p)
    def test_app_target_settings_are_scoped(self):
        content = 'CODE_SIGN_STYLE = Automatic;\nCODE_SIGN_ENTITLEMENTS = App/App.entitlements;\n' * 2
        with tempfile.TemporaryDirectory() as d:
            p=Path(d) / "project.pbxproj"; p.write_text(content)
            signing.configure_project(p,TEAM,profile()["UUID"],HASH)
            self.assertEqual(p.read_text().count("CODE_SIGN_STYLE = Manual;"),2)
            self.assertEqual(p.read_text().count("DEVELOPMENT_TEAM = " + TEAM),2)
    def test_wrong_certificate(self):
        p = profile(); p["DeveloperCertificates"] = [b"other"]
        with self.assertRaisesRegex(ValueError, "certificate"):
            self.check(p)

if __name__ == "__main__":
    unittest.main()
