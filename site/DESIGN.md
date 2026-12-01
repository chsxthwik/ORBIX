# ORBIX website design

How orbix-agent.vercel.app looks and why. Read this before changing the site. (Not deployed: `.vercelignore` keeps
it out.)

## Direction

The first screen says what ORBIX is, gives the download, and shows what it runs on. Below it are six facts and the
footer, and nothing else. Behind it is a black hole rendered
live: every pixel follows a ray of light as gravity bends it around the hole and through the disc of matter falling
in. The words sit inside the shadow, so everything on the page turns around them, which is the product in one picture
(many agents and providers, one place). Six inner pages carry the reference: Docs, Product, Data, Cloud, Models and Plans. They are plain reading pages
with no field, written by `node tools/site-pages.mjs`, which also puts the shared nav and footer into `index.html`.
Edit the content in that script, never the generated HTML.

## Rules

- **Layout:** the first screen is header (wordmark, Docs, Product, Data, Cloud, Models, Plans, GitHub; one scrolling row under the wordmark on phones), centre (kicker,
  headline, one sentence, two buttons, the four agents with names, the 16 provider marks that name themselves on
  hover) and the licence line. Then `#features` (six numbered facts on hairlines) and the footer (Product,
  Resources, COM-X community, founder, legal line).
- **Inner pages:** header on a hairline, kicker, headline, one lead sentence, then sections of prose and tables on
  hairlines. Plans is three columns on hairlines with the price as the only large figure. No cards, no field, no
  pictures. The Models table is read from `src/engine/providers.mjs`. Paid plans sell support and setup only: never
  list a feature the app does not have, and never a number that is not real.
- **Logos:** `assets/img/brands`, white marks from @lobehub/icons-static-svg (MIT, listed in `NOTICE.md`). Only for
  agents and providers ORBIX really runs. The legal line says they belong to their owners.
- **Type:** Google Sans Flex for everything: headline 34–64px at weight 600 and -0.045em with the second half in
  `--fg-3`, lead 15–17px, labels 11–14px. Geist Mono only for code. ORBIX is always written in capitals.
- **Colour:** tokens only (`--bg`, `--fg`, `--fg-2`, `--fg-3`, `--line*`, `--glass`). White for the main action. No
  accent colour in the page itself, and no pink or magenta anywhere. Dark only.
- **Field:** `site.js` draws it on `.field` with one WebGL 1 fragment shader: bent light rays, a disc with sheared
  streaks, the brighter approaching side, a thin glow and lensed stars. The shadow is 42% of the height (80% of the
  width on phones) so the words fit inside it. The pointer moves the camera a little. No images, no libraries.
  The picture is drawn at reduced size and gets coarser by itself on a slow GPU; without WebGL the page is plain
  dark. `.shade` softens the centre and closes the top and bottom.
- **Colour of the field:** white-hot to warm on the far side, cool white on the near side. Nothing saturated.
- **Motion:** the field, and the provider row sliding slowly (it stops on hover). The field pauses in hidden tabs.
  With `prefers-reduced-motion` the field is one still frame and the provider row wraps.
- **No fake demos:** no scripted terminals, typed-out sessions, invented output, made-up numbers or logos.
- **Content:** plain sentences with real names and numbers.
- **Community links:** the COM-X community first (Discord, Telegram, X, GitHub issues), then the founder (QUANTUM,
  founder and CEO: X and Linktree). Nothing else.

## Banned

Pink, magenta or purple; slogans made of period fragments ("Every agent. Every model."); chains of "·" separators
(write a sentence, use commas, or use separate rows); coloured gradient washes; glowing buttons; serif headlines;
badge pills above the headline (the plain kicker is the only label); stock or generated pictures; blob
decorations; cards; staggered fade-ins; "not X, but Y"
lines; emoji.

## Before shipping

1. At 375px: no horizontal scroll, 16px gutters, buttons at least 40px tall, nothing clipped, words readable over the field.
2. Hover and keyboard focus visible on every link and button.
3. No inline styles or scripts (the CSP allows only `/assets`), no third-party requests, no personal data.
4. Bump `?v=` on any changed CSS, JS or image, then deploy from `site/`.
