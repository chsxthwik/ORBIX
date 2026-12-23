<a href="https://orbix-agent.vercel.app"><img src="assets/hero.webp" width="100%" alt="ORBIX by COM-X. One native coding agent for every model you use."></a>

ORBIX is a coding agent with its own Windows app, written in Rust. It runs on the AI plans, API keys and local models you already have.

**ORBIX 5 is not out yet.** The launch will be posted on X by [@comxhq](https://x.com/comxhq). Until then there is no download, and any file called ORBIX 5 did not come from us.

[Website](https://orbix-agent.vercel.app) &nbsp;/&nbsp; [Docs](https://orbix-agent.vercel.app/docs) &nbsp;/&nbsp; [Models](https://orbix-agent.vercel.app/models) &nbsp;/&nbsp; [Compare](https://orbix-agent.vercel.app/compare) &nbsp;/&nbsp; [Plans](https://orbix-agent.vercel.app/plans)

<br>

## One bug report, 17 seconds

We broke a rate limiter in two places and told ORBIX that a test was failing. This is its answer, running on DeepSeek V4.1 Flash.

<img src="assets/answer.webp" width="100%" alt="ORBIX's answer after 17 seconds: all 5 tests pass. It names two off-by-one errors in src/rate-limit.js, on lines 8 and 7, and explains why both had to change.">

And this is everything it touched. Revert puts the two lines back.

<img src="assets/diff.webp" width="100%" alt="The Changes panel in ORBIX: src/rate-limit.js with two lines removed and two added, and a Revert button.">

<br>

## It asks first

<img src="assets/approve.webp" width="100%" alt="ORBIX asking to run npm test, with Deny and Allow, and a box to say what to do instead.">

Allow it, deny it, or type a better idea. Each project has its own level, and you can change it at any time.

| | Ask first | Auto edits | Turbo |
| :-- | :-- | :-- | :-- |
| Edit a file | Asks | Runs | Runs |
| Run a command | Asks | Asks | Runs |
| Click or type in a Windows app | Asks | Asks | Asks |
| Run a command you blocked | Refused | Refused | Refused |

<br>

## The app stays out of the way

<img src="assets/speed.webp" width="100%" alt="Time to finish the same scripted task. ORBIX 5: 109 milliseconds. OpenCode 2.6.7: 1,567 milliseconds. One square is one millisecond.">

This is the time each app adds around the model, not how well a model codes. Both ran the same scripted task against the same stand-in model, without a window. Median of 11 runs on an Intel Core i7-13650HX, December 22, 2026. [All five measures](https://orbix-agent.vercel.app/compare)

<br>

## What it runs on

| You have | ORBIX works with |
| :-- | :-- |
| A plan you pay for | Claude, ChatGPT, GitHub Copilot, Grok, Kimi Code, Muse Code, MiMo |
| An API key | 18 providers, or any OpenAI-compatible server |
| Your own PC | Ollama or LM Studio |

Switch between them in the message box. Your provider bills you at its own price and ORBIX adds nothing to it.

<br>

## What you can do with it

Rewind one edit or a whole turn, even after a restart.

Run several tasks at once, each in its own git worktree and branch.

Keep a terminal, your files, pull requests and a browser open beside the chat.

Send it to work in WSL, or on your own servers over SSH.

Schedule a prompt for every weekday at 9, or call `orbix --run` from a script.

Bring the `AGENTS.md`, skills, hooks, subagents and local MCP servers you already use.

If a project has tests, ORBIX does not call a task done until they pass after its last edit. When they can't pass, it stops and tells you what is missing. [Everything it does](https://orbix-agent.vercel.app/product)

<br>

## Where your code goes

From your PC to the provider you picked. There is no ORBIX account, no telemetry and no server of ours in between. Keys and sign-ins stay in Windows Credential Manager.

[Every connection the app makes](https://orbix-agent.vercel.app/data)

<br>

## Price

$10 a month for all of it, on Windows 10 and 11. Nothing is charged before launch.

There is no Mac or Linux version, and ORBIX is closed source, so this repository holds no code. If either rules it out for you, [the comparison](https://orbix-agent.vercel.app/compare) shows what six other tools do better.

<br>

## Talk to us

| About | Go to |
| :-- | :-- |
| Launch news | [@comxhq on X](https://x.com/comxhq) |
| An idea, or a mistake on the website | [Open an issue](https://github.com/chsxthwik/ORBIX/issues/new/choose) |
| A security problem | [Report it privately](https://github.com/chsxthwik/ORBIX/security/advisories/new) |
| A question | [Discord](https://discord.gg/AvWstMPGpY) or [Telegram](https://t.me/rootmaxhackers) |

Issues are public, so leave out keys, passwords and private code.

<br>

<a href="https://comx-site.vercel.app"><img src="assets/comx.webp" width="100%" alt="COM-X. ORBIX is made by COM-X Innovations."></a>

Founded by QUANTUM, on [X](https://x.com/chsxthwik) and [Linktree](https://linktr.ee/chsxthwik).

<sub>Copyright 2026 COM-X Innovations, Inc. All rights reserved. [License](LICENSE). Product names belong to their owners.</sub>
