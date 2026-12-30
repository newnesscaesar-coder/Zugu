#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
res=android/app/src/main/res
# Preserve the exact supplied ZR icon, fitting Android density-specific launcher assets.
rm -rf "$res/mipmap-anydpi-v26"
for spec in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  density=${spec%:*}; size=${spec#*:}
  dir="$res/mipmap-$density"
  mkdir -p "$dir"
  rm -f "$dir/ic_launcher.webp" "$dir/ic_launcher_round.webp"
  cp "branding/ic_launcher-$density.png" "$dir/ic_launcher.png"
  cp "$dir/ic_launcher.png" "$dir/ic_launcher_round.png"
done
# The registered Android package and project OAuth client must be included before sync.
cp google-services.json android/app/google-services.json
# Independent, monotonically increasing Rider build number.
python3 - <<'PYXML'
from pathlib import Path
import os,re
p=Path('android/app/build.gradle')
s=p.read_text()
version=10000+int(os.environ.get('GITHUB_RUN_NUMBER','2'))
s=re.sub(r'versionCode [0-9]+',f'versionCode {version}',s)
s=re.sub(r'versionName "[^"]+"','versionName "0.6.0"',s)
p.write_text(s)
p=Path('android/app/src/main/AndroidManifest.xml')
s=p.read_text()
for name in ['ACCESS_COARSE_LOCATION','ACCESS_FINE_LOCATION','POST_NOTIFICATIONS']:
    value='android.permission.'+name
    if value not in s:
        s=s.replace('</manifest>', '    <uses-permission android:name="'+value+'" />\n</manifest>')
if 'com.google.firebase.messaging.default_notification_channel_id' not in s:
    s=s.replace('</application>', '    <meta-data android:name="com.google.firebase.messaging.default_notification_channel_id" android:value="zugu-bookings" />\n    <meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_booking_notification" />\n    </application>')
p.write_text(s)
icon=Path('android/app/src/main/res/drawable/ic_booking_notification.xml')
icon.parent.mkdir(parents=True,exist_ok=True)
icon.write_text('<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24"><path android:fillColor="#FFFFFFFF" android:pathData="M12,2C9,2 7,4 7,7v4c0,2 -1,4 -3,6v1h16v-1c-2,-2 -3,-4 -3,-6V7c0,-3 -2,-5 -5,-5zM10,20h4c0,1 -1,2 -2,2s-2,-1 -2,-2z" /></vector>')
PYXML
