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
