from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
root=Path(r'C:/Users/31936/.t3/projects/project/tidefall')
out=root/'promo-ready'
font_path=r'C:/Windows/Fonts/Noto Sans SC Bold (TrueType).otf'
font_reg=r'C:/Windows/Fonts/Noto Sans SC (TrueType).otf'
def font(size,bold=True): return ImageFont.truetype(font_path if bold else font_reg,size)
def text(draw,xy,s,f,fill,stroke=0,sf='#07131D'): draw.text(xy,s,font=f,fill=fill,stroke_width=stroke,stroke_fill=sf)
src=Image.open(root/'src/final-review-route/zone-5.png').convert('RGB')
cover=Image.new('RGB',(1200,900),'#06131d')
frame=src.resize((1200,675),Image.Resampling.LANCZOS)
cover.paste(frame,(0,60))
d=ImageDraw.Draw(cover)
d.rectangle((0,0,1200,60),fill='#06131d')
d.rectangle((0,735,1200,900),fill='#06131d')
d.rectangle((72,746,265,757),fill='#F49A32')
text(d,(72,772),'沉潮',font(76),'#F7FBFF',2)
text(d,(78,848),'TIDEFALL',font(36),'#6FE7F2',1)
text(d,(290,851),'六章 PVE 闯关 FPS  ·  深海平台战役',font(25,False),'#D9F6FA',1)
text(d,(1007,20),'06 / 06',font(24),'#F4A23A',1)
cover.save(out/'tidefall-bilibili-cover.jpg',quality=94,subsampling=0)
print('cover updated',cover.size)
