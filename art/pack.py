"""Grades the renders and writes the files the site serves. Usage: pack.py <render dir> <out dir>"""
import sys, os, numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image
src, out = sys.argv[1:3]
def save(im, name, q): im.save(f'{out}/{name}', quality=q, method=6); print(name, im.size, os.path.getsize(f'{out}/{name}')//1024, 'KB')
def grade(im, lo, gamma, sat):
    a = np.asarray(im.convert('RGB')).astype(float)/255; a = np.clip((a-lo)/(1-lo), 0, 1)**gamma
    g = a.mean(-1, keepdims=True); return Image.fromarray((np.clip(g+(a-g)*sat, 0, 1)*255).astype('uint8'))
save(grade(Image.open(f'{src}/court.png'), .035, 1.28, 1.08), 'court.webp', 88)
save(grade(Image.open(f'{src}/gate.png'), 0, .92, .86), 'gate.webp', 86)
for m in 'abc': save(grade(Image.open(f'{src}/hall-{m}.png'), 0, 1.0, .92), f'wall-{m}.webp', 86)
# three fires in one file: 48 frames in a row
save(Image.open(f'{src}/flame.png'), 'flame.webp', 72)
# the hammer: 20 frames in a row; the soft shadow fades before the edge of its frame
W, H, N = 400, 300, 20; x, y = np.meshgrid(np.arange(W), np.arange(H))
edge = np.clip(np.minimum(np.minimum(x, W-1-x), H-1-y)/45, 0, 1); strip = Image.new('RGBA', (W*N, H))
for i in range(N):
    a = np.asarray(Image.open(f'{src}/ham/{i+1:02d}.png')).astype(float); shadow = a[..., :3].max(-1) < 6
    a[..., 3] *= np.where(shadow, edge, 1); strip.paste(Image.fromarray(a.astype('uint8'), 'RGBA'), (i*W, 0))
save(strip, 'hammer.webp', 80)
# vellum: a tile that repeats without a seam
r = np.random.default_rng(4); S = 640; v = np.zeros((S, S))
for s, w in ((70, 1.0), (24, .55), (7, .3), (1.2, .28)):
    n = gaussian_filter(r.normal(size=(S, S)), s, mode='wrap'); v += w*n/n.std()
f = gaussian_filter(r.normal(size=(S, S)), (.6, 9), mode='wrap'); v += .3*f/f.std(); v = np.clip(v/v.std(), -2.6, 2.6)
save(Image.fromarray((np.array([224, 212, 188])+v[..., None]*np.array([3.0, 3.4, 4.2])).clip(0, 255).astype('uint8')), 'vellum.webp', 93)
