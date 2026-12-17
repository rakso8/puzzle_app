# Changelog

## 2026-12-18 — Visual design

- Added `design/mockups.html`: four style directions (A Paper, B Clear, C Graphite, D Mix) for every Stage 1 screen at iPhone size in light and dark, plus the wide PC layout. Sample data only.
- Picked **D · Mix**: graphite style with one orange accent, a fine-line board on a rounded card, warm paper background. Same-number highlight is a soft orange tint.
- `SPEC.md` §12 Visual design now describes it: colour tokens (light/dark), typography, board, cell states, components, spacing, motion.

## 2026-12-18 — Push rule

- `SPEC.md` working rules: every commit is now pushed right away (after build + browser check for app changes). Data-layer changes still wait for a fresh iPhone backup; one-time GitHub settings still need a yes.
- Commits use the GitHub account, not the LiU address.

## 2026-12-18 — Spec

- Added `SPEC.md`: goals, fixed setup, game rules (6 difficulties, Paper/Standard modes), statistics, Learn tab, screens, data model, backup format and delivery stages (Play → Settings & backup → Statistics → Learn → later ideas).
- Added `.gitignore` that keeps personal files (`*.xlsx`, `*.csv`, `*.backup.json`, `backups/`) out of the repo from day one.
