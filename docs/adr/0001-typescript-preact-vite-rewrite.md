# ADR-0001: TypeScript + Preact + Vite rewrite with layered features

Status: Accepted | Date: 2026-12-18

## Context

The v1 extension was three single-purpose files (`popup.js` ~640 lines
including the HLS engine, `popup.css`, `background.js`) with no types, no
tests, and no linting. The maintainer wants a major UI redesign and a
codebase that other engineers can maintain, standardized per `DESIGN.md`.

## Decision

Rebuild as TypeScript (`strict: true`) with Vite, Preact + JSX, and Tailwind
CSS using shadcn/ui dark design tokens. Code is layered as
`app/background -> features -> lib (chrome.*) <- shared`, with pure logic
(classifier, HLS parser, filename/format utils) separated from I/O so it is
unit-testable. The popup gains Detected/History/Settings tabs, multi-select
batch download, and an HLS quality picker.

## Consequences

Positive: type-checked message/storage boundaries, reusable tested HLS
core, small Preact runtime (~3 KB) keeping the popup fast, and a `dist/`
folder that loads as an unpacked extension unchanged.

Negative/trade-offs: a build step is now required (no more opening raw
files); DASH remains detected-but-not-downloadable; HLS downloads still run
in the popup, so closing the popup pauses them (same limitation as v1).
