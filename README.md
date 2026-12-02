# Gianlucca Claudino — portfolio

An ASCII portfolio that starts in a windblown meadow at sunrise and ascends through the atmosphere into space.

## Current experience

- On each page load, one of 23 approved tte.js effects is randomly selected to reveal the official ASCII logo. The animation lasts between 1 and 2.75 s, followed by a final 0.25 s pause: a cycle of at most 3 s, with no looping. The intro remains monochrome.
- The intro and meadow share a charcoal (`#2d3038`) and ivory (`#ece7cd`) palette inspired by *Return of the Obra Dinn*. The opening effects retain translucent ivory shades; the scene stays strictly two-color.
- The `lvsk` intro clears to a fully dark frame. The sun rises through a flat horizon at 65% of the screen over 3.04 seconds, slowing gently as it settles. Its light spreads from the horizon across the windblown meadow, then fades toward the viewer. A contour clears the dots around the hero lettering, with a thinner outline on the rest of the text at every screen size. Thin clouds cross the disc, and small flocks pass through the sky.
- Horizontal mouse movement shifts the sun, clouds, three wooded ridges, and meadow by different amounts. Distant groves recede into haze; the nearest araucarias and broadleaf trees stay the clearest. Camera travel is slight, the hero stays fixed, and the camera eases back to center when the pointer leaves.
- The hero appears below the sun with an [ascii-reveal](https://github.com/quanhoangindex/ascii-reveal) dither reveal. Roles cycle through `Creative Technologist`, `Frontend Specialist`, `Product Engineer`, and `Fullstack Engineer`, with 3.2 s reading pauses. Hover or keyboard focus on the title reveals the nickname.
- Scroll down past the takeoff threshold or use **Ascend**. The hero breaks into descending strips while a ring of light ripples out from the sun. The 3.5 s ascent lifts off 0.9 s into the 1.8 s cue, while the hero is still breaking up, and runs without further input. Scroll back across the return threshold or use **Back to the meadow** for the 2.4 s descent.
- In orbit, individual stars twinkle at different rates while cloud banks and bands of light overlay the terrain. Horizontal mouse movement gently turns the same 3D Earth used in the About Me view. The horizon, sun, stars, and text stay anchored. Click or tap the sun to replay the takeoff ripple without leaving the selected experience; the ripple is disabled with reduced motion.
- On phones and tablets, tilting sideways drives the same parallax in the meadow and the same gentle Earth rotation in space. Browsers that require sensor permission show **Enable tilt**. If the sensor is unavailable or permission is denied, the regular scroll, tap, and swipe controls still work.
- Five work experiences from the résumé (`src/data/work.ts`) sit along the curve of the Earth. Scroll, arrow keys, a horizontal drag, a vertical swipe, or a click on a neighbour turns the planet to the next item. The current title sets behind the horizon and the next title rises in its place while its period, role, summary, stack, and link are charted as a constellation in the sky. Every link on the site, from the company sites to the About links, shares one style: a solid underline that a dashed one sweeps over on hover or keyboard focus, and ↗ because it opens in a new tab. Scrolling up from the first item returns to the meadow.
- Scroll or swipe past the last experience to pull back from the horizon to a 3D globe. First the current title sets behind the horizon and its notes, the arc of companies and the buttons fade, as on a change of company; only then does the camera pull back. Returning, the title rises again once the camera settles in orbit. The globe fills the background behind the bio and portrait, with Santa Catarina marked on its surface. In portrait on narrow screens the globe sits above the text. At every screen size, the scene clears its own dither around each block of text: the dots thin out through the same blue noise and leave plain graphite behind the words, while the Santa Catarina pin fades whenever scrolled text passes over it. The texts rise one after another, and the portrait sweeps in from right to left, first as dithered ink, then as the original photo; going back plays it in reverse. Wherever the pointer passes over the photo, it turns back into its dither, pixel by pixel through the scene's blue noise, and dissolves back into the photo about a second later. Use **About me** to go directly there; scroll up from the top or use **Back to experience** to return without losing your place.
- Scroll or swipe past the end of About, or use **Contact**. The bio fades upward, the globe turns and settles beneath the form with the sun out of view, and a rocket rises vertically in front of the planet. A Three.js shader gently distorts **Get in touch** as the warm wake spreads across the lettering. **Back to about** returns to the previous reading position.
- Reduced motion switches directly between still views without exhaust distortion. Animation pauses while the tab is hidden.

React 19 + TypeScript + Vite, GSAP for the loader fade, and [tte.js](https://github.com/flaviocopes/tte-js) for the opening effect (MIT, pinned to `9b120c2f65d48f996a027ef061712bb87ad467bb`). `DawnLandscape` caches the clouds, halo and soil light. `WindMeadow` builds the grass geometry and spatial wind phases. `CanvasPalette` quantizes the CPU-backed Canvas 2D raster. Daylight updates only the moving part of the frame, the flight targets 60 fps, and the settled orbit targets 30 fps at the same ~0.9 megapixel budget. Three.js is loaded separately for the Contact title. The background remains Canvas 2D.

The globe's shaded relief is from [Natural Earth, 1:50m Gray Earth](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-gray-earth/) (public domain). The pin marks Santa Catarina, Brazil, not a personal address.

Tailwind CSS 4 is compiled by the Vite plugin. Layout and state styles live in utilities alongside the React markup and DOM controllers. `src/tailwind.css` defines the local fonts and shared palette tokens. The stylesheet loads from `index.html` so the charcoal backdrop is available before React mounts. Preflight is disabled to preserve native element defaults; the `ascii-reveal` package still supplies its own skeleton styles.

Fonts: Windraw Aesthetic Italic for the large titles (the name and the orbit company), free for personal use only. ProFontWindows for every other text, repacked as WOFF2 because Chrome rejects the downloaded TTF (its "æ" glyph is corrupt and was emptied). Geist Mono for the ASCII artwork (SIL OFL 1.1). License files sit next to each font in `public/fonts`. The role box follows the actual width of the longest phrase.

## Running locally

Node.js 22.12+ and pnpm 12.21.0 (pinned in `package.json`).

```sh
pnpm install
pnpm dev
```

Use `pnpm install --frozen-lockfile` in CI and deployments.

## Production

```sh
pnpm build
pnpm preview
```

`pnpm typecheck` runs TypeScript only. `pnpm glyphs` regenerates the official intro logo and its per-letter variants.

`?intro=0` skips the loader and sunrise, showing the lit meadow and hero directly.

The contact form uses Formspree by default. To use a different endpoint, set `VITE_CONTACT_ENDPOINT` in `.env.local` or in the build environment. It must accept JSON (`name`, `email`, `message`, `_gotcha`) and return a successful HTTP status. Cross-origin endpoints must allow the portfolio origin in CORS. Keep credentials out of `VITE_` variables. Set `VITE_CONTACT_ENDPOINT` to an empty string to offer LinkedIn instead of sending.

The standalone GitHub cover files in `github-profile/` are separate from the site.

## Verification

Check the desktop view from the loader through daylight. Move the pointer across the viewport: near grass travels farther than the valley, clouds, and sun while the text stays fixed and the edges remain filled. Scroll a little without taking off, then cross the threshold and release: the camera should complete the flight with the sun fixed. In orbit, step through every item with the wheel, arrows, drag, and swipe; check that one trackpad gesture moves one item and that scrolling up from the first item lands. From the last experience, continue to the globe and return to the same company. Check keyboard controls, mobile scrolling, and the direct transitions in reduced motion.

