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
  convert www/assets/icon.png -resize "${size}x${size}" "$dir/ic_launcher.png"
  cp "$dir/ic_launcher.png" "$dir/ic_launcher_round.png"
done
# Capacitor's template version is independent of the existing customer app.
sed -i 's/versionName "1.0"/versionName "0.1.0"/' android/app/build.gradle
