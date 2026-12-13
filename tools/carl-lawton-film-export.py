"""Exports the film as stills + a timeline for the HTML player (films/carl-lawton in the data store)."""
import os, json, sys
sys.argv = ['build.py', 'stills']
import build
from PIL import Image
D = '/home/claude/bhd/films/carl-lawton/'; os.makedirs(D, exist_ok=True)
W, H, FPS, CY = build.W, build.H, build.FPS, build.CY
sc = build.scenes()
hexc = lambda p: '#%02x%02x%02x' % tuple(p[:3])
imgs = []; scenes = []; entries = []; t = 0.0; cache = {}
def save(im, b0, b1):
    key = (id(im), b0, b1)
    if key in cache: return cache[key]
    f = f'{len(imgs):03d}.webp'; im.crop((0, b0, W, b1)).save(D + f, 'WEBP', quality=84, method=6)
    imgs.append(f); cache[key] = len(imgs) - 1; return cache[key]
for name, im, dur in sc:
    stages = im.info.get('stages') or [im]
    durs = dur if isinstance(dur, list) else [dur]; total = sum(durs)
    zoom = 0.0 if name in ('end', 'flick') else 0.035
    if name == 'end': b0, b1 = 420, 1500
    else: b0, b1 = build.band(name, stages, zoom)
    xf = im.info.get('xf', 0.5)
    scenes.append(dict(name=name, t0=t, t1=t + total, zoom=zoom, fadeIn=(0 if name == 'end' else 0.2 if name == 'flick' else 0.35),
                       fadeOut=(0 if name in ('flick', 'end') else 0.35), h=b1 - b0, cy=(CY - b0) / (b1 - b0)))
    if name == 'flick':
        fr = build.FRAMES['flick']; prev = None; blank_at = None
        for i, f in enumerate(fr):
            if f is prev: continue
            a = f.getpixel((W // 2, 700))  # blended fade frames start once the year fades: detect by comparing with previous distinct card
            prev_card = prev; prev = f
            if blank_at is None and prev_card is not None and i > len(fr) - 61:
                blank_at = i; entries.append(dict(t=t + i / FPS, i=-1, xf=1.8, bg=hexc(build.BG))); break
            entries.append(dict(t=t + i / FPS, i=save(f, b0, b1), xf=0, bg=hexc(build.BG)))
    else:
        st = 0.0
        for k, d in enumerate(durs):
            s = stages[min(k, len(stages) - 1)]
            entries.append(dict(t=t + st, i=save(s, b0, b1), xf=(xf if k else 0), bg=hexc(s.getpixel((2, 2)))))
            st += d
    t += total
json.dump(dict(total=t, w=W, paper=hexc(build.BG), imgs=imgs, scenes=scenes, entries=entries), open(D + 'film.json', 'w'), separators=(',', ':'))
print(len(imgs), 'images', len(entries), 'entries', t, 'seconds')
