<p align="center">
  <a href="https://orbix-agent.vercel.app">
    <img src="assets/banner.webp" width="100%" alt="ORBIX. One native coding agent for every model you use. ORBIX 5 for Windows, coming soon.">
  </a>
</p>

<p align="center">
  <a href="https://orbix-agent.vercel.app"><b>Website</b></a> &nbsp;|&nbsp;
  <a href="https://orbix-agent.vercel.app/product">Product</a> &nbsp;|&nbsp;
  <a href="https://orbix-agent.vercel.app/models">Models</a> &nbsp;|&nbsp;
  <a href="https://orbix-agent.vercel.app/compare">Compare</a> &nbsp;|&nbsp;
  <a href="https://orbix-agent.vercel.app/docs">Docs</a> &nbsp;|&nbsp;
  <a href="https://orbix-agent.vercel.app/plans">Plans</a> &nbsp;|&nbsp;
  <a href="https://discord.gg/AvWstMPGpY"><b>Get launch news</b></a>
</p>

# ORBIX

ORBIX is a unified ADE for Windows, written in Rust. Its own coding agent runs on the plans, API keys and local models you already have. Give it a task and it plans, edits, runs your tests and shows you every change.

> [!IMPORTANT]
> **ORBIX 5 is not released yet.** There is no installer to download and no launch date to share. Any file offered as ORBIX 5 today did not come from us. The launch will be announced on the [COM-X Discord](https://discord.gg/AvWstMPGpY).

## Two bugs, found and fixed in 17 seconds

<img src="assets/session.webp" width="100%" alt="An ORBIX session. Asked to fix a failing test, the agent explains two off-by-one errors, reports that all 5 tests pass, and shows the two changed lines as a diff with Revert.">

A real run of ORBIX 5 with DeepSeek V4.1 Flash, on a small sample project we broke on purpose. It names the cause by line, changes two lines and passes all five tests. Revert puts them back.

## Fourteen runs in the time of one

| Median of 11 runs | ORBIX 5 | OpenCode 2.6.7 |
| --- | ---: | ---: |
| Start to finish | **109 ms** | 1,567 ms |
| First request sent | **95 ms** | 1,140 ms |
| Peak memory | **20 MiB** | 89 MiB |

Measured on December 22, 2026, without a window, on Windows x64 with an Intel Core i7-13650HX. Both apps ran the same scripted task against the same stand-in model, so this is only what each app adds. It says nothing about how well a model codes. See [all five measures](https://orbix-agent.vercel.app/compare).

## You decide how far it goes

<table>
  <tr>
    <td width="50%"><img src="assets/ask.webp" alt="ORBIX asks before it runs npm test, with Deny and Allow, and room to say what to do instead."></td>
    <td width="50%"><img src="assets/permissions.webp" alt="The Permissions page in ORBIX settings, with three approval levels and rules that allow or block a command in one project."></td>
  </tr>
  <tr>
    <td>Say yes, or say what to do instead.</td>
    <td>Pick a level, and allow or block commands per project.</td>
  </tr>
</table>

| | Ask first | Auto edits | Turbo |
| --- | --- | --- | --- |
| Edit a file | Asks | Runs | Runs |
| Run a command | Asks | Asks | Runs |
| Click or type in a Windows app | Asks | Asks | Asks |
| Run a command you blocked | Refused | Refused | Refused |

## What it does

| Feature | What it means |
| --- | --- |
| **Your plans** | Use the Claude, ChatGPT, GitHub Copilot, Grok, Kimi Code, Muse Code or MiMo plan you already pay for. |
| **Any model** | 18 API providers, any OpenAI-compatible server, and free models on your own PC through Ollama or LM Studio. |
| **Tests decide** | In a project with tests, the latest run of each must pass after the last edit. If they can't, ORBIX stops and says what is missing. |
| **Rewind a turn** | Take back one edit or a whole turn, even after a restart. |
| **Parallel sessions** | Each task can work in its own git worktree on its own branch, so tasks never collide. |
| **Tools beside the chat** | Terminal, files, changes, pull requests, a browser and a sketch board. The agent can use the browser tab too. |
| **Your machines** | It runs commands in WSL, and on your own servers over SSH, with keys only. |
| **Your setup, as it is** | `AGENTS.md`, skills, hooks, subagents and local MCP servers work without changes. |
| **Automations and scripts** | Run a prompt or a command on a schedule while ORBIX is open, or use `orbix --run` without a window. |

## Your code goes to your model and nowhere else

- **No middleman.** Your messages, and the files the agent reads, go straight from your PC to the provider you pick. There is no ORBIX account and no server of ours in between.
- **No telemetry.** No usage statistics, crash reports or identifiers are sent to COM-X or anyone else.
- **Keys stay in Windows.** API keys and sign-ins are kept in Windows Credential Manager and sent only to their own provider.
- **No markup.** ORBIX never resells model usage or adds a fee to it.

[Data and privacy](https://orbix-agent.vercel.app/data) lists everything ORBIX stores and every place it connects to.

## Price and platform

**$10 a month, with every feature in it.** Payments open at launch, and nothing is charged before then. ORBIX runs on Windows 10 and 11. A paid AI plan is optional: an API key or a free model on your own PC works too.

If you use a Mac or Linux, or want open source, ORBIX is not for you yet. [Compare](https://orbix-agent.vercel.app/compare) says where each of seven tools is strongest.

## About this repository

This is the public home of ORBIX, for launch news, ideas and security reports. ORBIX is closed source, so there is no source code here.

## Help and reports

| I want to | Go to |
| --- | --- |
| Report a problem with the website or docs | [Open an issue](https://github.com/chsxthwik/ORBIX/issues/new/choose) |
| Report a security problem | [Report it privately](https://github.com/chsxthwik/ORBIX/security/advisories/new). See [SECURITY.md](SECURITY.md). |
| Ask a question | [COM-X Discord](https://discord.gg/AvWstMPGpY). See [SUPPORT.md](SUPPORT.md). |
| Suggest an idea | [Open an issue](https://github.com/chsxthwik/ORBIX/issues/new/choose) |

Issues are public. Never post API keys, tokens, passwords or private code in one.

## Community

**COM-X:** [Discord](https://discord.gg/AvWstMPGpY), [Telegram](https://t.me/rootmaxhackers), [X](https://x.com/comxhq)

**Founder:** QUANTUM on [X](https://x.com/chsxthwik), [Linktree](https://linktr.ee/chsxthwik)

Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

Copyright 2026 COM-X Innovations, Inc. All rights reserved. See [LICENSE](LICENSE).

Product names and logos belong to their owners and are shown only to say what ORBIX works with.
