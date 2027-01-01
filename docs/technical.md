# Technical notes

Cluedoku is a static web app: TypeScript, React and Vite, with no server part. Puzzles are generated in the browser, in a web worker, and games are saved in local storage.

## Run it

Needs Node and Yarn 4 (through Corepack).

```sh
yarn install
yarn dev        # then open the address it prints ("Network" is for other devices on your Wi-Fi)
```

While that runs, `/gallery.html` shows every object in all its sizes, and `/gallery.html#people` every style of person, in each look. It isn't part of the published app.

Other commands: `yarn test`, `yarn typecheck`, `yarn build`, and `yarn preview` to try the build.

## How it works

- `src/engine/scene.ts` builds rooms and furniture. `generate.ts` places the people, collects every true clue, then keeps swapping clue cards until the puzzle has one solution and is close to the requested difficulty.
- Settings, rooms and objects are lists in `scene.ts`. A new object also needs a drawing in `src/icons/Furniture.tsx` and its words in `src/i18n`. The type check and the tests point out what's missing, and `/gallery.html` shows how it looks.
- A new style of person needs a drawing at the end of `STYLES` in `src/icons/Avatar.tsx`, and its number in `LOOKS` in `generate.ts`. This doesn't change the puzzles of existing seeds, only what people look like.
- `clues.ts` defines what every clue means. Adding a clue type starts there.
- `solver.ts` finds all solutions, which is how uniqueness is guaranteed.
- `rating.ts` solves the puzzle the way a person would and adds up the effort. The technique costs and the `SCALE` table there decide how the 0-100 scale feels, so adjust those if puzzles seem too easy or too hard. `limitsFor` sets how much "what if" (trying out a cell until something breaks) a difficulty can ask for: none up to 50, then more rounds and longer chains.
- `hints.ts` explains the solution for the Hint dialog, one person at a time: who is easiest to place next, and which facts leave only one cell for them.
- `src/ui`, `src/icons`, `src/print` and `src/styles` are the app itself.
- `src/i18n` has all text, one file per language. Puzzles are stored in English and translated when shown, so switching language works mid-puzzle.

## Seeds and links

The seed shown with a puzzle is a 9-character code that also holds the difficulty (`seed.ts`), so it's all somebody needs to play the same puzzle. A link is the address of the app with `?seed=` and that code.

This only holds as long as the generator doesn't change. Any change to `scene.ts`, `generate.ts`, `clues.ts`, `solver.ts`, `rating.ts` or `rng.ts` can make existing seeds and links give different puzzles.

The worker with the generator is deliberately a separate file. An update that changes it also changes its name, so a page opened before that can't load it any more, and asks for a reload instead of making different puzzles with the old generator.

## Publishing

Every push to `main` runs the tests, builds the app and publishes it on GitHub Pages (`.github/workflows/pages.yml`). In the repository settings, the source under Pages has to be "GitHub Actions". The build uses relative paths, so it works from any folder on any web server.

## Licenses

The code is under the [MIT license](../LICENSE). The licenses of the fonts and libraries that are part of the published app are in [`public/licenses.txt`](../public/licenses.txt).
