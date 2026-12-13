# The Last Shift

An original first-person 3D industrial game for the browser. You run Meridian Industries' Decommissioning Facility 09: smash surplus equipment, collect the materials, sell them, buy better tools and build machines that do the work for you.

*Destroy everything. Question nothing.*

## Play

```
npm install
npm run build        # writes dist/index.html, one self-contained file
npm run dev          # builds and serves it at http://localhost:8080
```

Open `dist/index.html` in a desktop browser with keyboard and mouse. Click the game to capture the mouse; press H in game for controls.

## Art

3D models are Kenney's CC0 kits (see [CREDITS.md](CREDITS.md)), stored in `assets/models/` and inlined into the build. To refresh them from a copy of the Kenney library: `node scripts/prep-assets.mjs <kenneyDir>`.

## Tests

```
npm test             # economy rules: prices, selling, shredder yield, treasure table, save format
node scripts/smoke.mjs [shotDir]   # headless playthrough with Playwright: shipment, smash, collect, sell, buy, conveyor → shredder, feeder, bulk chute, save/load
```

## Stage plan

The design spec is large, so the game grows in stages. Each one ends playable.

| Stage | What it adds | Status |
|---|---|---|
| 1. Core loop | Receiving warehouse, first-person controls, 9 destructible objects that break into recognizable parts, 6 materials, cart and Material Exchange, bulk sale chute, 3 tools, upgrades, conveyors, automatic feeder, automatic shredder, repeatable shipments, treasure finds, Chapter One with Evelyn Cross, autosave | Done |
| 2. Core simulation | Main Processing Hall, magnetic separator, scanner, vehicles and heavy objects, overhead crane, storage, more shipment categories, factory dashboard | Next |
| 3. Advanced automation | Sorting rules, smelter and press, manufacturing, power, recovery terminal and data modules, reverse engineering | |
| 4. Campaign | Chapters two to six, Operator 09, Dr. Vale's recordings, Echo, story choices, the underground facility, three endings | |
| 5. Endless mode | Expansion district, freight trains, company valuation, contracts, billion-dollar milestones | |
| 6. Polish | Rebindable keys, controller, accessibility, performance passes | |

Co-op multiplayer and a Steam build are out of scope for the browser version.

## Code map

- `src/data.js` all tunable content: materials, objects, tools, shop, shipments, treasure table, Chapter One script
- `src/state.js` pure economy and save logic (unit tested)
- `src/game.js` rendering, physics (cannon-es), player, tools, machines, shipments, story, saving
- `src/world.js` the warehouse, `src/machines.js` machine models and placement, `src/models.js` object models
- `src/ui.js` HUD, terminal and journal; `src/audio.js` synthesized sound; `src/textures.js` procedural textures
