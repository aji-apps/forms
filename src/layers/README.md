# Layers recovered from the live page

The live page (https://aji-apps.github.io/forms/) is not a plain build of `src/`.
It is a build of the app plus a set of layers that were applied afterwards, and
those layers were never in the source. This folder is where they are being moved
into the source, so that `npm run build` produces the app that is live.

## What is here now

- `aji-exterior-style.css` (222 KB) - the design shell: layout, cards, masthead,
  account menu, home/work/order grids, attachments screen, admin panel, dark
  theme. Copied verbatim out of the live page.
- `aji-overhead-form-fixes.css`, `aji-archive-region-style.css`,
  `aji-three-features-style.css`, `aji-yellow-startup.css`,
  `aji-maintenance-controls-style.css` - the other five injected styles, verbatim.
- All six are imported in `src/main.tsx`, after `style.css`, in the live page's order.
- `live-app-css.css` - the app's own compiled stylesheet, taken verbatim out of
  the live page. It is imported *first* in `src/main.tsx`, before `style.css`.
  Reason: the ported `style.css` is missing a set of base rules that the live
  build ships (for example the base rules for the account card's email button
  and its action row), and without them the browser fell back to its default
  button styling. Live loads this stylesheet first and the six layers after it;
  the build now does the same, so `style.css` overrides it where the port has
  its own version of a rule and the live rules fill every gap.
- `injected/` - the injected JavaScript pulled out of the live bundle one named
  function at a time (39 functions, 27 KB total). Reference material for the
  port; not imported by the build yet. `_helpers-region.js` holds the icon set
  (jUI), the icon component, the number/date formatters and the recent-order
  bookkeeping (jRecKey, jRecent, jRecord, jSort), with their byte offsets in the
  live module.

## Why the styles alone do not change the app

The design shell CSS keys off class names (`aji-exterior`, `aji-mast`,
`aji-signin`, `aji-order`, `aji-inner`, ...) that only exist in the live page's
script. Until those class names are placed on the matching elements in the
components, and the injected components are written into the source, the CSS has
nothing to attach to.

## What the port has to do

1. Place the class names. The live script uses 134 distinct `aji-*` tokens. Each
   one belongs on a specific element in `App.tsx`, `PasswordAccess.tsx`,
   `AdminPanel.tsx`, `AccountPicker.tsx`, `OrderLibrary.tsx`, `Sheet.tsx` or
   `OrderDetails.tsx`. The live script is the specification: for each token, the
   surrounding `className:` expression shows the element and its neighbours.
2. Port the injected components, in this order (largest visible effect first):
   - login screen (`eC` in the live bundle: `aji-signin`, `aji-signin-brand`,
     `aji-login-*`), with the appearance switch.
   - home and order screens (`jDashboard`, `jRecentOrders`, `jOrderFacts`,
     `jOrderHead`, `jChooseOrder`, `jOrderRecord`, `jQuickStart`): masthead,
     recent list, overview ring, order navigation.
   - startup splash (`ajiStartup`, `ajiMobileIntro`, `ajiStartupFrames`,
     `ajiSplashStatic`).
   - maintenance controls (`amStatusName` .. `amBoot`, `amControls`, `amDisplay`,
     `amRescue`): the pause/resume layer and its admin dialog.
   - region gate and archive region (`ajiRegionGate`, `ajiRegionCatalog`,
     `ajiRegionOf`, `ajiRegionalNumericLabels`, `ajiRegionalSignatureByRevision`).
   - overhead form helpers (`ajiWorkbookSignatureZones`,
     `ajiOverheadCheckboxGroups`, `ajiOverheadQuantity`).
   - copy view / copy signatures / original contractor, and the password control.
3. Diff screen by screen against live: login, home, order, forms, attachments,
   admin panel, maintenance screen. Each one has to match before the branch can
   be called done.

## What is already done in the source (not in this folder)

- `src/supabase.ts`: the real Supabase client and publishable key are back, with
  the current order types (archive region, work state, administration approval,
  per-form overrides).
- `src/accountSlots.ts`: rewritten to the live app's behaviour (slot in
  `aji-forms:account-choice:v1`, saved accounts in `aji-forms:account:v1:<slot>`,
  per-slot auth storage keys, a recovery client in session storage). The
  localhost-only guard and the synthetic client from the reconciliation harness
  are gone.
- `app.html`: loads `aje-editor.js`, so a build carries the image editor.

## Known limit

The source that built the live page is not in our hands; the closest thing is the
editable archive, and its bundle differs. Byte-identical output is therefore not
reachable. The target is a build that renders and behaves the same.

## Parity harness (scripts/parity)

- `parity.mjs` - serves the built page and the archived live page side by side, screenshots both, and prints the `aji-*` classes and text of each.
- `homeshot2.mjs` - signs in with the QA account and screenshots the home screen on both, so the two can be compared pixel by pixel.
- `lib.mjs`, `acct.mjs` - open the work-order library / the account control on both and compare.
- `maint.mjs` - compares the maintenance screen using the real live status.
- `splash.mjs` - compares the startup splash.
- `cssparse.py` + `cssgen.py` - the tool that produced `live-style-gaps.css`: it parses the live page's stylesheet and mine, and writes out every rule that is missing or different. Re-run it after a live change.

Run them from the folder that holds `serve/` (my build) and `live/` (the archived live page), with `python3 -m http.server 8899` serving that folder. The maintenance status call is stubbed to "off" in the harness so the real screens render.

## Still to port

1. The account control. Live has an account menu/drawer (`aji-account-menu`, `aji-account-drawer`) opened from the email row; the source still opens the older "حساباتك" dialog. Until this is ported, clicking the email gives different things on the two builds.
2. The order screen: overview head, facts, state chip, workflow row, attachments row, order record, and the forms list with its per-form readout. The components are written in `aji-home.tsx`; they need wiring into `App.tsx` and then a comparison, which needs an order to exist.
3. The admin panel: the live panel has its own markup and the maintenance controls inside it (`AmControls` is ready and unused there).
4. Home cosmetics still differ: the new-order button in live carries a plus icon, and a few spacing rules still come out slightly different (the pixel difference on the home screen is about 8/255, concentrated in the account card and the picker row).

## UNVERIFIED: the admin panel

The admin panel was ported from the live bundle's own markup: the same header,
preview notice, body, filter, list rows, empty state, pagination and account
manage screens, with the live class names. It has NOT been checked against a
live admin account, because comparing it needs an admin session.

What has been checked: with the admin authenticator state faked in the fixture
harness (the `aji_admin_status` response set to `ready`, preview on, and the
admin list calls answered with empty pages), both the build and the archived
live page render the panel and they agree to a mean pixel difference of 6.7 out
of 255, down from 43.8 before the port. The remaining difference is a small
vertical offset of the dialog.

Treat the panel as unverified until an admin account can compare it.
