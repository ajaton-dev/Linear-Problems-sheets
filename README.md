# SimplexSheet

Blank-tableau worksheets for practicing the simplex method, so you spend your time solving, not drawing tables.

> Status: early development. Built for the *Techniques d'optimisation* TD exercises.

## What it does

- You enter a maximisation LP with `≤`, `≥`, or `=` constraints.
- Negative right-hand sides are normalized and shown in the preview.
- Problems needing artificial variables start in Phase 1; feasible problems can continue to Phase 2.
- You fill in the following tableaux yourself, in one of two layouts (Style A or Style B).
- Optional helpers: check your work, reveal a tableau, load preset exercises, highlight the pivot hint.

Exact fractions are used for all checking (no floating-point errors).

## Scope

In: Max problems, `≤` / `≥` / `=` constraints, `x ≥ 0`, standard and two-phase simplex.
Out for now: Min problems and Big M.

## Run it

No install or local server is needed. Open [`src/index.html`](src/index.html)
directly in a browser (`file://`). VS Code Live Server is optional during
development.

Run the exact-arithmetic core and preset tests with
`node --test tests/core.test.js`.

## Project layout

```
src/index.html             page structure and ordered classic scripts
src/style.css              styling
src/state.js               shared application state and hooks
src/data/presets.js        sample problems
src/storage.js             versioned localStorage wrapper
src/core/                  exact fractions, problem building, simplex phases and analysis
src/ui/                    form, tableau, checking and result rendering
src/main.js                event wiring, startup and saved-session restoration
tests/core.test.js         exact-arithmetic and preset tests
```

Classic scripts load in dependency order: state, presets, storage, core
(`fraction`, `problem`, `simplex`, `phases`, `analysis`), UI (`dom`,
`tableau-parse`, `form`, `tableau-render`, `check`, `result-panel`), then
`main.js`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). New to Git? Read [GIT_GUIDE.md](GIT_GUIDE.md).

## License

MIT, see [LICENSE](LICENSE).
