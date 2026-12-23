# Working on Forty

Electron app for Windows, plain JS modules, no framework or bundler. Decisions are in `docs/DECISIONS.md`.

## Liquid glass

The kit is `src/renderer/ui/liquid/glass.js` and `glass.css`, version 2. **Don't edit these two files and don't write another version.** To update, replace both completely. Forty's own settings are in `use.js` and `use.css`; other code uses `glassTabs` and `floatGlass` from there.

**Only these are glass**
- Tabs in the top bar: `glassTabs`, with the moving lens.
- Floating bars: `floatGlass(el)` with the defaults.
- One main button per screen: the class `lg-tint`. That is *New* or *Train* in the bar.
- Dialogs, menus and floating panels: `lg-sheet` and `SHEET`. Every dialog goes through `sheet()` in `ui/kit.js`.
- The preview in Settings, Appearance.

Cards, lists, tables, charts, forms and games are not glass. They are `.card` or `.tint`: calm, almost solid, no `backdrop-filter`.

**Rules**
- At most six pieces visible at once, and never glass inside glass. Controls on a glass dialog get plain translucent fills.
- Call it when the element is on the page, and `destroy()` when it goes.
- Change only `--lg-fill`: 10 to 30%, up to 65% for dialogs with text.
- No background, gradient, blur, border, shadow or `::before`/`::after` of your own on a glass element. The kit uses them.
- No parent with `filter`, `backdrop-filter`, `opacity` below 1, `mask`, `clip-path`, `mix-blend-mode` or a matching `will-change`. The glass can't see through it.
- Something must be behind it. `paintBackdrop()` draws soft theme colours; the *Plain* background stays available.
- Pages fit the window and don't scroll under the bar. That is on purpose.

**It's done when, in the running app**
1. With the page hidden and `stripes()` on, the stripes visibly curl at every glass edge. Straight or only blurred stripes mean it failed.
2. `glassDoctor()` returns `ok: true` on every page and with each dialog open.
3. A card edge or big number behind the glass bends at the rim.
4. Text is readable in all five themes, the keyboard reaches everything, and the tests pass.

After three failed rounds on one element, stop and show the doctor's output, the computed styles and the list of parents. Take test code out again at the end.
