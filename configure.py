from pathlib import Path
from PIL import Image,ImageDraw
import xml.etree.ElementTree as ET
import os,re,shutil,json
root=Path('android/app/src/main'); manifest=root/'AndroidManifest.xml'; ns='http://schemas.android.com/apk/res/android'; ET.register_namespace('android',ns); tree=ET.parse(manifest); r=tree.getroot()
for perm in ['ACCESS_COARSE_LOCATION','ACCESS_FINE_LOCATION']:
 if not any(x.get('{'+ns+'}name')=='android.permission.'+perm for x in r.findall('uses-permission')): ET.SubElement(r,'uses-permission',{'{'+ns+'}name':'android.permission.'+perm})
tree.write(manifest,encoding='utf-8',xml_declaration=True)
im=Image.open('scripts/icon.png'); res=root/'res'
drawable=res/'drawable'; drawable.mkdir(exist_ok=True)
notification_icon=Image.new('RGBA',(96,96),(0,0,0,0)); notification_draw=ImageDraw.Draw(notification_icon)
notification_draw.line([(18,23),(77,23),(25,72),(79,72)],fill=(255,255,255,255),width=11,joint='curve')
notification_icon.save(drawable/'ic_stat_zugu.png')
for density,size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
 d=res/('mipmap-'+density); d.mkdir(exist_ok=True)
 for name in ['ic_launcher','ic_launcher_round']: im.resize((size,size),Image.Resampling.LANCZOS).save(d/(name+'.png'))
for f in res.glob('mipmap-anydpi-v26/ic_launcher*.xml'): f.unlink()
for f in res.glob('drawable*/splash.png'):
 old=Image.open(f); canvas=Image.new('RGB',old.size); logo=im.copy(); logo.thumbnail((int(min(old.size)*.55),)*2); canvas.paste(logo,((old.width-logo.width)//2,(old.height-logo.height)//2)); canvas.save(f)
f=Path('android/app/build.gradle'); s=f.read_text(); s=re.sub(r'versionCode\s+\d+', 'versionCode '+str(30000+int(os.environ.get('GITHUB_RUN_NUMBER','1'))),s); s=re.sub(r'versionName\s+"[^"]+"','versionName "3.3.0"',s); f.write_text(s)

# Add Firebase's Android configuration to the generated Capacitor project.
firebase_config=Path('google-services.json')
if not firebase_config.is_file(): raise SystemExit('Missing google-services.json at the project root.')
firebase_data=json.loads(firebase_config.read_text())
packages={c.get('client_info',{}).get('android_client_info',{}).get('package_name') for c in firebase_data.get('client',[])}
if 'com.zuguride.app' not in packages: raise SystemExit('google-services.json does not match ZuguRide package com.zuguride.app.')
shutil.copyfile(firebase_config,Path('android/app/google-services.json'))

variables=Path('android/variables.gradle'); s=variables.read_text()
if 'rgcfaIncludeGoogle' not in s:
 s,n=re.subn(r'ext\s*\{',"ext {\n    rgcfaIncludeGoogle = true\n    androidxCredentialsVersion = '1.3.0'",s,count=1)
 if n!=1: raise SystemExit('Could not enable the Google sign-in dependency in variables.gradle.')
 variables.write_text(s)
