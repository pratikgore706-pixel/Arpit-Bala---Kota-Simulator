# Syllabus Baaki Hai

A free, fan-made 18+ parody game about one year as a Kota student. Not affiliated with or endorsed by any real person, coaching institute or brand.

    npm install
    npm run dev
    npm run build   # output in dist/

Cloudflare: build command `npm run build`, output directory `dist`.

## The map

`tools/get_heights.py` then `tools/build_city.py` make `public/data/city.json` from public map data. Only the areas where students live and study are built, plus the real streets that join them. Roads, bridges, flyover positions, the canal and house outlines are real; flyover height, colours, most colours and temple designs are not in the data and were made for the game. Coaching names are changed on purpose. The underpass at Gobariya Bawdi is drawn at ground level. Swastik Park and the ice cream corner next to it were placed from a local's memory; the map data only shows an empty block there.

### Real names

`tools/real_places.csv` holds the real names (kind, name, x, z, source). Add a line and run `tools/build_city.py`; the name goes to the nearest fitting building. Sources: `overture` is open data, `checked` was read one by one on a public map, `Pratik` is local knowledge. A building without a confirmed name keeps a plain board such as BOYS HOSTEL. Coaching brands stay twisted on purpose. Buildings with a real name are marked `real`: the story's thefts, raids and bad food only use made-up places (`own(...)` in `src/game/game.ts`), and a real place only answers in a friendly way.

Oxygen Park (City Park) has its real sights, at their published sizes where known; their exact spots inside the park and all temple designs are the game's own.

## Budget for weak laptops (Settings, Graphics, "i3")

Most for one frame at six measured places, looking all round at night: 345 draw calls, 0.78 million triangles, about 150 MB of textures. Auto picks it by itself when the lighter steps are still too slow.
