"""Apply ZuguRide-specific native configuration after `cap sync ios`.
No signing credential or production plist is created or embedded by default.
"""
from pathlib import Path
import base64
import json
import os
import plistlib
import re
import sys

root = Path(__file__).resolve().parents[1]
native = root / "ios/App"
app = native / "App"
project = native / "App.xcodeproj/project.pbxproj"
info_path = app / "Info.plist"
config_path = app / "capacitor.config.json"
podfile = native / "Podfile"
delegate = app / "AppDelegate.swift"
package = json.loads((root / "package.json").read_text())
bundle = json.loads((root / "capacitor.config.json").read_text())["appId"]
info = plistlib.loads(info_path.read_bytes())
cap = json.loads(config_path.read_text())
info.update({
    "CFBundleDisplayName": "ZuguRide",
    "NSFaceIDUsageDescription": "Use Face ID to securely unlock your ZuguRide account after setup.",
    "NSLocationWhenInUseUsageDescription": "ZuguRide uses your location while you use the app to set your pickup or work site and estimate fares.",
    "NSLocationAlwaysAndWhenInUseUsageDescription": "ZuguRide uses your location while you use the app to set your pickup or work site and estimate fares.",
    "UIUserInterfaceStyle": "Dark",
    "UISupportedInterfaceOrientations": ["UIInterfaceOrientationPortrait"],
})
# iPhone only for this first release. Apple can run iPhone apps in compatibility mode on iPad.
cap["plugins"]["FirebaseAuthentication"].update({"providers": ["google.com", "apple.com"], "skipNativeAuth": True})
cap["plugins"]["LocalNotifications"] = {}
plist_encoded = os.environ.get("ZR_IOS_FIREBASE_PLIST_BASE64", "").strip()
store_id = os.environ.get("ZR_IOS_APP_STORE_ID", "").strip()
if store_id and not re.fullmatch(r"\d{5,20}", store_id):
    raise SystemExit("ZR_IOS_APP_STORE_ID must be the numeric App Store ID")
is_configured = bool(plist_encoded)
pbx = project.read_text()
def insert_before(s, marker, line):
    if line.strip() in s: return s
    if s.count(marker) != 1: raise ValueError("Expected one Xcode template marker: " + marker)
    return s.replace(marker, line + "\n" + marker)
def add_resource(name, type_name, ref, build):
    global pbx
    pbx = insert_before(pbx, "/* End PBXBuildFile section */", f"\t\t{build} /* {name} in Resources */ = {{isa = PBXBuildFile; fileRef = {ref} /* {name} */; }};")
    pbx = insert_before(pbx, "/* End PBXFileReference section */", f"\t\t{ref} /* {name} */ = {{isa = PBXFileReference; lastKnownFileType = {type_name}; path = {name}; sourceTree = \"<group>\"; }};")
    pbx = insert_before(pbx, "\t\t\t\t504EC3131FED79650016851F /* Info.plist */,", f"\t\t\t\t{ref} /* {name} */,")
    pbx = insert_before(pbx, "\t\t\t\t50379B232058CBB4000EE86E /* capacitor.config.json in Resources */,", f"\t\t\t\t{build} /* {name} in Resources */,")
if is_configured:
    raw = base64.b64decode(plist_encoded, validate=True)
    firebase_config = plistlib.loads(raw)
    android_config = json.loads((root / "google-services.json").read_text())
    expected_project = android_config["project_info"]["project_id"]
    if firebase_config.get("BUNDLE_ID") != bundle or firebase_config.get("PROJECT_ID") != expected_project:
        raise SystemExit("The Firebase iOS configuration must match the existing ZuguRide project and bundle ID.")
    for key in ("GOOGLE_APP_ID", "API_KEY", "CLIENT_ID", "REVERSED_CLIENT_ID"):
        if not firebase_config.get(key):
            raise SystemExit("Firebase iOS plist is missing " + key)
    (app / "GoogleService-Info.plist").write_bytes(raw)
    add_resource("GoogleService-Info.plist", "text.plist.xml", "BA6200000000000000000001", "BA6200000000000000000002")
    urls = info.setdefault("CFBundleURLTypes", [])
    scheme = firebase_config["REVERSED_CLIENT_ID"]
    if not any(scheme in row.get("CFBundleURLSchemes", []) for row in urls):
        urls.append({"CFBundleTypeRole": "Editor", "CFBundleURLSchemes": [scheme]})
    entitlement = {"com.apple.developer.applesignin": ["Default"]}
    (app / "App.entitlements").write_bytes(plistlib.dumps(entitlement))
    if "CODE_SIGN_ENTITLEMENTS = App/App.entitlements;" not in pbx:
        pbx = pbx.replace("CURRENT_PROJECT_VERSION =", "CODE_SIGN_ENTITLEMENTS = App/App.entitlements;\n\t\t\t\tCURRENT_PROJECT_VERSION =")
else:
    # FirebaseAuthentication 7.1.0 otherwise calls FirebaseApp.configure() at registration
    # and crashes without an actual GoogleService-Info.plist.
    cap["packageClassList"] = [p for p in cap["packageClassList"] if p != "FirebaseAuthenticationPlugin"]
    print("No Firebase iOS configuration: simulator build uses email/web Firebase only.")
info_path.write_bytes(plistlib.dumps(info, sort_keys=False))
config_path.write_text(json.dumps(cap, indent=2) + "\n")
(app / "public/ios-build-config.js").write_text("window.ZR_IOS_BUILD = " + json.dumps({"nativeAuthReady": is_configured, "appStoreId":store_id}) + ";\n")
pbx = re.sub(r"MARKETING_VERSION = [^;]+;", f"MARKETING_VERSION = {package['version']};", pbx)
build_no = os.environ.get("GITHUB_RUN_NUMBER", "1")
if not build_no.isdigit(): raise SystemExit("Invalid build number")
pbx = re.sub(r"CURRENT_PROJECT_VERSION = [^;]+;", f"CURRENT_PROJECT_VERSION = {build_no};", pbx)
pbx = pbx.replace('TARGETED_DEVICE_FAMILY = "1,2";', 'TARGETED_DEVICE_FAMILY = 1;')
project.write_text(pbx)
# Include Google's native auth implementation; the default plugin pod is Lite.
podtext = podfile.read_text()
old = "pod 'CapacitorFirebaseAuthentication',"
new = "pod 'CapacitorFirebaseAuthentication/Google',"
if old in podtext: podfile.write_text(podtext.replace(old, new))
elif new not in podtext: raise SystemExit("Firebase Authentication pod not found")
# Handle Google OAuth callbacks and obscure the app when going to the app switcher.
swift = delegate.read_text()
if "import GoogleSignIn" not in swift:
    swift = swift.replace("import Capacitor", "import Capacitor\nimport GoogleSignIn")
    swift = swift.replace("var window: UIWindow?", "var window: UIWindow?\n    private var privacyCover: UIView?")
    swift = swift.replace("func applicationWillResignActive(_ application: UIApplication) {",
                          """func applicationWillResignActive(_ application: UIApplication) {
        if let window = window, privacyCover == nil {
            let cover = UIView(frame: window.bounds)
            cover.backgroundColor = UIColor.black
            cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            window.addSubview(cover)
            privacyCover = cover
        }""")
    swift = swift.replace("func applicationDidBecomeActive(_ application: UIApplication) {",
                          """func applicationDidBecomeActive(_ application: UIApplication) {
        privacyCover?.removeFromSuperview()
        privacyCover = nil""")
    swift = swift.replace("return ApplicationDelegateProxy.shared.application(app, open: url, options: options)",
                          "if GIDSignIn.sharedInstance.handle(url) { return true }\n        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)")
    delegate.write_text(swift)
if "--skip-art" not in sys.argv:
    # Reuse the existing ZuguRide icon, not a generic Capacitor logo.
    from PIL import Image
    icon = Image.open(root / "icon.png").convert("RGBA")
    scale = min(1024/icon.width, 1024/icon.height)
    icon = icon.resize((round(icon.width*scale),round(icon.height*scale)),Image.Resampling.LANCZOS)
    background = Image.new("RGBA", (1024, 1024), "#050e08")
    background.alpha_composite(icon, ((1024-icon.width)//2,(1024-icon.height)//2))
    background.convert("RGB").save(app / "Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png")
    # The existing in-app launch page supplies the full branded artwork.
    splash = Image.new("RGB",(2732,2732),"#050e08")
    logo = background.convert("RGB").resize((600,600), Image.Resampling.LANCZOS)
    splash.paste(logo,((2732-600)//2,(2732-600)//2))
    for path in (app / "Assets.xcassets/Splash.imageset").glob("*.png"):
        splash.save(path)
# Optional client-side restricted Maps key. The app still uses its existing maps and fare logic.
maps_key = os.environ.get("ZR_IOS_MAPS_KEY", "").strip()
if maps_key:
    build_config = app / "public/ios-build-config.js"
    with build_config.open("a") as f:
        f.write("if(window.ZR_CONFIG) window.ZR_CONFIG.googleMapsApiKey = " + json.dumps(maps_key) + ";\n")
print("ZuguRide iOS native configuration prepared.")
