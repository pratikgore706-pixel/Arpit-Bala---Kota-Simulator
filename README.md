# Syllabus Baaki Hai

A free, fan-made 18+ parody game about one year as a Kota student. Not affiliated with or endorsed by any real person, coaching institute or brand.

    npm install
    npm run dev
    npm run build   # output in dist/

Cloudflare: build command `npm run build`, output directory `dist`.

## The map

`tools/get_heights.py` then `tools/build_city.py` make `public/data/city.json` from public map data. Only the areas where students live and study are built, plus the real streets that join them. Roads, bridges, flyover positions, the canal and house outlines are real; flyover height, colours, signs and the inside of City Park are not in the data and were made for the game. Coaching names are changed on purpose. The underpass at Gobariya Bawdi is drawn at ground level. Swastik Park and the ice cream corner next to it were placed from a local's memory; the map data only shows an empty block there.

## Budget for weak laptops (Settings, Graphics, "i3")

Most for one frame anywhere on the map: 280 draw calls, 0.65 million triangles, about 150 MB of textures. Auto picks it by itself when the lighter steps are still too slow.
