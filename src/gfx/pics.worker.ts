/** The second thread of `pics.ts`. Whatever goes wrong here is answered with nothing, and the game then does it by itself. */
type Ask = { id: number; url: string; half: number; flip: boolean; square: number };
const reply = (id: number, out?: ImageBitmap | ArrayBuffer) => (postMessage as (m: unknown, l: Transferable[]) => void)({ id, out }, out ? [out] : []);
self.onmessage = async ({ data: { id, url, half, flip, square } }: MessageEvent<Ask>) => {
  try {
    const b = await (await fetch(url)).blob(), as: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: flip ? 'flipY' : 'from-image' };
    if (square) { const i = await createImageBitmap(b), g = new OffscreenCanvas(square, square).getContext('2d', { willReadFrequently: true })!; g.translate(0, square); g.scale(1, -1); g.drawImage(i, 0, 0, square, square); i.close(); reply(id, g.getImageData(0, 0, square, square).data.buffer as ArrayBuffer); return; }
    const i = await createImageBitmap(b, as); if (!half || Math.min(i.width, i.height) < half) { reply(id, i); return; }
    const h = await createImageBitmap(i, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: i.width >> 1, resizeHeight: i.height >> 1, resizeQuality: 'medium' }); i.close(); reply(id, h);
  } catch { reply(id); }
};
