# Syllabus Baaki Hai

A free, fan-made 18+ parody game about one year as a Kota student. Not affiliated with or endorsed by any real person, coaching institute or brand.

    npm install
    npm run dev
    npm run build   # output in dist/

Cloudflare: build command `npm run build`, output directory `dist`.

## The map

`tools/get_heights.py` then `tools/build_city.py` make `public/data/city.json` from public map data. Only the areas where students live and study are built, plus the real streets that join them. Roads, bridges, flyover positions, the canal and house outlines are real; flyover height, colours, most colours and temple designs are not in the data and were made for the game. Coaching names are changed on purpose. The underpass at Gobariya Bawdi is drawn at ground level. Swastik Park and the ice cream corner next to it were placed from a local's memory; the map data only shows an empty block there.

### Rooms

City Mall, temples, messes, cafes, Room 302, classrooms, hospitals and the Garh can be entered. `src/world/inside.ts` builds a room only when its door is opened, `src/game/rooms.ts` holds what can be done in it. The rooms are the game's own design, not copies of the real interiors. The fronts of City Mall and the Talwandi Radha Krishna temple (`src/world/famous.ts`, `src/world/mandir.ts`) are modelled after photos of the real ones.

### Real names

In the game, a hostel with no name lets the player write its real name at the door (`src/game/naam.ts`). It is kept in that browser only and can be copied out as lines for the file below.

`tools/real_places.csv` holds the real names (kind, name, x, z, source). Add a line and run `tools/build_city.py`; the name goes to the nearest fitting building. Sources: `overture` is open data, `checked` was read one by one on a public map, `Pratik` is local knowledge. A building without a confirmed name keeps a plain board such as BOYS HOSTEL. Coaching brands stay twisted on purpose. Buildings with a real name are marked `real`: the story's thefts, raids and bad food only use made-up places (`own(...)` in `src/game/game.ts`), and a real place only answers in a friendly way.

Oxygen Park (City Park) has its real sights, at their published sizes where known; their exact spots inside the park and all temple designs are the game's own.

## Settings, keys, saves
- `src/game/keys.ts` holds every action and its keys. Never write a key name in a text: use a token such as `[[use]]`, `[[ride]]`, `[[phone]]`, and it shows the player's own key or gamepad button.
- `src/game/options.ts` is the settings screen, `awards.ts` the achievements, `photo.ts` photo mode, `nav.ts` menus by arrow keys or gamepad.
- Saves live in the browser: the running story, 3 save places, the record, settings and keys. "Download" in Save writes them all to one file.

## Budget for weak laptops (Settings, Graphics, "i3")

Most for one frame at six measured places, looking all round at night: 345 draw calls, 0.78 million triangles, about 150 MB of textures. Auto picks it by itself when the lighter steps are still too slow.
