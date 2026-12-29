#!/usr/bin/env python3
"""Raised ground. Writes the height patches ("relief") into public/data/city.json.  python3 tools/relief.py [preview.png]

Oxygen Park: the earth dug out for its lake was heaped up into low hills, so the lawns get mounds wherever there is room. Everything that needs
flat ground (the wall, the lake and its running track, bridges, gates, the sights) keeps a clear zone; a few sights stand on a levelled hilltop.
Heights are in units of 2 cm on a square grid; [n, v] stands for n times the value v.
"""
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
F = 'public/data/city.json'; d = json.load(open(F)); T = d['tile']; UNIT = 0.02

def pack(h):
    out = []; v = np.rint(h / UNIT).astype(int).ravel().tolist(); i = 0
    while i < len(v):
        j = i
        while j < len(v) and v[j] == v[i]: j += 1
        out += [[j - i, v[i]]] if j - i > 3 else v[i:j]; i = j
    return out

def park():
    X0, Z0, X1, Z1, S = -192, -768, 384, -48, 2; W, H = X1 - X0, Z1 - Z0; K = 2  # pixels a metre
    def layer(k):
        im = Image.new('L', (W * K, H * K)); dr = ImageDraw.Draw(im)
        for key, l in d['ground'].items():
            a, b = map(int, key.split(','))
            if (a + 1) * T < X0 or a * T > X1 or (b + 1) * T < Z0 or b * T > Z1 or k >= len(l): continue
            for poly in l[k] or []:
                for i, r in enumerate(poly): dr.polygon([((r[q] / 10 - X0) * K, (r[q + 1] / 10 - Z0) * K) for q in range(0, len(r), 2)], fill=0 if i else 255)
        return np.asarray(im) > 0
    # the ground inside the wall
    im = Image.new('L', (W * K, H * K)); wall = [(-93, -55), (-50, -59), (314, -93), (286, -352), (377, -363), (318, -690), (268, -720), (202, -714), (192, -713), (78, -702), (-52, -697), (-95, -701), (-114, -670), (-141, -626), (-155, -603), (-128, -460)]
    ImageDraw.Draw(im).polygon([((x - X0) * K, (z - Z0) * K) for x, z in wall], fill=255); inside = np.asarray(im) > 0
    zz, xx = np.mgrid[0:H * K, 0:W * K]; xx = xx / K + X0; zz = zz / K + Z0; free = inside.copy(); free &= nd.distance_transform_edt(inside) > 5 * K
    water = layer(3); free &= nd.distance_transform_edt(~water) > 10 * K
    P = d['park']; tops = {'windmill': 3.4, 'freedom': 2.2, 'kinetic': 1.8, 'treeman': 1.6, 'horses': 1.4}
    for n, x, z, r, a in P['sights']:
        if n not in tops: free &= np.hypot(xx - x, zz - z) > r + 3.5
    for n, x, z, ux, uz in P['bridges']: free &= np.hypot(xx - x, zz - z) > 14
    for x, z, *_ in d['gates']: free &= np.hypot(xx - x, zz - z) > 16
    for b in d['buildings']:
        q = b[4]; cx, cz = sum(q[::2]) / len(q) * 0.2, sum(q[1::2]) / len(q) * 0.2
        if X0 < cx < X1 and Z0 < cz < Z1: free &= np.hypot(xx - cx, zz - cz) > max(math.hypot(q[i] / 10 - cx, q[i + 1] / 10 - cz) for i in range(0, len(q), 2)) + 4
    rnd = np.random.default_rng(12); h = np.zeros_like(xx); room = nd.distance_transform_edt(free) / K
    # levelled hilltops for some sights
    for n, x, z, r, a in P['sights']:
        if n in tops:
            R = min(room[int((z - Z0) * K), int((x - X0) * K)], 34); fl = r + 2.2; H0 = min(tops[n], (R - fl) * 0.21); t = np.clip((np.hypot(xx - x, zz - z) - fl) / (R - fl), 0, 1); h = np.maximum(h, H0 * (1 - t * t * (3 - 2 * t))); free &= np.hypot(xx - x, zz - z) > R * 0.92
    # ridges where there is room, cut into hills and saddles by two layers of slow noise
    room = nd.distance_transform_edt(free) / K
    def noise(size): q = nd.gaussian_filter(rnd.standard_normal((h.shape[0] // 8, h.shape[1] // 8)), size * K / 8, mode='wrap'); q = nd.zoom(q, 8, order=1); q = np.pad(q, ((0, max(0, h.shape[0] - q.shape[0])), (0, max(0, h.shape[1] - q.shape[1]))), mode='edge')[:h.shape[0], :h.shape[1]]; r = q.argsort(axis=None).argsort().reshape(q.shape) / q.size; return r
    up = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); a, b = noise(19), noise(33); hill = 5.6 * (1 - np.exp(-(room / 19.0) ** 1.6)) * up(0.36, 0.80, a) * (0.5 + 0.5 * up(0.2, 0.8, b)); h = np.maximum(h, nd.gaussian_filter(hill, 2.4 * K)); k = nd.label(h > 1)[1]
    # the lawns between them roll a little
    n = nd.gaussian_filter(rnd.standard_normal(h.shape), 9 * K); n = (n - n.min()) / (n.max() - n.min()); clear = nd.distance_transform_edt(inside & (nd.distance_transform_edt(~water) > 9 * K)) / K; m = np.clip(clear / 14, 0, 1)
    for q, x, z, r, a in P['sights']: m *= np.clip((np.hypot(xx - x, zz - z) - r - 2) / 9, 0, 1)
    for q, x, z, *_ in P['bridges']: m *= np.clip((np.hypot(xx - x, zz - z) - 12) / 9, 0, 1)
    h += 0.55 * n * m * m; g = nd.gaussian_filter(h, 1.2 * K)[::S * K, ::S * K]; c = np.hypot(*np.mgrid[-11:12, -11:12]) * S; g = nd.gaussian_filter(nd.grey_erosion(g, structure=-0.27 * c, mode='nearest'), 1.1); gz, gx = np.mgrid[0:g.shape[0], 0:g.shape[1]] * S
    for n, x, z, r, a in P['sights']: # Art Hill with the glass restaurant on top is steeper than the rest
        if n == 'hill': t = np.clip((np.hypot(gx + X0 - x, gz + Z0 - z) - 6.4) / (r + 0.5 - 6.4), 0, 1); g = np.maximum(g, 4.2 * (1 - t * t * (3 - 2 * t)))
    g = np.pad(g, ((0, 1), (0, 1))); g[g < 0.02] = 0; print('park: hills', k, 'highest %.1f m' % g.max(), 'raised %.1f ha' % ((g > 0.3).sum() * S * S / 1e4), 'steepest %.0f%%' % (100 * np.hypot(*np.gradient(g, S)).max()))
    return {'x': X0, 'z': Z0, 's': S, 'nx': g.shape[1], 'nz': g.shape[0], 'h': pack(g)}, g

p, g = park(); d['relief'] = [p] + [q for q in d.get('relief', []) if q.get('name')]
json.dump(d, open(F, 'w'), separators=(',', ':'), ensure_ascii=False); print('relief', len(json.dumps(p['h'], separators=(',', ':'))) // 1024, 'KB')
if len(sys.argv) > 1: Image.fromarray((np.clip(g / 5, 0, 1) * 255).astype('uint8')).resize((g.shape[1] * 3, g.shape[0] * 3)).save(sys.argv[1])
