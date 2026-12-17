# Changelog

## 2026-12-18 — Push rule

- `SPEC.md` working rules: every commit is now pushed right away (after build + browser check for app changes). Data-layer changes still wait for a fresh iPhone backup; one-time GitHub settings still need a yes.
- Commits use the GitHub account, not the LiU address.

## 2026-12-18 — Spec

- Added `SPEC.md`: goals, fixed setup, game rules (6 difficulties, Paper/Standard modes), statistics, Learn tab, screens, data model, backup format and delivery stages (Play → Settings & backup → Statistics → Learn → later ideas).
- Added `.gitignore` that keeps personal files (`*.xlsx`, `*.csv`, `*.backup.json`, `backups/`) out of the repo from day one.
