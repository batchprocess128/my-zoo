# Rules for coding agents

My Zoo is a drawing game for children and families. The whole game ships as one HTML file that works offline. Start with [CONTRIBUTING.md](CONTRIBUTING.md) to find your way around and check a change. The rules below matter most.

## Protect every zoo

- Never reject, shorten or overwrite a zoo that is already saved in someone's browser.
- Put new limits on imported files only, the way `safePictures` does. A saved zoo that fails a check can be replaced by an empty one.
- When save data changes, keep `upgrade` working for older editions and add a test that loads an older zoo with all its residents.
- Treat an imported file as untrusted. Validate it before use, and pass names through `text` in `src/main.ts` before adding them to the page.

## Protect the players

- Keep the game free of accounts, analytics, ads and network requests. Do not loosen the content security policy in `pack.mjs`.
- Use the microphone only after someone taps Record. Play nothing else while it is on, and keep only the recordings they choose to save.
- Use made-up names, drawings and sounds in tests, issues and pull requests. Never include a real save, recording, child's name or credential.
- Report security problems privately, as [SECURITY.md](SECURITY.md) describes.

## Make a change

- Keep changes small and focused. Skip engineering the game does not need.
- Leave `docs/index.html` alone, even to fix a conflict or a failing check. It is the live game. Only a release pull request refreshes it, with `npm run pages`.
- Run `npm run check` before you ask for a review. Say plainly what you could not run.
- Work on a branch and open a pull request with the template filled in. Never push to `main`.
- Sign every commit and use a GitHub no-reply email address.
- Leave merging, releases, branch rules and repository settings to the maintainer.
