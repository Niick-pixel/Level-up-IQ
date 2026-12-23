# Working on Forty

Electron app for Windows, plain JS modules, no framework or bundler. Decisions are in `docs/DECISIONS.md`.

## Liquid glass

The kit is four things in `src/renderer/ui/`: `liquid/glass.js`, `liquid/glass.css`, `liquid/glass-cards.css` and the two pictures in `wallpaper/`. **Don't edit these and don't write another version.** To update, replace them completely. Forty's own settings are in `liquid/use.js` and `liquid/use.css`; other code uses `glassTabs` and `floatGlass` from there.

**Three levels, and every surface is one of them**

| Level | What it's for | How |
|---|---|---|
| 1. Clear glass | What floats over the page | `glassTabs`, `floatGlass(el)` |
| 2. `.lg-card` | What holds content: every card, on every page | the class, nothing else |
| 3. `.lg-inset` | A box inside a card: a dose, a day, a lesson, a number | the class, nothing else |

- Never a card in a card, never `glass()` on a card, never glass inside glass.
- No fill, border, shadow or blur of your own on any of the three. Colour an inset with `--tone`; empty tracks use `--card-track`; lines use `--card-line`.
- Buttons in a card are the accent at 14% with accent text. Only the main action is filled.

**Level 1, only these**
- Tabs in the top bar: `glassTabs`, with the moving lens.
- What a page can do, as one bar: `toolbar(...)` in `ui/board.js`. `pageHead` makes it by itself. Leaving the page clears it.
- One main button per screen: the class `lg-tint`. That is *New* or *Train* in the bar.
- Dialogs, menus and floating panels: `lg-sheet` and `SHEET`. Every dialog goes through `sheet()` in `ui/kit.js`.
- Notices (`ui/notice.js`) and the preview in Settings, Appearance.

**Rules for glass**
- At most six pieces visible at once. Controls on a glass dialog get plain translucent fills.
- Call it when the element is on the page, and `destroy()` when it goes.
- Change only `--lg-fill`: 10 to 30%, up to 65% for dialogs with text.
- No parent with `filter`, `backdrop-filter`, `opacity` below 1, `mask`, `clip-path`, `mix-blend-mode` or a matching `will-change`. The glass can't see through it, so a card can't be its parent either.
- Pages fit the window and don't scroll under the bar. That is on purpose.

**Cards with little in them**
- A card without data gets `short` in its board entry and shows `nothing('One sentence.', oneAction)`. No tall empty box, no lone dash, no chart with one point. Say how many days are missing.
- Never invent numbers to fill a card.

**Good to know**
- `ui/pages.js` lets a tall page flow into columns. A card that goes on in the next column gets the class `split`: Chromium draws `backdrop-filter` over the text there, so it has a denser fill and no blur.
- Words straight on the wallpaper get a halo and a stronger colour from `#view` in `shell.css`. More than a line of text belongs in a card.
- `npm run contrast:check` measures every text in real pixels, in all five themes: `PAGES=life/home,gym/stats THEMES=day,night SEED=full`.

**It's done when, in the running app**
1. With the page hidden and `stripes()` on, the stripes visibly curl at every glass edge. Straight or only blurred stripes mean it failed.
2. `glassDoctor()` returns `ok: true` on every page and with each dialog open.
3. A card edge or big number behind the glass bends at the rim.
4. `contrast:check` finds nothing below 4.5 to 1, the keyboard reaches everything, and the tests pass.

After three failed rounds on one element, stop and show the doctor's output, the computed styles and the list of parents. Take test code out again at the end.
