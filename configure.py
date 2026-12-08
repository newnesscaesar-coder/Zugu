from pathlib import Path
from PIL import Image
import xml.etree.ElementTree as ET
import os,re
root=Path('android/app/src/main'); manifest=root/'AndroidManifest.xml'; ns='http://schemas.android.com/apk/res/android'; ET.register_namespace('android',ns); tree=ET.parse(manifest); r=tree.getroot()
for perm in ['ACCESS_COARSE_LOCATION','ACCESS_FINE_LOCATION']:
 if not any(x.get('{'+ns+'}name')=='android.permission.'+perm for x in r.findall('uses-permission')): ET.SubElement(r,'uses-permission',{'{'+ns+'}name':'android.permission.'+perm})
tree.write(manifest,encoding='utf-8',xml_declaration=True)
variables=Path('android/variables.gradle'); text=variables.read_text()
if not re.search(r'\\brgcfaIncludeGoogle\\s*=',text):
 text=re.sub(r'ext\\s*\\{',"ext {\\n    rgcfaIncludeGoogle = true\\n    androidxCredentialsVersion = '1.3.0'",text,count=1)
 variables.write_text(text)
im=Image.open('scripts/icon.png'); res=root/'res'
for density,size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
 d=res/('mipmap-'+density); d.mkdir(exist_ok=True)
 for name in ['ic_launcher','ic_launcher_round']: im.resize((size,size),Image.Resampling.LANCZOS).save(d/(name+'.png'))
for f in res.glob('mipmap-anydpi-v26/ic_launcher*.xml'): f.unlink()
for f in res.glob('drawable*/splash.png'):
 old=Image.open(f); canvas=Image.new('RGB',old.size); logo=im.copy(); logo.thumbnail((int(min(old.size)*.55),)*2); canvas.paste(logo,((old.width-logo.width)//2,(old.height-logo.height)//2)); canvas.save(f)
f=Path('android/app/build.gradle'); s=f.read_text(); s=re.sub(r'versionCode\\s+\\d+', 'versionCode '+str(30000+int(os.environ.get('GITHUB_RUN_NUMBER','1'))),s); s=re.sub(r'versionName\\s+"[^"]+"','versionName "3.0.0"',s); f.write_text(s)
