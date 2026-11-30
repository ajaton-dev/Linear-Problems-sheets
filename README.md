# SimplexSheet

Blank-tableau worksheets for practicing the simplex method, so you spend your time solving, not drawing tables.

> Status: early development. Built for the *Optimization Techniques (equivalently PLD and OR)*  DW exercises.

## What it does

- You enter a maximisation LP with `≤`, `≥`, or `=` constraints.
- Negative right-hand sides are normalized and shown in the preview.
- Problems needing artificial variables start in Phase 1; feasible problems can continue to Phase 2.
- You fill in the following tableaux yourself, in one of two layouts:
  - **Compact (default):** Mirrors the systems of equations in matrix form Ax = b **[A | b]** variable names (x) serve as column headers, the body holds the constraint coefficients (A), and the right-hand side constants (b) sit in the rightmost column.
  - **Academic:** Follows the classic university class tableau format.
- Optional helpers: check your work, reveal a tableau, load preset exercises, highlight the pivot hint and cell changes explanations (by hovering on a cell to see answer details)

Exact fractions are used for all checking (no floating-point errors).

## Scope

In: Max problems, `≤` / `≥` / `=` constraints, `x ≥ 0`, standard and two-phase simplex.

Out for now: Minimization problems , Big M and Duality. 

(Check upcoming features and patches in [ROADMAP.md](https://github.com/ajaton-dev/Linear-Problems-sheets/blob/main/ROADMAP.md))

## Run it

No install or local server is needed. Open [`src/index.html`](src/index.html)
directly in a browser (`file://`). VS Code Live Server is optional during
development.

Run the exact-arithmetic core and preset tests with
`node --test tests/core.test.js`.
## Project Layout

```text
src/
├── index.html
├── style.css
├── main.js                    # App wiring + initialization
├── state.js                   # Single shared state object
├── storage.js                 # Safe localStorage wrapper for app state
│
├── core/                      # Pure logic (NO DOM, runs in Node)
│   ├── analysis.js            # Returns status: optimal / unbounded / multiple / degenerate
│   ├── fraction.js            # Exact fraction calculator (prevents rounding errors)
│   ├── phases.js              # Phase 1 → Phase 2 transition & infeasibility checks
│   ├── problem.js             # Builds/normalizes the LP, typed columns, and relations
│   └── simplex.js             # Pivot selection, expected next tableau, optimality checks
│
├── data/
│   └── presets.js             # Predefined LP presets for testing
│
└── ui/                        # DOM manipulation only
    ├── check.js               # Validates user answers & reveals correct tableaux
    ├── dom.js                 # Helpers (\$, esc, sb, cell builders, getInput)
    ├── form.js                # Builds LP input form, live preview, & initial tableau
    ├── result-panel.js        # Renders final solver analysis data
    ├── tableau-explanation.js # Hover tooltip showing how each tableau cell was calculated
    ├── tableau-parse.js       # Reads input cells from DOM & parses to solver model
    └── tableau-render.js      # Renders Simplex tableaux to the DOM
```

Classic scripts load in dependency order: state, presets, storage, core
(`fraction`, `problem`, `simplex`, `phases`, `analysis`), UI (`dom`,
`tableau-parse`, `form`, `tableau-render`, `check`, `result-panel`), then
`main.js`.

## Contributing

See [CONTRIBUTING.md](https://github.com/ajaton-dev/Linear-Problems-sheets/blob/main/CONTRIBUTING.md). New to Git? Read [GIT_GUIDE.md](https://github.com/ajaton-dev/Linear-Problems-sheets/blob/main/GIT_GUIDE.md).

## License

MIT, see [LICENSE](https://github.com/ajaton-dev/Linear-Problems-sheets/blob/main/LICENSE).
