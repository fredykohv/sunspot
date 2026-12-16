# SunSpot

[Open the live map](https://fredykohv.github.io/sunspot/)

Explore which parts of **Nieuwmarkt, Amsterdam** are likely to get direct sun at a chosen local time. This is a clear-sky geometry model, not a weather forecast. The map covers 600 × 460 m, with De Waag near the center.

## Run locally

Use Node.js 22.12+ (developed with Node 24) and npm.

```sh
npm ci
npm run dev
```

Open the loopback URL printed by Vite (normally <http://127.0.0.1:5173/>). `npm ci` needs network access. The map, fonts, icons and calculations then run locally without a key, tile server or data refresh. Stop the server with Ctrl+C.

- Drag the sun or moon across the chart, or use **−5 min** and **+5 min** beside the clock to move one step at a time. Tap or click either button, or Tab to it and press Enter or Space. Click the date to open the calendar, or use the previous/next day buttons. The default is **21 June 2026 at 17:00 CEST**, deliberately a daylight example.
- Choose **Now** beside the clock, or Tab to it and press Enter or Space. It sets the date and time in Amsterdam, rounded down to the last five-minute mark. Choose it again to refresh.
- Drag to pan. Use the wheel, pinch or +/− buttons to zoom. The crosshair resets the view. With the map focused, use the arrow keys, +/− and Home. With the time slider focused, use arrow keys.
- Click or tap a spot to see whether it gets direct sun at the selected time, the next change and the day's sun hours. With the map focused, use the arrows to move the map under the dashed target, Shift + arrows for small moves and Enter to select. Use the × in the result or Escape on the map to clear. Changing the date recalculates the estimate. Moving the time slider updates the map, the spot's status and **Sun left**, but not **Daily sun**.
- Choose **Show pin** (the pink pin button near the crosshair) to find your spot after panning away. Click or tap it, or Tab to it and press Enter or Space. It appears only while a spot is selected.
- The spot status shows how long the current sun lasts or how long to wait for sun. **Sun left** also counts later sunny intervals. Tap or click the underlined status, or Tab to it and press Enter or Space, to jump to the next change. Repeat to step through the changes on that date.
- Under **Visit**, choose **15 min**, **30 min** (default) or **60 min**. Tap or click a duration, or Tab to the selected option and use the arrow keys. SunSpot shows the earliest start and end of a visit in uninterrupted sun, in Amsterdam time. If it starts later, choose the underlined **Go to** range, or Tab to it and press Enter or Space, to jump to the start.
- Tap or click the underlined **Latest start**, or Tab to it and press Enter or Space, to see the map at the last time you can begin the full visit that day. At that time the value stays visible without an underline. Not every start between the earliest and latest works. Check the pink intervals for gaps in the sun.
- If your visit no longer fits that day, look for **15 min instead** or **30 min instead**. Select the suggested duration if you want to use it. Until then, **Copy link** keeps your original choice.
- Compare the gold daylight curve with the pink **Direct sun at pin** band below it. Drag across either row to change the time. A check mark and a thicker pink bar identify the interval at the selected time. Tap or click a listed interval to jump to its start, or Tab to it and press Enter or Space. Scroll the list for more intervals on short screens.
- Choose **Copy link** (the chain icon on smaller screens) to share the current view and visit duration, with or without a pin. If the browser blocks copying, use your device’s Copy command on the selected link. Copy a new link after changing the view.
- Yellow ground is sunlit, slate is shadow and off-white is a building, **not** a prediction of rooftop light. When the sun's center is at or below the horizon, no ground is marked sunlit.

## How it works

Plain JavaScript and Canvas 2D keep this small area independent of a map provider. Vite serves and bundles it. `src/map.js` draws ground, shadows and buildings on separate layers; only the shadow layer needs repainting while scrubbing. Map units are metres in Dutch RD New (EPSG:28992), relative to (121868, 487285), with screen y increasing south.

`src/solar.js` uses SunCalc 2 at 52.372436° N, 4.900687° E. The Temporal polyfill interprets dates in `Europe/Amsterdam`, independent of the device zone. The slider measures elapsed minutes from local midnight. It skips the missing spring hour and shows both autumn occurrences, distinguished by CEST/CET. When you change the day with the calendar or arrows, a missing time moves forward by the gap; an ambiguous time uses its first occurrence.

Each flat roof section casts a shadow opposite the sun, with length `height / tan(apparent solar altitude)`. The map adds 0.385° to the true bearing for local grid convergence. Sweeping each polygon edge by that displacement produces the ground shadow. The opaque mask prevents overlapping shadows from darkening twice. Published sunrise/sunset use the top of the solar disc; the model switches at the center, a few minutes apart.

## Data and limits

Amsterdam has open, height-resolved buildings and matching street and canal geometry in one metric coordinate system. The local snapshot (`public/nieuwmarkt.json`, retrieved 14 December 2026) includes a 100 m building buffer around the view. Both sources are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- [© 3DBAG by tudelft3d and 3DGI](https://docs.3dbag.nl/en/copyright) — [LoD1.3 roof polygons](https://docs.3dbag.nl/en/schema/layers/) from the [WFS](https://data.3dbag.nl/api/BAG3D/wfs?request=getcapabilities). **1,753 buildings, 3,774 roof sections** including the buffer. Estimated height is the section's 70th-percentile roof elevation (`b3_h_70p`) minus local ground elevation (`b3_h_maaiveld`). Two sections with nonpositive heights were excluded. No default heights were invented.
- [Kadaster, Basisregistratie Grootschalige Topografie (BGT) via PDOK](https://api.pdok.nl/kadaster/bgt/ogc/v1) — selected roads, water, trees and street labels. Tree symbols show location only. Street names and positions are a curated subset of `openbareruimtelabel`; landmark labels are placed manually.

The extract selects features by bounds, drops unused properties, converts coordinates to local metres and rounds to centimetres. Use the checked-in file to reproduce this view. `npm run refresh-map` **replaces it** from the live services via `scripts/refresh-map.js`; results can change. Review the counts and map, then update the snapshot date and counts here. Label positions are not refreshed automatically.

The model assumes level ground and solid vertical walls. It omits roof slopes, trees, awnings, terrain, weather and changes to buildings over time. Low sun can carry shadows from beyond the buffer: a 20 m building casts about 113 m of shadow at 10°. A yellow patch near the boundary is less certain, not a guarantee of sun on a particular table.

## Milestone 02: De Waag ground shadow

On **21 April 2020 at about 13:28 CEST**, SunSpot put the northern tip of a turret shadow **about 1.4 m too far north** on the brick road northwest of De Waag. The western edge at the kerb agreed within measurement uncertainty. These are two directional comparisons of **one shadow at one time**, not a general accuracy estimate. No roof heights or model parameters were changed.

Run `node --test test/waag.test.js` offline after `npm ci`. It reconstructs the observations from camera positions and image columns, then intersects the map's actual swept strips with two open-road transects. Coordinates below are local metres `(east − 121868, 487285 − north)` in RD New. Extra digits let you reproduce the calculation, not infer centimetre accuracy.

| Feature | Observed (x, y) | First predicted shadow (x, y) | Model minus observation |
| --- | --- | --- | --- |
| North rim of the small round shadow at the pointed tip, not its centre | (−36.855, −57.671) | (−36.855, −59.058) | 1.39 m north |
| Shadow crossing the road-side foot of the kerb by the planters | (−38.238, −51.318) | (−38.254, −51.318) | 0.02 m west |

For the tip, scan south from `y = −64` to `−54` at the observed x. For the kerb, scan east from `x = −44` to `−36` at the observed y. The first entry into any strip gives the edge of the combined shadow before pixel rounding. Both come from the 15.71 m roof section. These are not shortest distances to arbitrary shadow boundaries.

### Recheck the observation

Source: [Gemeente Amsterdam, Kernregistratie Panoramabeelden](https://data.overheid.nl/en/dataset/jtwywakh0dstkg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The table and test use transformed camera coordinates and manual image measurements; no photos are bundled. Open each frame's metadata and follow `_links.equirectangular_medium.href` (4000 × 2000). Pixel pairs are approximate `(column, row)` from the upper left. Pick the middle of the light transition, away from the mottled tree shadow.

| Frame | `timestamp` on 2020-04-21 (UTC) | Tip | Kerb |
| --- | --- | --- | --- |
| [1713](https://api.data.amsterdam.nl/panorama/panoramas/TMX7316010203-001664_pano_0000_001713/?format=json) | 11:28:15.040150Z | (718, 1170) | |
| [1714](https://api.data.amsterdam.nl/panorama/panoramas/TMX7316010203-001664_pano_0000_001714/?format=json) | 11:28:15.849940Z | | (375, 1165) |
| [1715](https://api.data.amsterdam.nl/panorama/panoramas/TMX7316010203-001664_pano_0000_001715/?format=json) | 11:28:16.615000Z | (2075, 1350) | |
| [1716](https://api.data.amsterdam.nl/panorama/panoramas/TMX7316010203-001664_pano_0000_001716/?format=json) | 11:28:17.324960Z | (2275, 1158) | (2740, 1475) |
| [1717](https://api.data.amsterdam.nl/panorama/panoramas/TMX7316010203-001664_pano_0000_001717/?format=json) | 11:28:17.984950Z | | (2456, 1182) |

1. Convert `geometry.coordinates` (longitude, latitude) with `pyproj.Transformer.from_crs(4326, 28992, always_xy=True).transform(lon, lat)` (PROJ 9.8.1, inverse of Amersfoort to WGS 84 (4) + RD New). Apply the local origin and y reversal above.
2. Treat the panorama centre as north, not the vehicle heading. For each column `u`, the clockwise grid bearing in degrees is `(u − 2000) × 0.09 + 0.385`. Fit the point that minimizes the sum of squared perpendicular distances to the three sightlines. No camera height, solar angle or predicted roof position enters the fit. Rows help identify the feature but are not used in the fit.
3. Use the middle exposure for each comparison (1715 and 1716 respectively). The test evaluates all three recorded instants per feature at the solar library's millisecond precision, **not** the five-minute slider setting. The predicted crossings move less than 0.01 m over each sequence. Test tolerances guard the calculation, not real-world accuracy.

**Uncertainty.** As a check on orientation and registration, the same fit to the tree trunk by the bench (columns 2968, 2725, 2599 in 1715–1717) lands about 0.21 m from its BGT point `(−31.04, −54.82)`. Shifting each of the three picked columns by ±10 pixels in all eight combinations moved the fitted tip by up to 0.21 m and the kerb point by 0.30 m. This is a sensitivity check, not a confidence interval. Panorama stitching, common camera or grid offsets, the fuzzy shadow rim and changes between the 2020 street scene and the map snapshot are not bounded by it. The kerb difference is too small to resolve. The tip discrepancy alone cannot identify a height error in a flat-roof model of a pointed turret.

## Milestone 03: East side of Nieuwmarkt

On **17 June 2025 at about 11:02 CEST**, the building shadow reached **about 1.7 m farther west** across the brick road than SunSpot predicted. The sun was at 118° true azimuth and 48° altitude, compared with 176° and 50° for De Waag. Here the model **underestimated** the reach of the shadow. The 2020 turret tip extended too far in the model. Neither result supports a common height correction. The model and map data are unchanged.

### Recheck the observation

Run `node --test test/nieuwmarkt.test.js` offline. The four frames below show **one** corner, not four independent samples. Source: [Gemeente Amsterdam, Kernregistratie Panoramabeelden](https://data.overheid.nl/en/dataset/jtwywakh0dstkg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Only transformed camera positions and manual measurements are included. For each frame, use `_links.equirectangular_medium.href` (4000 × 2000) and the metadata `timestamp`, not the recording name. Apply the coordinate conversion and sightline fit from milestone 02 to all four views.

| Frame | 17 June 2025 (UTC) | Shadow (column, row) | Kerb joint (column, row) | Tree column |
| --- | --- | --- | --- | --- |
| [3646](https://api.data.amsterdam.nl/panorama/panoramas/recording_2025-06-17_08-04-10_03646/?format=json) | 09:01:36Z | (2008, 1176) | (1967, 1165) | 1404 |
| [3647](https://api.data.amsterdam.nl/panorama/panoramas/recording_2025-06-17_08-04-10_03647/?format=json) | 09:01:37Z | (1664, 1360) | (1625, 1308) | 965 |
| [3648](https://api.data.amsterdam.nl/panorama/panoramas/recording_2025-06-17_08-04-10_03648/?format=json) | 09:01:38Z | (725, 1316) | (818, 1291) | 683 |
| [3649](https://api.data.amsterdam.nl/panorama/panoramas/recording_2025-06-17_08-04-10_03649/?format=json) | 09:01:39Z | (450, 1156) | (502, 1153) | 542 |

In 3646, follow the white centre line north toward the chequered speed hump. Where the broad building shadow crosses the line just before the hump, follow its southern edge left to the corner on the bricks, short of the west kerb. Pick the middle of the blurred turn, not the narrow lamp shadow. The fitted corner is **(3.307, −14.801)**. The nearby kerbstone joint at road level fits at (2.782, −15.241), about 0.12 m west of the BGT road edge between (3.51, −16.84) and (−6.28, 8.80). The tree trunk just south of the corner fits about 0.11 m from its BGT point (−2.52, −11.32). These are registration checks, not surveyed control points.

Scan east from `x = 3` to `7` at the fitted y. At frame 3647 the first production shadow strip starts at **x = 5.008**, from the straight frontage of the 15.01 m section. The crossing moves less than 0.01 m over the four timestamps. This measures an east-west gap at one northing, not the distance to a matching roof vertex. The five-minute slider's nearest setting, **11:00 CEST**, places the edge at about `x = 4.9`.

**Uncertainty.** Moving each shadow column by ±20 pixels in all 16 combinations and scanning again at each new y gives gaps of 1.45–1.96 m east. This tests sensitivity to picking the soft corner, not a confidence interval. Shared camera offsets, stitching, timing errors, street level and changes since capture can affect all four views. This frontage is simpler than a turret, but a flat section cannot reproduce every roof detail. The photos alone do not establish which detail cast the corner.

## Milestone 04: Sunlight by spot

On **21 June 2026**, the spot at local `(−10, −15)` in Nieuwmarkt gets an estimated **12 h 20 min** of direct sun: **07:55–08:15, 08:30–20:15 and 20:20–20:35 CEST**. On 21 December the same spot gets **2 h 40 min**. At `(−36, −46)` beside De Waag, the model finds no direct sun that December day. A building or open water gets a label instead of a ground estimate.

The pin stays at the same map coordinates when you pan or zoom. The app checks the painted footprint paths, then tests ground against the same swept roof edges used to draw shadows. Each sunlit sample counts from its time up to, but not including, the next five-minute step. The estimate uses elapsed minutes on the selected Amsterdam day, including on clock-change dates. A short sun or shade interval can fall between samples. The calculation assumes clear skies and only buildings cast shadows. The data, coverage and heights are unchanged.

## Milestone 05: Share a map view

[Open the Nieuwmarkt example](https://fredykohv.github.io/sunspot/#v1/2026-06-21/1020/-10/-15/3/-10/-15) to see the pin at `(−10, −15)` at **17:00 CEST on 21 June 2026** and its **12 h 20 min** estimate. The part after `#` stores the format version, Amsterdam date, elapsed minutes since local midnight, map center in local metres, zoom relative to the minimum scale and optional pin coordinates. On 25 October 2026, `150` means 02:30 CEST and `210` means 02:30 CET, regardless of the reader’s time zone.

The browser does not send the fragment to Pages. Anyone with the link can read the coordinates. SunSpot recalculates the result with the current map and model, so a link is not a saved forecast or a fixed image. Different screen shapes show different extents. The map adjusts the center to stay within bounds and bring a hidden pin into view where possible. Near the edges, controls can still cover it. An invalid link shows a notice and opens the default view without a pin.

## Milestone 06: Next sunlight change

At **17:00 CEST** in the [shared Nieuwmarkt view](https://fredykohv.github.io/sunspot/#v1/2026-06-21/1020/-10/-15/3/-10/-15), the pin gets direct sun until **20:15**. At **20:15** it is in shade until **20:20**, then in sun until **20:35**. Each interval includes its start but not its end. The slider looks up the pin's daily intervals without repeating the building checks. The next change uses Amsterdam time and the UTC offset at that change, even if the clocks change between the selected time and the first sun.

Before dawn the readout shows night and the first direct sun, not sunrise. After the last interval it shows when direct sun ended. A spot with no direct sun for the day has no change time. The estimate stops at the selected date and can miss changes between five-minute samples.

## Milestone 07: Sunlight timeline

In the [Nieuwmarkt example](https://fredykohv.github.io/sunspot/#v1/2026-06-21/1020/-10/-15/3/-10/-15), the pink band has three sections. The gap from **20:15 to 20:20 CEST** is shade at the pin, even though the gold curve still shows daylight. A five-minute gap can be about one pixel wide on a phone. The band and the text use the same five-minute estimates, not exact transition times.

The chart measures elapsed minutes from midnight to the last slider position (23:55). At this pin, the first bar starts at **10:40 CEST** on [29 March](https://fredykohv.github.io/sunspot/#v1/2026-03-29/580/-10/-15/3/-10/-15) and **09:50 CET** on [25 October](https://fredykohv.github.io/sunspot/#v1/2026-10-25/650/-10/-15/3/-10/-15). The slider reaches those times after 580 and 650 minutes, respectively. A grey band with no pink means no direct sun that day. Clearing the pin or selecting a building or water removes the band.

## Milestone 08: Jump to direct sun

In the [17:00 Nieuwmarkt example](https://fredykohv.github.io/sunspot/#v1/2026-06-21/1020/-10/-15/3/-10/-15), choose **20:20–20:35**. The clock and slider move to **20:20 CEST**, the shadows change and the pin reads **Direct sun until 20:35 CEST**. The date, pin, map center and zoom stay the same. **Copy link** now shares [the 20:20 view](https://fredykohv.github.io/sunspot/#v1/2026-06-21/1220/-10/-15/3/-10/-15). The address bar does not change.

Each button selects the first sunlit five-minute sample, not an exact transition or the end of the interval. Use the slider's arrow keys to check nearby times. Changing the date or spot replaces the list. There are no buttons without a pin, on buildings or water, or on a day with no direct sun at the pin.

## Milestone 09: Active sun interval

At [17:00 in Nieuwmarkt](https://fredykohv.github.io/sunspot/#v1/2026-06-21/1020/-10/-15/3/-10/-15), the **08:30–20:15** button has a check mark and its pink bar is thicker. Both marks disappear at **20:15**, return on the last interval at **20:20** and disappear at **20:35 CEST**. Neither shade nor night highlights a future interval.

The pin status, check mark and bar use the same elapsed minutes. Each interval includes its start but excludes its end. The thicker bar does not extend the estimate or widen short gaps. On a phone, a five-minute gap can still be hard to see. The current button has `aria-current="time"`; the blue keyboard focus outline can move to another button without changing the time.

## Milestone 10: Remaining sunlight

At [17:00 in Nieuwmarkt](https://fredykohv.github.io/sunspot/#v1/2026-06-21/1020/-10/-15/3/-10/-15), **Sun left** shows **3 h 30 min**: 3 h 15 min until the next shadow, plus 15 min from 20:20 to 20:35 CEST. At **20:15** the pin is in shade but still has **15 min** left. At **20:35** it has **0 min** left. **Daily sun** stays at **12 h 20 min**.

The estimate counts only the part of each direct-sun interval at or after the selected time. Before dawn it equals the daily total. It stops at the end of the selected Amsterdam day, even when the clocks change. Both values use the same five-minute samples and assume clear skies and building shadows only. Buildings and water have no ground estimate.

## Milestone 11: Amsterdam time now

At **17:04:59** in Amsterdam, **Now** selects **17:00**. It keeps the pin, map center and zoom, even in a shared view. The shadows, sunlight totals and highlighted interval reflect that five-minute mark. **Copy link** shares the selected date and time, not a request to read the recipient's clock. The address bar stays unchanged.

**Now** reads the device clock once, not its local time zone. It does not track time or correct an inaccurate clock. On 25 October 2026, 00:34 UTC selects [02:30 CEST](https://fredykohv.github.io/sunspot/#v1/2026-10-25/150/-10/-15/3/-10/-15), while 01:34 UTC selects [02:30 CET](https://fredykohv.github.io/sunspot/#v1/2026-10-25/210/-10/-15/3/-10/-15). These are 150 and 210 minutes after Amsterdam midnight.

## Milestone 12: Five-minute controls

At [20:15 in Nieuwmarkt](https://fredykohv.github.io/sunspot/#v1/2026-06-21/1215/-10/-15/3/-10/-15), choose **+5 min**. Direct sun returns to the pinned spot at **20:20 CEST**. The last interval gains a check mark and a thicker pink bar. **−5 min** returns to shade. The shadows change, but **Sun left** stays at **15 min** because the gap adds no sunlight. **Copy link** shares the selected step with the same pin, map center and zoom.

Each step is five elapsed minutes, not necessarily five minutes on the clock. Try **+5 min** and then **−5 min** at [01:55 CET on 29 March](https://fredykohv.github.io/sunspot/#v1/2026-03-29/115/-10/-15/3/-10/-15) and [02:55 CEST on 25 October](https://fredykohv.github.io/sunspot/#v1/2026-10-25/175/-10/-15/3/-10/-15). The next times are **03:00 CEST** and **02:00 CET**, respectively. The buttons stop at the ends of the selected Amsterdam date: **−5 min** is disabled at **00:00** and **+5 min** at **23:55**, even on 23- and 25-hour days. Use the date controls to change days.

## Milestone 13: Jump to the next change

Start at [20:10 in Nieuwmarkt](https://fredykohv.github.io/sunspot/#v1/2026-06-21/1210/-10/-15/3/-10/-15). Choose **Direct sun until 20:15 CEST** to see the pin in shade. Choose the status again to see sun return at **20:20**, then once more to see it end at **20:35**. The status is now plain text. The pin, map center, zoom and date stay the same. **Copy link** shares the time you reached.

Each jump selects the next start or end of a direct-sun interval, not sunrise or sunset. Before dawn it goes to the first sun at the pin. The times are five-minute estimates and can miss shorter changes. There is no jump after the last change, on a day with no direct sun, or without a ground pin. The jump never goes to tomorrow.

## Milestone 14: Time until sun or shade

At [20:10 in Nieuwmarkt](https://fredykohv.github.io/sunspot/#v1/2026-06-21/1210/-10/-15/3/-10/-15), the pin shows **5 min until shade** at **20:15 CEST**. **Sun left** is **20 min** because the sun returns later. Jump to **20:15** to see **5 min until sun**, then to **20:20** to see **15 min until shade**. At **20:35** there is no further change that day, so the duration disappears.

The duration starts at the selected five-minute mark, not the device clock. It does not tick down, even after you choose **Now**. It uses the same estimates as the jump and stops at the end of the selected Amsterdam date. Before dawn it shows the wait for the first direct sun at the pin, not sunrise. There is no duration for buildings, water, an unpinned map or a day without direct sun.

## Milestone 15: Show pin

Open [Nieuwmarkt at 17:00](https://fredykohv.github.io/sunspot/#v1/2026-06-21/1020/-10/-15/3/-10/-15) and drag the pink ring off the screen or under the time chart. Choose **Show pin**. The map pans back to the same spot without changing the zoom, date or time. This also works for buildings and water. The crosshair and Home still reset the map view instead.

The map checks the space around the ring against the panels when you select a spot, open a shared view, resize the map or choose **Show pin**. You can still pan freely. Near the edge of the mapped area, especially when zoomed out, there may be too little room to show the whole ring. Zoom in and choose **Show pin** again to give the map more room to pan.

## Milestone 16: Find 30 minutes of sun

At [07:55 in Nieuwmarkt](https://fredykohv.github.io/sunspot/#v1/2026-06-21/475/-10/-15/3/-10/-15), the pin gets only 20 minutes of sun before the next shadow. Choose **Go to 08:30–09:00 CEST** to reach the first stretch long enough for a half-hour stop. The date, pin, map center and zoom stay the same. **Copy link** shares the new time.

At [19:45](https://fredykohv.github.io/sunspot/#v1/2026-06-21/1185/-10/-15/3/-10/-15), the selected time works: exactly 30 minutes remain before shade at 20:15. Choose **+5 min**. At **19:50**, **Sun left** still shows **40 min**, but the 25 minutes before the shadow and the 15 minutes after it do not make one uninterrupted half-hour.

The search uses elapsed minutes in the ground pin's existing intervals. It stops at the end of the selected Amsterdam day, even when the clocks change. The estimate assumes clear skies and building shadows only. It can miss shade between five-minute samples.

## Milestone 17: Choose a visit duration

At [19:50 in Nieuwmarkt](https://fredykohv.github.io/sunspot/#v2/2026-06-21/1190/-10/-15/3/-10/-15/15), a **15 min** visit fits immediately. Neither **30 min** nor **60 min** fits. The pin gets 25 minutes of sun before the next shadow and 15 minutes after it. At [07:55](https://fredykohv.github.io/sunspot/#v2/2026-06-21/475/-10/-15/3/-10/-15/60), a 15-minute visit also fits immediately, but both longer visits start at **08:30 CEST**.

Changing the duration leaves the clock and map in place. The choice stays selected when you change the time, date or pin. The search uses the ground pin's five-minute samples, never joins separate intervals and stops at the end of the selected Amsterdam day. It cannot account for clouds or shade between samples.

New `#v2` links end with the visit duration in minutes, after the optional pin coordinates. [Older `#v1` links](https://fredykohv.github.io/sunspot/#v1/2026-06-21/1190/-10/-15/3/-10/-15) open with **30 min** selected. A missing or invalid duration in a `#v2` link rejects the whole view. SunSpot shows a notice and opens the default map without a pin.

## Milestone 18: See when a sunny visit ends

At [07:55 in Nieuwmarkt](https://fredykohv.github.io/sunspot/#v2/2026-06-21/475/-10/-15/3/-10/-15/60), a **60 min** visit runs from **08:30–09:30 CEST**. Switch to **30 min** for **08:30–09:00** or **15 min** for **07:55–08:10**. The end is when your visit finishes, not when shade returns. At [19:50](https://fredykohv.github.io/sunspot/#v2/2026-06-21/1190/-10/-15/3/-10/-15/15), only **19:50–20:05** fits the available choices, even though the next shadow arrives at **20:15**.

The range updates when you change the time, date, ground pin or duration. It uses elapsed minutes on the selected Amsterdam day, including clock-change dates. A visit can end exactly when shade starts but cannot span a gap in the estimated sun. The five-minute samples can miss shorter gaps.

## Milestone 19: Find a shorter sunny visit

At [19:45 in Nieuwmarkt](https://fredykohv.github.io/sunspot/#v2/2026-06-21/1185/-10/-15/3/-10/-15/60), an hour no longer fits. SunSpot suggests **30 min instead: 19:45–20:15 CEST**. Choose **+5 min**. At [19:50](https://fredykohv.github.io/sunspot/#v2/2026-06-21/1190/-10/-15/3/-10/-15/60), both 60- and 30-minute requests give **15 min instead: 19:50–20:05 CEST**. The suggestion does not move the clock, pin or map.

SunSpot checks the rest of the selected Amsterdam day for your full visit first. At [07:55](https://fredykohv.github.io/sunspot/#v2/2026-06-21/475/-10/-15/3/-10/-15/60), it still offers the full hour at **08:30**. Otherwise it shows the earliest range for the longest shorter choice that fits. It does not combine separate sunny intervals or suggest visits under 15 minutes. Estimates use five-minute samples at ground pins and can miss brief shadows.

## Milestone 20: Latest sunny start

At [17:00 in Nieuwmarkt](https://fredykohv.github.io/sunspot/#v2/2026-06-21/1020/-10/-15/3/-10/-15/30), a **30 min** visit can start at **19:45 CEST** and end just as shade arrives at 20:15. For **60 min**, the latest start is **19:15**. Only **15 min** fits the final stretch from **20:20 to 20:35**. A 15-minute visit starting at 20:10 would cross the five-minute gap.

SunSpot checks each uninterrupted stretch at or after the selected time, using elapsed minutes on the selected Amsterdam date. If no stretch fits, **Latest start** disappears. A shorter suggestion does not change the selected duration or the shared link. The estimate uses five-minute samples of building shadows under clear skies and can miss brief shade.

## Milestone 21: Jump to the latest start

At [17:00 in Nieuwmarkt](https://fredykohv.github.io/sunspot/#v2/2026-06-21/1020/-10/-15/3/-10/-15/30), choose **Latest start: 19:45 CEST**. The map shows the shadows at **19:45**, and the visit runs until **20:15**. **Sun left** shows **45 min** because it includes another 15 minutes after a gap. **Copy link** shares [the 19:45 view](https://fredykohv.github.io/sunspot/#v2/2026-06-21/1185/-10/-15/3/-10/-15/30) with the same date, duration, pin, map center and zoom.

From 17:00, select **15 min** and then **Latest start** to jump to **20:20**. For **60 min**, the jump takes you to **19:15**. The jump uses five-minute samples on the selected Amsterdam day, not exact shadow times. It is available only at a ground pin when the full visit still fits later. A shorter suggestion does not give a latest start for the original visit.

## Verification and handoff

Run `npm test` for pin placement around panels and map edges, share-link round trips and invalid inputs, spot intervals, chart alignment, boundary times and totals, both panorama comparisons, reference bearings, lengths, night and DST transitions. `npm run build` creates a static build in `dist/`. Reference for the solar cases: [US Naval Observatory altitude and azimuth tables](https://aa.usno.navy.mil/data/AltAz) for Amsterdam, UTC+2 on 21 June and UTC+1 on 21 December 2026.

For a visual check, compare De Waag at 09:00 and 17:00 on 21 June. Its shadow should move from west to east-northeast. Switch to 21 December at 17:00: the whole ground should be dark and the clock should read CET.

To check a jump across a clock change, start at midnight on [29 March](https://fredykohv.github.io/sunspot/#v1/2026-03-29/0/-10/-15/3/-10/-15) or [25 October](https://fredykohv.github.io/sunspot/#v1/2026-10-25/0/-10/-15/3/-10/-15). The wait should be **9 h 40 min** in March and **10 h 50 min** in October. Choose the underlined night status. It should take you to the start of the first interval: **10:40 CEST** (580 elapsed minutes) or **09:50 CET** (650 elapsed minutes), respectively.

**Next fresh session:** Let visitors accept a shorter suggestion and jump to its start in one action. At [20:05 in Nieuwmarkt](https://fredykohv.github.io/sunspot/#v2/2026-06-21/1205/-10/-15/3/-10/-15/60), choosing **15 min instead** should select 15 minutes and move the clock to 20:20. Keep the original duration until the visitor accepts.

## Publication

The [Pages workflow](https://github.com/fredykohv/sunspot/actions/workflows/pages.yml) tests and builds each push to `main`. Only `dist/` is deployed. Tags named `milestone-NN` preserve the source at each milestone. The deployed build includes [library notices](https://fredykohv.github.io/sunspot/licenses.txt) and the [DM Sans license](https://fredykohv.github.io/sunspot/dm-sans-license.txt).
