# MuteBot

**Mute the internet. See the content, skip the opinions.**

MuteBot is a free Chrome extension that hides comments, replies and like/view counts across social media, so you can watch, read and scroll without absorbing thousands of strangers' opinions.

Free forever. No ads. No tracking. No account.

<p align="center"><img src="docs/popup.png" width="320" alt="MuteBot popup"></p>

## What it does

| Switch | What happens |
|---|---|
| Comments & replies | Hides comment sections and reply threads. The post itself stays. |
| Likes, views & counts | Hides like, view, repost and subscriber numbers, so you judge things yourself. |
| Bot filter | When comments are on, hides replies from accounts with no profile picture. |
| Per-site switches | Turn MuteBot on or off for each site. |

The icon badge shows how many comments were muted on the page you are on.

## Where it works

| Site | Status |
|---|---|
| Threads | Tested |
| Instagram | Tested |
| YouTube | Tested |
| X / Twitter | Built, needs a signed-in test |
| Facebook, TikTok, Reddit, LinkedIn | Beta |

Social sites change their pages often, so rules get updated over time.

## Privacy

MuteBot runs entirely inside your browser. It does not collect, store or send any data. The only permission it asks for is `storage`, to remember your switches. It only runs on the sites listed above.

## Install (developer mode, before the Chrome Web Store listing)

1. Download or clone this folder.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the `MuteBot` folder.
5. Pin MuteBot from the puzzle-piece menu.

## How it works

Each site has a small rule set in `content.js`: plain CSS selectors for stable parts of the page, plus a `mark()` function that tags trickier elements (for example, every list item after the main post on a Threads post page). One stylesheet decides what is hidden from your switches, so changes apply instantly with no reload.

## Built by

[AuraBot](https://aurabotofficial.com). Your internet. Your rules.
