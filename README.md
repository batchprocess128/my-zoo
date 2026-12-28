# My Zoo

Find the sparkling pencil, draw a creature, and watch it walk around its new home. A saltwater crocodile can live beside a cloud dragon. You decide what they look like and how they sound.

**[Play My Zoo](https://zoo.patchygrass.com/)** · [Download My-Zoo.html](https://github.com/batchprocess128/my-zoo/releases/latest/download/My-Zoo.html) · [Browse the drawing guides](docs/guides.png) · [Contribute](CONTRIBUTING.md)

Play in a modern browser with no account or installation. If you started on [GitHub Pages](https://batchprocess128.github.io/my-zoo/), you can keep playing there. Each site saves separately. To bring your zoo to Patchy Grass, choose **Save a file** on GitHub Pages, then **Load a file** on Patchy Grass. For offline play, download the HTML file and open it in your browser.

## Your first animal

1. Tap the pencil. Pick a tracing guide or choose **Free draw**. Only your own marks become the animal.
2. Give it a name and pick a home. The first lagoon is ready. Tap **+ Build** to try a different habitat.
3. Tap the enclosure to feed your animal or hire a keeper. Rub its picture to pet it. Open **Name, size & voice** to resize it or record a sound.
4. Find another pencil. Each of the 18 exhibits can house three animals. Use the Homes tabs to move around the zoo.

A day lasts four minutes. Tap the clock to jump to noon, sunset, night or sunrise.

In December the zoo dresses up for Christmas, with snow, decorated homes and lights that come on at sunset. Tap the tree at the top to turn Christmas on or off at any time of year. The game remembers your choice in this browser, and your zoo stays the same either way.

<details>
<summary>See all 37 guides, from crocodile to gingerbread creature</summary>

![The 37 animal outlines available in the drawing studio](docs/guides.png)

</details>

## Keep your zoo

Your zoo plays in one tab at a time. If you open it in a second tab, the first one takes a nap until you tap **Play here**. If two copies ever save different zoos, the game keeps both and lists the other one under **Checkpoints**.

Autosaves and checkpoints stay in your browser when local storage is available. Changing browsers, moving the HTML file or clearing site data can make a save unavailable. Use **Save and load → Save a file** before updating, then **Load a file** in the new copy.

Recording is optional and requires microphone permission. Some browsers restrict recording from a local file. The game works without a microphone. Exported saves can contain drawings, names and voices. Keep them private.

## Run from source

Use Node.js 24 and npm.

```sh
git clone https://github.com/batchprocess128/my-zoo.git
cd my-zoo
npm ci
npm run dev
```

Open [the local game](http://127.0.0.1:5188). Stop the preview with Ctrl+C. Run `npm run package` to build your own standalone `dist/My-Zoo.html`.

## Help build the game

[Contributions are welcome](CONTRIBUTING.md). A useful first contribution could be a clearer drawing guide, a keyboard shortcut or a test for a tricky save. For ideas and bug reports, [open an issue](https://github.com/batchprocess128/my-zoo/issues).

The code and original game artwork are available under the [MIT License](LICENSE).
