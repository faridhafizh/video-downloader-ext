# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versioning follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- Package manager switched from npm to pnpm (`pnpm-lock.yaml` replaces
  `package-lock.json`; version pinned via `packageManager`).

## [2.0.0] - 2026-12-18

### Added

- Complete UI redesign: shadcn/ui-style dark theme built with Preact and
  Tailwind CSS design tokens.
- Detected / History / Settings tabs inside the popup.
- Multi-select with batch (sequential) downloading.
- HLS quality picker: load master-playlist variants and choose a
  resolution/bitrate per stream.
- Download history panel with status, file size, and re-download.
- Settings tab: concurrency, segment retries, default HLS quality,
  save-as dialog, toolbar badge, auto-clear on navigation, history limit.
- TypeScript `strict` codebase with ESLint (type-checked), Prettier,
  and Vitest unit/component tests.
- Exponential-backoff retries and per-request timeouts in the HLS downloader.

### Changed

- Rebuilt with Vite; `dist/` is the loadable unpacked extension.
- Background service worker, popup, and HLS engine were modularized into
  `src/background`, `src/app`, `src/features`, `src/lib`, and `src/shared`.
- DASH (.mpd) streams are detected but cannot be downloaded yet; the UI
  says so instead of saving an unplayable manifest.

### Removed

- Legacy single-file `popup.js` / `popup.css` / `background.js`.
- Automatic `pip install` of Pillow from the icon script (now declared in
  `pyproject.toml` under the `script` extra).

## [1.0.0]

- Initial Manifest V3 extension: network sniffing, DOM scraping, parallel
  HLS segment downloads with AES-128 decryption.
