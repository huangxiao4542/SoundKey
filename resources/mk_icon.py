from PIL import Image, ImageDraw
import numpy as np

def make_mic(size):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    s = size
    cx = s // 2
    mic_w = round(s * 0.36)
    mic_h = round(s * 0.44)
    mic_x = cx - mic_w // 2
    mic_y = round(s * 0.06)
    draw.rounded_rectangle([mic_x, mic_y, mic_x + mic_w, mic_y + mic_h],
                            radius=mic_w // 2, fill=(0, 0, 0, 255))
    arc_r = round(s * 0.28)
    arc_cy = mic_y + mic_h - round(s * 0.04)
    lw = max(1, round(s * 0.1))
    draw.arc([cx - arc_r, arc_cy - arc_r, cx + arc_r, arc_cy + arc_r],
             start=180, end=0, fill=(0, 0, 0, 255), width=lw)
    stem_w = max(1, round(s * 0.1))
    stem_top = arc_cy
    stem_bot = round(s * 0.88)
    draw.rectangle([cx - stem_w//2, stem_top, cx + stem_w//2, stem_bot], fill=(0, 0, 0, 255))
    bar_w = round(s * 0.44)
    bar_h = max(1, round(s * 0.1))
    draw.rectangle([cx - bar_w//2, stem_bot - bar_h//2, cx + bar_w//2, stem_bot + bar_h//2],
                   fill=(0, 0, 0, 255))
    return img

base = '/Users/huangxiao/code/SoundKey/soundkey-app/resources/'
make_mic(16).save(base + 'iconTemplate.png')
make_mic(32).save(base + 'iconTemplate@2x.png')

for name in ['iconTemplate.png', 'iconTemplate@2x.png']:
    img = Image.open(base + name)
    d = np.array(img)
    print(f'{name}: size={img.size} nonzero_px={int(np.sum(d[:,:,3]>0))}')
