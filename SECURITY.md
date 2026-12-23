# Security policy

## Report a vulnerability

Report security problems privately. Do not open a public issue, and do not post details on Discord, Telegram or X.

1. Open [Report a vulnerability](https://github.com/chsxthwik/ORBIX/security/advisories/new). Only the ORBIX maintainers can read the report.
2. If you cannot use GitHub, email the contact address in [LICENSE](LICENSE) with the subject "ORBIX security".

Include:

- What is affected: the ORBIX version, or the page address for the website.
- The steps to reproduce it, and what an attacker gains.
- Your Windows version, if the problem is in the app.

Remove API keys, tokens, passwords and private code from anything you send. If a key was exposed while you were testing, revoke it with its provider first.

## What happens next

We confirm that the report arrived, write again when the problem is confirmed, and once more when a fix ships. You are credited in the advisory if you want to be. Please give us a reasonable time to ship a fix before you publish details.

## Scope

ORBIX 5 is not released yet, so today only the website and this repository can be tested.

| In scope | Out of scope |
| --- | --- |
| The website, [orbix-agent.vercel.app](https://orbix-agent.vercel.app) | Model providers, MCP servers and other third-party services |
| This repository | Reports that need physical access to an unlocked PC |
| ORBIX 5, from the day it is released | Files offered as ORBIX that did not come from us |

## Testing rules

- Test only on your own PC, accounts and keys.
- Do not access, change or delete data that is not yours.
- Do not run denial-of-service tests, send spam or use social engineering.

Research that follows these rules is welcome.
