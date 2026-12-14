from PIL import Image
import os, shutil
root=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
frames=os.path.join(root,'assets','boda-frames')
for name in ('standard','electric'):
    sheet=Image.new('RGBA',(1080,1080),(255,255,255,0))
    for i in range(36):
        frame=Image.open(os.path.join(frames,f'{name}-{i:02d}.png')).convert('RGBA').resize((180,180),Image.Resampling.LANCZOS)
        sheet.paste(frame,((i%6)*180,(i//6)*180),frame)
    out=os.path.join(root,'assets',f'boda-{name}-turntable.webp')
    sheet.save(out,'WEBP',quality=82,method=6)
    shutil.copy2(out,os.path.join(root,'www','assets',os.path.basename(out)))
    shutil.copy2(os.path.join(root,'assets',f'boda-{name}.glb'),os.path.join(root,'www','assets',f'boda-{name}.glb'))
    print(out,os.path.getsize(out))
