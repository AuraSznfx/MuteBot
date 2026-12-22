# MuteBot

**Mute the internet. See the content, skip the opinions.**

MuteBot is a free Chrome extension that hides comments, replies and like/view counts across social media, so you can watch, read and scroll without absorbing thousands of strangers' opinions.

Free forever. No ads. No tracking. No account.

**[Add MuteBot to Chrome](https://chromewebstore.google.com/detail/mutebot/begempkgjmhkmjachdkcpejfljdmcfij)** (Chrome Web Store)

<p align="center"><img src="docs/popup.png" width="300" alt="MuteBot popup"> &nbsp; <img src="docs/kids.png" width="300" alt="MuteBot Kids Mode"></p>

## What it does

| Switch | What happens |
|---|---|
| Comments & replies | Hides comment sections and reply threads. The post itself stays. |
| Likes, views & counts | Hides like, view, repost and subscriber numbers, so you judge things yourself. |
| Bot filter | When comments are on, hides replies from accounts with no profile picture. |
| No rabbit holes | YouTube with no Shorts, no suggested videos and autoplay off. |
| Bad-word filter | Swear words on the page turn into dots. |
| **Kids Mode** | Turns all of the above on and locks the settings behind a parent PIN. |
| Per-site switches | Turn MuteBot on or off for each site. |
| Mute comments on this site | Turn MuteBot on for any other website, with your permission, one site at a time. |
| Hide something on this page | Click anything you never want to see again. MuteBot remembers it for that site. |

The icon badge shows how many comments were muted on the page you are on.

## Where it works

| Site | Status |
|---|---|
| Threads | Tested |
| Instagram | Tested |
| YouTube | Tested |
| LinkedIn, Facebook, Reddit | Tested |
| Twitch, Kick, Pinterest, news sites, Medium, Substack | New in v0.2, beta |
| X / Twitter, TikTok | Beta |

Social sites change their pages often, so rules get updated over time.

## Privacy

MuteBot runs entirely inside your browser. It does not collect or send any data, and it has no analytics or ads. It saves your switches (and your parent PIN, only as a one-way hash) with Chrome's own extension storage. It runs only on the sites listed above and on sites you add yourself, each with your permission. Full policy: [PRIVACY.md](PRIVACY.md).

## Install

**[Get MuteBot on the Chrome Web Store](https://chromewebstore.google.com/detail/mutebot/begempkgjmhkmjachdkcpejfljdmcfij)**, click **Add to Chrome**, then pin it from the puzzle-piece menu.

### Developer mode (for testing changes)

1. Download or clone this folder.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the `MuteBot` folder.

## How it works

Each site has a small rule set in `content.js`: plain CSS selectors for stable parts of the page, plus a `mark()` function that tags trickier elements (for example, every list item after the main post on a Threads post page). One stylesheet decides what is hidden from your switches, so changes apply instantly with no reload.

## Built by

[AuraBot](https://aurabotofficial.com). Your internet. Your rules.
