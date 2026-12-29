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
s=re.sub(r'versionName "[^"]+"','versionName "0.4.0"',s)
p.write_text(s)
p=Path('android/app/src/main/AndroidManifest.xml')
s=p.read_text()
for name in ['ACCESS_COARSE_LOCATION','ACCESS_FINE_LOCATION']:
    value='android.permission.'+name
    if value not in s:
        s=s.replace('</manifest>', '    <uses-permission android:name="'+value+'" />\n</manifest>')
p.write_text(s)
PYXML
