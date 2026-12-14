# SunSpot

Explore which parts of **Nieuwmarkt, Amsterdam** are likely to get direct sun at a chosen local time. This is a clear-sky geometry model, not a weather forecast. The map covers 600 × 460 m, with De Waag near the center.

## Run locally

Use Node.js 22.12+ (developed with Node 24) and npm.

```sh
npm ci
npm run dev
```

Open the loopback URL printed by Vite (normally <http://127.0.0.1:5173/>). `npm ci` needs network access. The map, fonts, icons and calculations then run locally without a key, tile server or data refresh. Stop the server with Ctrl+C.

- Drag the sun or moon across the chart in five-minute steps. Click the date to open the calendar, or use the previous/next day buttons. The default is **21 June 2026 at 17:00 CEST**, deliberately a daylight example.
- Drag to pan. Use the wheel, pinch or +/− buttons to zoom. The crosshair resets the view. With the map focused, use the arrow keys, +/− and Home. With the time slider focused, use arrow keys.
- Yellow ground is sunlit, slate is shadow and off-white is a building, **not** a prediction of rooftop light. When the sun's center is at or below the horizon, no ground is marked sunlit.

## How it works

Plain JavaScript and Canvas 2D keep this small area independent of a map provider. Vite serves and bundles it. `src/map.js` draws ground, shadows and buildings on separate layers; only the shadow layer needs repainting while scrubbing. Map units are metres in Dutch RD New (EPSG:28992), relative to (121868, 487285), with screen y increasing south.

`src/solar.js` uses SunCalc 2 at 52.372436° N, 4.900687° E. The Temporal polyfill interprets dates in `Europe/Amsterdam`, independent of the device zone. The slider measures elapsed minutes from local midnight. It skips the missing spring hour and shows both autumn occurrences, distinguished by CEST/CET. On date changes a missing time moves forward by the gap; an ambiguous time uses its first occurrence.

Each flat roof section casts a shadow opposite the sun, with length `height / tan(apparent solar altitude)`. The map adds 0.385° to the true bearing for local grid convergence. Sweeping each polygon edge by that displacement produces the ground shadow. The opaque mask prevents overlapping shadows from darkening twice. Published sunrise/sunset use the top of the solar disc; the model switches at the center, a few minutes apart.

## Data and limits

Amsterdam has open, height-resolved buildings and matching street and canal geometry in one metric coordinate system. The local snapshot (`public/nieuwmarkt.json`, retrieved 14 December 2026) includes a 100 m building buffer around the view. Both sources are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- [© 3DBAG by tudelft3d and 3DGI](https://docs.3dbag.nl/en/copyright) — [LoD1.3 roof polygons](https://docs.3dbag.nl/en/schema/layers/) from the [WFS](https://data.3dbag.nl/api/BAG3D/wfs?request=getcapabilities). **1,753 buildings, 3,774 roof sections** including the buffer. Estimated height is the section's 70th-percentile roof elevation (`b3_h_70p`) minus local ground elevation (`b3_h_maaiveld`). Two sections with nonpositive heights were excluded. No default heights were invented.
- [Kadaster, Basisregistratie Grootschalige Topografie (BGT) via PDOK](https://api.pdok.nl/kadaster/bgt/ogc/v1) — selected roads, water, trees and street labels. Tree symbols show location only. Street names and positions are a curated subset of `openbareruimtelabel`; landmark labels are placed manually.

The extract selects features by bounds, drops unused properties, converts coordinates to local metres and rounds to centimetres. Use the checked-in file to reproduce this view. `npm run refresh-map` **replaces it** from the live services via `scripts/refresh-map.js`; results can change. Review the counts and map, then update the snapshot date and counts here. Label positions are not refreshed automatically.

The model assumes level ground and solid vertical walls. It omits roof slopes, trees, awnings, terrain, weather and changes to buildings over time. Low sun can carry shadows from beyond the buffer: a 20 m building casts about 113 m of shadow at 10°. A yellow patch near the boundary is less certain, not a guarantee of sun on a particular table.

## Verification and handoff

Run `npm test` for reference bearings, lengths, night and DST transitions. `npm run build` creates a static build in `dist/`. Reference for the solar cases: [US Naval Observatory altitude and azimuth tables](https://aa.usno.navy.mil/data/AltAz) for Amsterdam, UTC+2 on 21 June and UTC+1 on 21 December 2026.

For a visual check, compare De Waag at 09:00 and 17:00 on 21 June. Its shadow should move from west to east-northeast. Switch to 21 December at 17:00: the whole ground should be dark and the clock should read CET.

**Next fresh session:** start from the commit containing this README, not the empty initial `main`. Keep this pilot as the baseline. Before expanding coverage, compare the predicted edge of De Waag's shadow with a timestamped on-site observation. Solar reference tests do not validate the roof estimates.
