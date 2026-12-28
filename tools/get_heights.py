"""Cut the part of Google's Open Buildings 2.5D data (2023) that covers the game map and save it on the game's own grid.
Writes SRC/heights.npz: H = building height in metres, P = how sure the data is that a building stands there, one value per half metre.
Data: Open Buildings 2.5D Temporal, Google Research (CC BY 4.0)."""
import sys, json, math, urllib.request, numpy as np, rasterio
from rasterio.warp import transform
from rasterio.windows import from_bounds
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/k'; ROOT = 'https://storage.googleapis.com/open-buildings-temporal-data/v1/'; ORG = (75.8497, 25.1362)
W, S, E, N = 75.836, 25.1265, 75.8645, 25.1525; xs, ys = transform('EPSG:4326', 'EPSG:32643', [W, E, W, E], [S, S, N, N]); b = (min(xs), min(ys), max(xs), max(ys))
m = json.load(urllib.request.urlopen(ROOT + 'manifests/39_EPSG_32643_2023_06_30.json')); out = None
for t in m['tilesets']:
    for s in t['sources']:
        a, d = s['affineTransform'], s['dimensions']; x0, y1 = a['translateX'], a['translateY']; x1, y0 = x0 + d['width'] * a['scaleX'], y1 + d['height'] * a['scaleY']
        if x0 < b[2] and x1 > b[0] and y0 < b[3] and y1 > b[1]:
            with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open('/vsicurl/' + ROOT + 'geotiffs/3' + s['uris'][0]) as f: A = f.read([2, 3], window=from_bounds(*b, transform=f.transform), boundless=True, fill_value=-99)
            out = A if out is None else np.where(out <= -98, A, out)
X, Z = np.meshgrid(np.arange(-1140, 1250, .5), np.arange(-1540, 810, .5)); ux, uy = transform('EPSG:4326', 'EPSG:32643', (ORG[0] + X / (111320 * math.cos(math.radians(ORG[1])))).ravel(), (ORG[1] - Z / 110574).ravel())
j, i = ((np.array(ux) - b[0]) / .5).astype(int), ((b[3] - np.array(uy)) / .5).astype(int); np.savez_compressed(f'{SRC}/heights.npz', H=out[0][i, j].reshape(X.shape), P=out[1][i, j].reshape(X.shape))
