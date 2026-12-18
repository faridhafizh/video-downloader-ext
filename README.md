<div align="center">

<img src="./icon.svg" width="112" height="112" alt="Blob Video Downloader logo" />

# Blob Video Downloader

**Sniff, select, and download video streams (HLS, MP4, WebM) locally — no servers, no uploads.**

![Version](https://img.shields.io/badge/version-2.0.0-6366f1?style=for-the-badge)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-a855f7?style=for-the-badge&logo=googlechrome&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=for-the-badge&logo=typescript&logoColor=white)
![Preact](https://img.shields.io/badge/Preact-10-673ab7?style=for-the-badge&logo=preact&logoColor=white)

</div>

## Features

- **Hybrid detection** — network sniffing via `webRequest` plus DOM scraping of the active tab (including iframes), merged and de-duplicated per tab with a live toolbar badge.
- **Native HLS downloader** — parses master/media playlists, downloads segments with bounded concurrency, retries with exponential backoff, decrypts AES-128 via WebCrypto, and merges everything into a single `.ts` file.
- **HLS quality picker** — expand any HLS card to choose a resolution/bitrate variant, or leave it on Auto.
- **Multi-select batch download** — tick several streams and download them in sequence.
- **History panel** — completed/failed/cancelled downloads with file size and one-click re-download.
- **Settings tab** — concurrency, retries, default quality, save-as dialog, badge toggle, auto-clear on navigation, history limit. Everything persists in `chrome.storage.local`.
- **Private by design** — 100% client-side. Nothing is uploaded anywhere.

> DASH (`.mpd`) streams are detected and listed, but cannot be downloaded yet — the UI labels them instead of saving an unplayable manifest.

## Install (developer mode)

Requires Node.js ≥ 18 and [pnpm](https://pnpm.io/) (pinned via `packageManager` in `package.json`).

```bash
git clone https://github.com/faridhafizh/video-downloader-ext.git
cd video-downloader-ext
pnpm install
pnpm build
```

Then in Chrome/Edge/Brave:

1. Open `chrome://extensions/` (Edge: `edge://extensions/`).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the **`dist/`** folder.
4. Pin **Blob Video Downloader** to the toolbar.

## Usage

1. Open a page containing a video and play it briefly.
2. Click the extension icon — detected streams appear in the **Detected** tab.
3. (HLS only) Expand **Quality** to pick a variant, or keep **Auto**.
4. Click **Download**, or tick several items and use **Download selected**.
5. Previous downloads live in the **History** tab; preferences live in **Settings**.

## Development

```bash
pnpm dev          # Vite dev server (UI preview; chrome.* APIs are inert)
pnpm build        # typecheck + production build into dist/
pnpm lint         # ESLint, type-checked
pnpm typecheck    # tsc --noEmit (strict)
pnpm test         # Vitest unit + component tests
pnpm format       # Prettier (write) — format:check verifies
python scripts/resize_icon.py   # regenerate public/icons/*.png (needs the `script` extra)
```

Quality gates (formatting, lint, types, tests) must pass before merging; see `AGENTS.md` and `DESIGN.md`.

## Architecture

```
popup.html -> src/app/popup/        Preact UI (Detected / History / Settings)
           -> src/background/       MV3 service worker: sniffing, badge, messages
src/features/detection/             URL classifier + per-tab detected-video store
src/features/download/              Pure HLS parser, AES-128 crypto, downloader core
src/features/history/               Download-history store
src/features/settings/              Settings defaults + validation + persistence
src/lib/                            The only chrome.* touchpoints (storage/downloads/messages)
src/shared/                         Types, constants, pure utils, UI primitives
public/manifest.json                MV3 manifest (copied into dist/)
tests/unit/                         Vitest tests mirroring src/
```

Flow: the service worker intercepts media requests and the popup scrapes the DOM; both feed a per-tab list in `chrome.storage.local`. Downloads run locally — direct files via `chrome.downloads`, HLS via the downloader core (fetch → optional decrypt → merge → `chrome.downloads`).

Decisions and trade-offs are recorded in [`docs/adr/`](docs/adr/). Engineering standards live in [`DESIGN.md`](DESIGN.md); the agent/maintainer checklist is [`AGENTS.md`](AGENTS.md). Changes are tracked in [`CHANGELOG.md`](CHANGELOG.md).

## Project structure

```text
blob-video-downloader/
├── public/                 manifest.json, icons/
├── src/
│   ├── app/popup/          UI: App, Header, VideoCard, HistoryPanel, SettingsPanel
│   ├── background/         service-worker.ts, dom-scraper.ts
│   ├── features/           detection/, download/, history/, settings/
│   ├── lib/                chrome-storage.ts, downloads.ts, messaging.ts
│   └── shared/             types.ts, constants.ts, utils/, ui/
├── scripts/resize_icon.py  Icon generator (typed Python, pathlib)
├── tests/unit/             *.test.ts(x)
├── docs/adr/               Architecture decision records
├── popup.html              Vite popup entry
├── manifest source: public/manifest.json
└── package.json            Scripts: build / lint / typecheck / test / format
```

## License

MIT — see the repository. Contributions welcome; please keep commits Conventional (`feat:`, `fix:`, `refactor:` …) and gates green.
