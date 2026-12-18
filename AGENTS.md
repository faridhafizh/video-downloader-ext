# AGENTS.md — Operational Guide for AI Coding Agents

Pair document: `DESIGN.md` (the full engineering standard). This file is the
short, actionable summary. When the two disagree, `DESIGN.md` §0 priority
rules apply: user task instructions > established repo conventions >
`AGENTS.md` / `DESIGN.md` > model defaults.

## Project Snapshot

Blob Video Downloader — a Manifest V3 Chrome/Edge extension (TypeScript +
Preact + Vite + Tailwind, shadcn/ui-style dark tokens) that sniffs and
downloads MP4/WebM/HLS streams from the current page.

## Architecture (do not collapse these layers)

```
src/app/popup/          UI only (Preact). No playlist/crypto logic here.
src/background/         MV3 service worker: network sniffing, badge, messages.
src/features/
  detection/            Pure-ish detection: classifier use + per-tab store.
  download/             HLS parser (pure), AES crypto, HLS downloader core.
  history/              Download-history store.
  settings/             Settings defaults, validation, persistence.
src/lib/                The ONLY layer touching chrome.* APIs
                        (storage, downloads, messaging).
src/shared/             Types, constants, pure utils, UI primitives.
public/manifest.json    MV3 manifest copied verbatim into dist/.
scripts/resize_icon.py  Icon generation (typed, pathlib, no auto pip install).
tests/unit/             Vitest unit + component tests (mirror src/).
```

Layering rule (DESIGN §6): `app/background -> features -> lib`, and `core`
logic in `features/download` must not import `chrome.*` — inject
dependencies (`fetchFn`, `saveFile`) instead.

## Hard Rules

- TypeScript `strict: true`. No `any`; use `unknown` + narrowing.
- English identifiers/comments/docs. Functions start with verbs, booleans
  use `is_`/`has_`/`can_` prefixes (`isCancelled` in TS camelCase).
- `const` by default, `===`, `async/await`, explicit return types on
  exported functions.
- Never swallow errors (`catch {}`). Log via `console.warn`/`console.error`
  only (no `console.log` debug leftovers); never log secrets or full URLs
  with tokens.
- No secret, token, or absolute user path in code or git history.
- Render user/page-controlled strings as text (`textContent`/Preact escaped
  children), never via raw HTML injection.
- `scrapeVideosFromDOM` must stay self-contained: it is serialized into the
  page by `chrome.scripting.executeScript`.

## Quality Gates (DESIGN §8) — run before calling work done

```bash
npm run format:check   # prettier
npm run lint           # eslint (type-checked, zero errors)
npm run typecheck      # tsc --noEmit
npm test               # vitest
npm run build          # production extension in dist/
python -m ruff check scripts/   # if ruff is installed
```

Bug fixes require a regression test named for the behavior
(`test_<unit>_<scenario>` spirit; Vitest `it("...")` descriptions).

## Git

- Conventional Commits, English, imperative, subject ≤ 72 chars.
- Atomic commits (one logical change). Never commit `node_modules/`,
  `dist/`, `.env`, or generated icons without intent.
- Branches: kebab-case (`feat/...`, `fix/...`, `refactor/...`).

## Definition of Done

Structure/naming per `DESIGN.md` · all quality gates green (or limits
reported honestly) · no placeholder/dead/debug code · README/settings/docs
updated when behavior changes · deviations stated explicitly.
