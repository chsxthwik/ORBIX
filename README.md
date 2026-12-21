<p align="center">
  <a href="https://orbix-agent.vercel.app">
    <img src="assets/banner.webp" width="100%" alt="ORBIX. One native coding agent for every model you use. Coming soon to Windows. Not released yet.">
  </a>
</p>

<p align="center">
  <a href="https://orbix-agent.vercel.app"><b>Website</b></a> &nbsp;|&nbsp;
  <a href="https://orbix-agent.vercel.app/plans">Plans</a> &nbsp;|&nbsp;
  <a href="https://orbix-agent.vercel.app/docs">Docs</a> &nbsp;|&nbsp;
  <a href="https://orbix-agent.vercel.app/data">Data and privacy</a> &nbsp;|&nbsp;
  <a href="https://discord.gg/AvWstMPGpY">Get launch news</a>
</p>

# ORBIX

ORBIX is a unified ADE for Windows: one native coding agent that runs on the plans, API keys and local models you already have. Give it a task and it plans, edits, runs your tests and shows you every change.

> [!IMPORTANT]
> **ORBIX 5 is not released yet.** There is no installer to download and no launch date to share. Any file offered as ORBIX 5 today did not come from us. The launch will be announced on the [COM-X Discord](https://discord.gg/AvWstMPGpY).

This repository is the public home of ORBIX, for launch news, ideas and security reports. ORBIX is closed source, so there is no source code here.

## What it will do at launch

| Feature | What it means |
| --- | --- |
| **Your plans** | Use the Claude, ChatGPT, GitHub Copilot, Grok, Kimi Code, Muse Code or MiMo plan you already pay for. ORBIX talks to the provider directly and adds no fee. |
| **Any model** | 18 API providers, any OpenAI-compatible server, and free models on your own PC through Ollama or LM Studio. |
| **Tests decide** | In a project with tests, the latest run of each must pass after the last edit. If they can't, ORBIX stops and says what is missing. |
| **Parallel sessions** | Each task can work in its own git worktree on its own branch, so tasks never collide. |
| **You set the limits** | Ask before every change, apply edits but ask before commands, or let it run. A command you blocked stays blocked at every level. |
| **Rewind anything** | Every change shows a diff. Rewind a turn and your files go back to how they were, even after a restart. |
| **Uses your browser and apps** | The agent works in a browser tab beside the chat, and in the Windows apps on your screen. Every action in a Windows app asks first. |
| **Your setup, as it is** | `AGENTS.md`, skills, MCP servers, hooks and your own subagents work without changes. |
| **Your own machines** | The agent runs commands in WSL, and on your own servers over SSH, with keys only. |
| **Automations and scripts** | Run a prompt or a command on a schedule while ORBIX is open, or use `orbix --run` without a window. |
| **Native, with real tools** | A native Windows app, not a web page in a wrapper. Terminal, files, changes, pull requests and a browser sit beside the chat. |

See the full list of [models and providers](https://orbix-agent.vercel.app/models).

## Built to be trusted with your code

- **No middleman.** Your messages go straight from your PC to the provider you pick. ORBIX has no server in between.
- **No telemetry.** No usage statistics, no crash reports and no identifiers are sent to COM-X or anyone else.
- **Keys stay in Windows.** API keys and sign-ins are kept in Windows Credential Manager and sent only to their own provider.
- **No token markup.** Model usage is billed by your provider at their price. ORBIX never resells it.

[Data and privacy](https://orbix-agent.vercel.app/data) lists everything ORBIX stores and every place it connects to.

## Price and platform

- **Price:** $10 a month, with every feature in it. Payments open at launch, and nothing is charged before then. See [plans](https://orbix-agent.vercel.app/plans).
- **Platform:** Windows 10 and 11.
- **A paid AI plan is optional.** Use a plan you already have, an API key, or a free model running on your own PC.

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
