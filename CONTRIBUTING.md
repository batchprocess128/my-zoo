# Contributing to My Zoo

For a bug, tell us your browser, device, the steps to reproduce it and what you expected to happen. Use a new zoo with invented names. Leave personal saves, identifiable screenshots and real recordings out of issues and pull requests.

For a larger change, start with an issue so we can discuss how it should feel to play. For a small fix, fork the project, make a branch from current `main` and open a focused pull request. Include the change and its tests together. Describe what you tried with a mouse or a touch screen.

## Find your way around

| If you want to change | Start here |
| --- | --- |
| Drawing tools and tracing guides | `src/draw.ts`, `src/art.ts`, `guideGroups` and `newerGuides` in `src/zoo.ts` |
| Terrain and habitats | `src/map.ts` and `src/zoo.ts` |
| Christmas artwork on the map | `src/festive.ts` |
| Snowfall, night lights and the Christmas button | `src/holiday.ts` and `src/holiday.css` |
| Animal care, motion and the clock | `src/zoo.ts` and `src/main.ts` |
| Saves, checkpoints and which tab may save | `src/systems/save.ts` and `src/systems/turn.ts` |
| Layout and lighting | `src/style.css` |
| Optional microphone recording | `src/voice.ts` |
| Checkpoints and older save formats | `src/systems/save.ts` and `upgrade` in `src/zoo.ts` |
| The offline HTML file | `pack.mjs` |

Keep offline play working. Use original artwork or assets you can distribute under MIT. When changing save data, add a test that loads an older zoo without losing its residents. Use synthetic test data and generated audio.

## Check a change

Use Node.js 24. Stop any running development preview before the browser tests start their own server.

```sh
npm ci
npx playwright install chromium webkit
npm run check
```

The check builds the standalone file, runs the model tests and exercises the game at desktop and tablet sizes, then again in Safari's engine. `tests/safety.spec.ts` protects recordings, saved zoos and loaded files. On Linux you may need `npx playwright install --with-deps chromium webkit`. For a quick check, run `npm test`. After changing the packaging code, open `dist/My-Zoo.html` offline and try drawing and placing a new animal.

Keep generated files out of pull requests. For a release, maintainers run `npm run pages` and commit the refreshed `docs/index.html` after testing it. GitHub Pages serves the `docs` folder on `main`. The site uses the same self-contained file as the offline download. Contributions are released under the project's [MIT License](LICENSE).
