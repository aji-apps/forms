# Screen parity harness

Compares the built page against the archived live page, screen by screen, in a headless browser.

## What it needs

- `playwright` (the harness imports it from `/workspace/aji/maintenance/node_modules/playwright/index.mjs`; change the import path if your copy lives elsewhere).
- A static server on `http://127.0.0.1:8899` serving two folders:
  - `serve/index.html` — the build under test (`npx vite build`, then copy `dist/app.html` there).
  - `live/index.html` — a saved copy of the published page (the specification).
- The live page's own assets (`aje-editor.js`, icons, manifest) beside `live/index.html`.

Start it with `python3 -m http.server 8899 --bind 127.0.0.1` from the folder that holds both.

## Screens

| Script | Screen |
| --- | --- |
| `parity.mjs` | sign-in |
| `homeshot2.mjs` | signed-in home |
| `fixture.mjs` | home, order overview, form (fictional data) |
| `fixture2.mjs` | as above plus the attachments screen |
| `maint.mjs` | maintenance screen |
| `splash.mjs` | startup splash |
| `dark.mjs` | dark appearance |
| `recov.mjs` | password recovery |
| `acct.mjs` | account drawer |
| `neworder.mjs` | new-order screen |
| `lib.mjs` | order library dialog |

Each writes `<prefix>-built.png` and `<prefix>-live.png` and prints the visible text of both, so a text difference is caught before a pixel one.

## Fictional data

`fixture.mjs` and `fixture2.mjs` route every `*supabase.co*` request inside the browser to a local fake: one user (`fixture@example.test`), two orders (`FIX-1001`, `FIX-1002`), a fake attachment list and a fake maintenance status. No request reaches production, and the same fake answers are served to both the build and the live page, so the two screens are directly comparable.

This is screen-parity evidence only. It is not production verification.

## Diffing

- `diff.py` — mean channel difference for the standard pairs (lower is closer; 0 is identical).
- `diffmap.py A.png B.png out.png` — row-band report plus an amplified difference image.
- `compare-css.py`, `cssdiff2.py` — rule-level comparison of the build's stylesheet against the live page's.
- `gengaps.py` — regenerates `src/layers/app-css-gaps.css` from the live page's app stylesheet.
- `probe-*.mjs` — dump DOM and computed styles of one region for both pages, for when a difference needs explaining rather than measuring.
