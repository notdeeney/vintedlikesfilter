# Vinted Likes Filter

A lightweight browser extension that hides or fades Vinted listings outside your chosen range of likes (favourites), so you can focus on the items people actually want.

## Features

- **Custom like range** – set a minimum number of likes, and optionally a maximum
- **Quick presets** – 0 / 5 / 10 / 25 likes with one click
- **Hide or fade** – remove filtered items, or just fade them out
- **Counter on the icon** – see how many items are filtered on the current page
- **Instant filtering** – works in real time while you search and scroll, and keeps loading new items when the view gets cleared
- **On/off toggle** – pause filtering without losing your settings
- **Works on every Vinted site** – all regional domains, in any language
- **Private** – runs entirely in your browser; no data collection, tracking or external servers

## Installation

**From the Chrome Web Store:** [Vinted Likes Filter](https://chromewebstore.google.com/detail/vinted-likes-filter/oejklehklppfbncoacdhnpplfmjbddac) – also works in Edge, Brave, Opera and Vivaldi.

**From source (Chrome, Edge, Brave, Opera, Vivaldi):**

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the repository folder.

## How it works

The content script finds the product cards in the Vinted grid (`[data-testid="grid-item"]`), reads each card's favourite button (`[data-testid$="--favourite"]`) and hides or fades the cards outside the chosen range. Seller showcase rows and banners are left untouched. Settings are stored with `chrome.storage.sync`; a small background worker only updates the toolbar badge.

| File | Purpose |
| --- | --- |
| `manifest.json` | Extension manifest (Manifest V3) |
| `content.js` | Filtering logic on Vinted pages |
| `background.js` | Toolbar badge with the filtered count |
| `popup.html` / `popup.js` | Settings popup |
| `changelog.txt` / `changelogdev.txt` | User-facing and technical changelogs |

## Changelog

See [`changelog.txt`](changelog.txt) for what's new, or [`changelogdev.txt`](changelogdev.txt) for technical details. Each release is also tagged in this repository.

## Disclaimer

Vinted Likes Filter is an independent project and is not affiliated with, endorsed by or sponsored by Vinted.

## License

© 2026 Deeney. All rights reserved. The source code is published for transparency; it may not be copied, modified or redistributed without permission.
