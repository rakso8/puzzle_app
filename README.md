# Sudoku

A personal, ad-free Sudoku app (PWA) for iPhone and Windows. Works offline; all data stays on the device.

Live: https://rakso8.github.io/sudoku_app/ (install it from Safari → Share → Add to Home Screen).

The design and rules live in [`SPEC.md`](SPEC.md); changes are listed in [`CHANGELOG.md`](CHANGELOG.md).

## Development

```
npm install
npm run dev        # local dev server
npm run build      # type-check + production build into dist/
npm run generate   # (re)fill the puzzle bank in src/puzzles/ (append-only)
npm run icons      # redraw the app icons in public/icons/
```
