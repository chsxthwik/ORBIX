# ORBIX website design

How orbix-agent.vercel.app looks and why. Read this before changing the site. (Not deployed: `.vercelignore` keeps
it out.)

## Direction

One screen and nothing else: the claim, the download, the agents it runs. Behind it is a real screen of the app drawn
as a dot matrix, and a lens that resolves the dots into the sharp screen. The lens follows the pointer, and drifts on
its own when the pointer is still or there is none. The page is monochrome; the only colour is what the app screen
itself carries. Reference material (features, permissions, models, FAQ, every release) lives in the README and the
changelog, not here.

## Rules

- **Layout:** header (wordmark, Docs, Changelog, GitHub), centre (headline, one sentence, two buttons, the agents),
  footer (community, licence line, founder). Everything fits in `100svh`; short screens scroll instead of clipping.
- **Type:** Google Sans Flex for everything: headline 34–64px at weight 600 and -0.045em with the second half in
  `--fg-3`, lead 15–17px, labels 11–14px. Geist Mono only for code. ORBIX is always written in capitals.
- **Colour:** tokens only (`--bg`, `--fg`, `--fg-2`, `--fg-3`, `--line*`, `--glass`). White for the main action. No
  accent colour, and no pink or magenta anywhere. Dark only.
- **Screen:** `assets/img/shots/run*.webp`, a real capture in the Graphite theme. Three stacked copies in `.stage`:
  `.far` (small dots, dim), `.near` (larger dots around the lens) and `.core` (the sharp screen inside the lens).
  `.shade` keeps a dark pool behind the words and closes the edges. Opacity and masks only: no CSS filters.
- **Motion:** the lens only. `site.js` writes `--x` and `--y` and the masks in `site.css` do the drawing. It pauses in
  hidden tabs and is still with `prefers-reduced-motion`.
- **No fake demos:** no scripted terminals, typed-out sessions, invented output, made-up numbers or logos.
- **Content:** plain sentences with real names and numbers.
- **Community links:** the COM-X community first (Discord, Telegram, X, GitHub issues), then the founder (QUANTUM,
  founder and CEO: X and Linktree). Nothing else.

## Banned

Pink, magenta or purple; slogans made of period fragments ("Every agent. Every model."); chains of "·" separators
(write a sentence, use commas, or use separate rows); coloured gradient washes; glowing buttons; serif headlines;
badge pills above the headline; orbit or blob decorations; cards; scroll sections; staggered fade-ins; "not X, but Y"
lines; emoji.

## Before shipping

1. At 375px: no horizontal scroll, 16px gutters, buttons at least 40px tall, nothing clipped, words readable when the
   lens is behind them.
2. Hover and keyboard focus visible on every link and button.
3. No inline styles or scripts (the CSP allows only `/assets`), no third-party requests, no personal data.
4. Bump `?v=` on any changed CSS, JS or image, then deploy from `site/`.
