from PIL import Image, ImageDraw, ImageFont, ImageFilter
from pathlib import Path
import math
root=Path(r'C:/Users/31936/.t3/projects/project/tidefall')
out=root/'promo-ready'
out.mkdir(exist_ok=True)
font_path=r'C:/Windows/Fonts/Noto Sans SC Bold (TrueType).otf'
font_reg=r'C:/Windows/Fonts/Noto Sans SC (TrueType).otf'

def font(size,bold=True):
    return ImageFont.truetype(font_path if bold else font_reg,size)

def fit_crop(img, size, focus=(0.5,0.5)):
    tw,th=size
    scale=max(tw/img.width, th/img.height)
    im=img.resize((round(img.width*scale),round(img.height*scale)),Image.Resampling.LANCZOS)
    maxx,maxy=im.width-tw,im.height-th
    x=round(maxx*focus[0]); y=round(maxy*focus[1])
    return im.crop((x,y,x+tw,y+th))

def overlay_gradient(im, box, alpha=185):
    layer=Image.new('RGBA', im.size,(0,0,0,0)); d=ImageDraw.Draw(layer)
    x0,y0,x1,y1=box
    for y in range(y0,y1):
        t=(y-y0)/max(1,y1-y0-1)
        a=int(alpha*(1-t))
        d.line((x0,y,x1,y),fill=(2,12,20,a))
    im.alpha_composite(layer)

def text(draw, xy, s, f, fill, stroke=0, sf=(0,0,0)):
    draw.text(xy,s,font=f,fill=fill,stroke_width=stroke,stroke_fill=sf)

# Cover from real-time terminal rendering, 4:3 exact
src=Image.open(root/'src/final-review-route/zone-5.png').convert('RGB')
cover=fit_crop(src,(1200,900),focus=(0.5,0.52)).convert('RGBA')
overlay_gradient(cover,(0,540,1200,900),220)
overlay_gradient(cover,(0,0,560,900),80)
d=ImageDraw.Draw(cover)
# restrained platform label and title, all rendered with local fonts
text(d,(70,620),'沉潮',font(92), '#F7FBFF',2,'#07131D')
text(d,(76,730),'TIDEFALL',font(42), '#6FE7F2',1,'#07131D')
text(d,(78,790),'六章 PVE 闯关 FPS  ·  深海平台战役',font(26,False), '#D9F6FA',1,'#07131D')
# orange rule and small chapter mark
d.rounded_rectangle((72,584,245,596),radius=5,fill='#F49A32')
text(d,(1005,54),'06 / 06',font(24), '#F4A23A',1,'#08131C')
cover.convert('RGB').save(out/'tidefall-bilibili-cover.jpg',quality=94,subsampling=0)

# Icon from real-time rendering, square crop around reactor and final titan
icon=fit_crop(src,(500,500),focus=(0.51,0.53)).convert('RGBA')
# dark teal border and corner treatment
border=Image.new('RGBA',(500,500),(0,0,0,0)); bd=ImageDraw.Draw(border)
bd.rounded_rectangle((3,3,497,497),radius=28,outline='#68E5EF',width=5)
bd.rounded_rectangle((14,14,486,486),radius=20,outline='#F49A32',width=2)
icon.alpha_composite(border)
icon.convert('RGB').save(out/'tidefall-game-icon.png',quality=95)

# Video frame cards from the six real-time screenshots
labels=[('01 / 06','海上登陆区','清除先遣机群'),('02 / 06','潮汐泵站','夺回控制节点'),('03 / 06','风暴甲板','穿越雷暴火线'),('04 / 06','雷达阵列','校准南侧天线'),('05 / 06','深渊回廊','突破反应堆外环'),('06 / 06','主反应堆','解除泰坦外盾')]
for i,(mark,chapter,mission) in enumerate(labels):
    im=Image.open(root/'src/final-review-route'/f'zone-{i}.png').convert('RGBA')
    # 16:9 target with slight cinematic crop preserving all HUD
    im=fit_crop(im,(1920,1080),focus=(0.5,0.5)).convert('RGBA')
    # vignette + top and bottom translucent bars
    layer=Image.new('RGBA',im.size,(0,0,0,0)); ld=ImageDraw.Draw(layer)
    ld.rectangle((0,0,1920,120),fill=(3,12,20,165)); ld.rectangle((0,900,1920,1080),fill=(3,12,20,185))
    im.alpha_composite(layer)
    dr=ImageDraw.Draw(im)
    text(dr,(70,34),mark,font(34),'#F4A23A',1,'#06121B')
    text(dr,(245,34),chapter,font(34),'#EAFBFD',1,'#06121B')
    text(dr,(70,946),mission,font(52),'#FFFFFF',1,'#06121B')
    text(dr,(72,1008),'TIDEFALL  ·  沉潮',font(24,False),'#6FE7F2',1,'#06121B')
    im.convert('RGB').save(out/f'promo-{i:02d}.png')
print('created', sorted(p.name for p in out.iterdir()))
