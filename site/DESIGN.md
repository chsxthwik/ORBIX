# ORBIX website design

How orbix-agent.vercel.app looks and why. Read this before changing the site. (Not deployed: `.vercelignore` keeps
it out.)

## Direction

One screen and nothing else: what ORBIX is, the download, and what it runs on. Behind it is a field drawn live on a
canvas: streams of particles fall in from every side and settle into one orbit around the words, which is the product
in one picture (many agents and providers, one place). The page is monochrome. Reference material (features,
permissions, models, FAQ, every release) lives in the README and the changelog, not here.

## Rules

- **Layout:** header (wordmark, Docs, Changelog, GitHub), centre (headline, one sentence, two buttons, the agents and providers),
  footer (community, licence line, founder). Everything fits in `100svh`; short screens scroll instead of clipping.
- **Type:** Google Sans Flex for everything: headline 34–64px at weight 600 and -0.045em with the second half in
  `--fg-3`, lead 15–17px, labels 11–14px. Geist Mono only for code. ORBIX is always written in capitals.
- **Colour:** tokens only (`--bg`, `--fg`, `--fg-2`, `--fg-3`, `--line*`, `--glass`). White for the main action. No
  accent colour, and no pink or magenta anywhere. Dark only.
- **Field:** `site.js` draws it on `.field` with Canvas 2D: particles on a tilted disc, seven inflow arms, a few
  brighter lead particles, trails from a translucent clear. The pointer turns and tilts the disc a little. `.shade`
  keeps the words clear and closes the top and bottom. No images, no WebGL, no libraries.
- **Motion:** the field, and the provider row sliding slowly (it stops on hover). The field pauses in hidden tabs.
  With `prefers-reduced-motion` the field is one still frame and the provider row wraps.
- **No fake demos:** no scripted terminals, typed-out sessions, invented output, made-up numbers or logos.
- **Content:** plain sentences with real names and numbers.
- **Community links:** the COM-X community first (Discord, Telegram, X, GitHub issues), then the founder (QUANTUM,
  founder and CEO: X and Linktree). Nothing else.

## Banned

Pink, magenta or purple; slogans made of period fragments ("Every agent. Every model."); chains of "·" separators
(write a sentence, use commas, or use separate rows); coloured gradient washes; glowing buttons; serif headlines;
badge pills above the headline; stock or generated pictures; blob decorations; cards; scroll sections; staggered fade-ins; "not X, but Y"
lines; emoji.

## Before shipping

1. At 375px: no horizontal scroll, 16px gutters, buttons at least 40px tall, nothing clipped, words readable over the field.
2. Hover and keyboard focus visible on every link and button.
3. No inline styles or scripts (the CSP allows only `/assets`), no third-party requests, no personal data.
4. Bump `?v=` on any changed CSS, JS or image, then deploy from `site/`.
