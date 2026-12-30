# Syllabus Baaki Hai

A free, fan-made 18+ parody game about one year as a Kota student. Not affiliated with or endorsed by any real person, coaching institute or brand.

    npm install
    npm run dev
    npm run build   # output in dist/

Cloudflare: build command `npm run build`, output directory `dist`.

## Live players

`/live` on the site shows how many people are playing now, today and in total. The game opens one WebSocket after the menu (`src/game/count.ts`, only in the built game), and `worker/index.js` counts the open ones in a Durable Object. It keeps numbers only, no ids. The game's files don't pass through the worker. To try it: `npm run build`, then `npx wrangler dev`.

## The map

`tools/get_heights.py` then `tools/build_city.py` make `public/data/city.json` from public map data. Only the areas where students live and study are built, plus the real streets that join them. Roads, bridges, flyover positions, the canal and house outlines are real; flyover height, colours, most colours and temple designs are not in the data and were made for the game. Coaching names are changed on purpose. The underpass at Gobariya Bawdi is drawn at ground level. Swastik Park and the ice cream corner next to it were placed from a local's memory; the map data only shows an empty block there.

Three more tools finish that file, in this order: `add_names.py` (more names on the boards), `relief.py` (the hills of Oxygen Park), `add_north.py` (the riverfront and both ends of the highway). Each one can be run again on its own after a change, and house numbers never move, so saves and the story keep working.

### How the streets are made

- Fronts: `src/world/building.ts` puts a house together from `facade.ts`, `porch.ts` and `walls.ts`; `src/gfx/skin.ts` holds plaster, brick, stone and tiles, `src/gfx/window.ts` and `src/gfx/rooms.ts` the glass and the rooms and shops behind it. Boards are drawn by `src/gfx/board.ts`.
- Blocks, ground, ghats and places by the highway are put together over several frames (generators with a time limit per frame, see `City.update`). Do not build a whole block in one go: that is a visible stop while driving.
- Memory: shapes and painted pictures are only kept on the graphics card. `handOver` (`geo.ts`) empties the arrays of a mesh and `Painted` (`shared.ts`) the canvas of a picture as soon as the card has them, so never read or change either of them later: make a new one, or do not hand it over.
- Loading: `src/gfx/prep.ts` asks for all shaders side by side while the streets are still being read. The menu waits only for those near the start. Pictures, shapes, the river and the highway follow a few milliseconds per frame, and the windows show plain rooms until the shader with the furniture is ready. When the quality changes during the game, the old one stays until the shaders of the new one are ready. A material that is first added to the scene later on stops the game for a moment when it is first seen, so add it at the start (hidden is fine). Slow work that can wait for the open menu goes into `chores` (`shared.ts`).
- Houses: `building()` puts a house together in small steps, floor by floor. Whoever needs only its doors asks `doorsOf`. Railings, bars and other small things (`detail` in `city.ts`) come and go by the quarter of a block (32 m), and those in the driving direction come first. A shape that only goes into a shared buffer is made with `geo(false)`, which copies nothing.
- Long work goes in small steps (`src/gfx/slices.ts`): a function with a `yield` after every few milliseconds, or `await ease()` in an async one. The name boards of a block (`NameBuf`) and the squares of the corner map (`ahead` in `map.ts`) are drawn like that too. A phone that gets no break for some seconds says that the page does not respond. Photos are unpacked by a second thread (`pics.ts`), and at half the size where there is little memory (`G.small`).
- What stands still lies in a few shared buffers (`src/gfx/arena.ts`), one draw call for each. The riverfront, the highway, parks and flyovers are built from ordinary meshes and moved there by `absorb` (`src/gfx/settle.ts`), so do not keep a mesh of theirs in a variable: it is gone afterwards. What moves on them has to be named in the `moves()` of `river.ts` or `highway.ts`, or it will stand still. `src/gfx/behind.ts` leaves out what is hidden behind houses. `src/gfx/lean.ts` works out the light on the two lightest settings: the same light with less work, so a lamp that is new in `engine.ts` has to be added there as well.
- People and vehicles that are out of the picture or behind a house get no pose, no place and no shadow (`aside` in `behind.ts`). Whoever moves the camera without `Game.step` calls `g.see()` before the picture, and whoever bends a bone by hand calls `settle()` of that person.
- Materials: a crowd, a person or a shared buffer gets a copy of the material that it shares with single things (`own` in `beam.ts`), because three.js would look for the shader again at every change. `agree` keeps the copies equal, so change the original only.
- Lamps: `src/gfx/lightgrid.ts` works out their light for the whole street, on the two lightest settings only every second or third picture. A lamp that moves or changes belongs into `extra` in `engine.ts`, then it is followed at once.
- A see-through material with two sides is drawn twice by three.js, which costs a weak phone a lot. If it only adds light, set `forceSinglePass`. A crowd with nobody in it is hidden, not drawn with zero.
- Quality by itself: `src/gfx/pace.ts` guesses the first step from the name of the graphics chip, then measures. It adds up how much too slow the game has been (`debt`): a little too slow has to last, far too slow counts at once, and a quality that has run well for a minute gets more patience. Where the processor is the slow part, fewer pixels would not help, so it goes straight to the quality that leaves the processor little enough to do (`WORK`), and later straight back, but only to what the processor manages in the heaviest of the last smooth seconds. Every way back that was in vain makes the next one three times as long. While the rest of the map is still being built it only steps down. A computer that cannot hold 40 pictures a second on the lightest step gets an even 30, and fewer pixels are only kept if they helped. Bump maps that the lightest quality does not show (`BUMPS` in `engine.ts`) are only fetched with a better one.
- The physics engine is a file of its own in the finished build (`physics.wasm`, see `vite.config.ts`), so that a phone does not have to read it as text. The browser translates each part of it when it is first needed, which would stop the game at the first thing that falls over. So `rehearse` in `physics.ts` lets a few boxes fall in a world of their own while the menu is open. A new kind of shape belongs in there too.
- People: `public/data/people.bin` holds their lighter shapes for further away. Run `node tools/light_people.mjs` again when a model in `public/models` changes.
- Never read the finished picture back at once (`drawImage` of the game, `readPixels` into an array): everything waits for the graphics card. `Reel` in `src/game/meme.ts` shows how to do it without waiting.
- Lamps: never add a three.js light during the game, because every shader would have to be made again. Small lights go into `e.extra`, a flame right in front of a face into `e.flame`.
- Crowds (`InstancedMesh`): set their number with `crowd` (`shared.ts`), which sends only what is shown. One that will have colours needs its first colour at the start.
- Shadows and the wet road's mirror: `src/gfx/beam.ts` decides what is drawn into them. Meshes that never move get `boxed` or `still`, the groups they are in `fixed`, crowds and people `shade`. Things of which there are many are filled in the order of `zone`.
- Trees, park and plants: `trees.ts`, `park.ts`, `hilltops.ts`, `lawn.ts`, `wild.ts`. Far houses and trees: `faraway.ts`, `horizon.ts`.
- Riverfront: `river.ts`, `ghats.ts`, `mahal.ts`, `crossings.ts`. Highway: `highway.ts`, `heavy.ts`, `crops.ts`. The river is shorter than the real one (about half), its ghats follow published descriptions, and the toll plaza, the dhaba and the petrol pump have made-up names.
- Statues, cows, dogs and the bodies of car, auto and scooter are smooth solids written by `tools/statues.py` and `tools/animals.py` (both use `tools/solids.py`) into `public/data/*.bin`. The sandstone of the palaces is drawn by `tools/make_stone.py`.

### Rooms

City Mall, temples, messes, cafes, Room 302, classrooms, hospitals and the Garh can be entered. `src/world/inside.ts` builds a room only when its door is opened, `src/game/rooms.ts` holds what can be done in it. The rooms are the game's own design, not copies of the real interiors. The fronts of City Mall and the Talwandi Radha Krishna temple (`src/world/famous.ts`, `src/world/mandir.ts`) are modelled after photos of the real ones.

### Real names

In the game, a hostel with no name lets the player write its real name at the door (`src/game/naam.ts`). It is kept in that browser only and can be copied out as lines for the file below.

`tools/real_places.csv` holds the real names (kind, name, x, z, source). Add a line and run `tools/build_city.py`; the name goes to the nearest fitting building. Sources: `overture` is open data, `checked` was read one by one on a public map, `Pratik` is local knowledge. A building without a confirmed name keeps a plain board such as BOYS HOSTEL. Coaching brands stay twisted on purpose.

`tools/more_places.csv` holds 365 more names, with one more column that says how sure the place is: `exact` (184, position from open map data), `plot` (50, worked out from the plot number in public listings) and `area` (131, the colony is right, the exact house is a guess). A kind that starts with `up:` is a class, library or clinic on an upper floor. Add a line and run `tools/add_names.py`. Nothing in it was copied from Google Maps.

Buildings with a real name are marked `real`: the story's thefts, raids and bad food only use made-up places (`own(...)` in `src/game/game.ts`), and a real place only answers in a friendly way.

Oxygen Park (City Park) has its real sights, at their published sizes where known; their exact spots inside the park and all temple designs are the game's own.

## Settings, keys, saves
- `src/game/keys.ts` holds every action and its keys. Never write a key name in a text: use a token such as `[[use]]`, `[[ride]]`, `[[phone]]`, and it shows the player's own key or gamepad button.
- `src/game/options.ts` is the settings screen, `awards.ts` the achievements, `photo.ts` photo mode, `nav.ts` menus by arrow keys or gamepad.
- Saves live in the browser: the running story, 3 save places, the record, settings and keys. "Download" in Save writes them all to one file.

## Budget for weak laptops (Settings, Graphics, "i3")

Most for one frame at eleven measured places, looking all round by day and at night: 396 draw calls, 0.9 million triangles (0.6 million is usual), about 150 MB of textures. Auto picks it by itself when the lighter steps are still too slow.
