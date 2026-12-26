# Roadmap & Upcoming Patches

Planned bug fixes, documentation updates, and features for **LinearProgrammingSheet**.

## 🐛 Bug Fixes (`fix`)
- [ ] **Phase 2 Initial Tableau:** Add the missing "Check answer" and "Reveal Tableau" buttons to the first tableau of Phase 2.
- [x] **[FIXED] "Compact" Table Style Layout:** Move the decision variables row ($x_1, x_2, \dots$) (the one between $C_B$ and $b$) up, and use the freed space to display the objective $x$ coefficients (matching the "Academic" style for better clarity).
- [ ] **Manually Removing First Generated Tableau:** Deleting the first generated tableau (via the "Generate first tableau" button and then clicking "Remove") prevents the user from using <ins>Check His Work</ins> or <ins>Reveal Tableau</ins>.
- [ ] **"Check my work" validates the previous tableau's Ratio column, not the current one's:** Clicking **Check my work** on Tableau *N* marks the Ratio cells of Tableau *N−1* (OK/ERR appears there), while the Ratio column of Tableau *N* itself is left unchecked. All other columns (basis, c<sub>B</sub>, A, b, z<sub>j</sub>, c<sub>j</sub> − z<sub>j</sub>) are checked correctly on the tableau the button belongs to.
  * **Symptom:** The user clicks the button on Tableau 2 and the red `ERR` shows up on Tableau 1's Ratio cell, which may be off-screen. Tableau 2's own Ratio entries are never validated until a Tableau 3 exists and is checked. The final tableau's Ratio can never be checked.
  * **Cause:** `compareAndMark()` in `src/core/analysis.js` deliberately emits ratio results with `target: "previous"`, because the ratio depends on the entering column, and that is only known from the basis change in the *current* tableau. `markResults()` in `src/ui/check.js` then routes those marks to `previousSection`.
  * **Possible fixes** *(to decide later)*:
    1. Also validate the current tableau's Ratio column using the standard pivot rule (largest c<sub>j</sub> − z<sub>j</sub>), keeping the existing previous-tableau check for the user's actual pivot path.
    2. Keep the current behavior, but add a clear message in the current tableau's note, e.g. *"Ratio errors found in Tableau N−1"*, and scroll to or highlight the affected cells.
    3. Let the user pick or confirm the entering column on the tableau itself, so its Ratio can be checked without waiting for the next tableau.
  * **Related:** The first tableau of each phase has no **Check my work** button (see the Phase 2 Initial Tableau item above), so its Ratio can only be checked from the following tableau.

## 📖 Documentation & UX (`doc`)
- [x] **Pivot Hint Disclaimer:** Add a clear warning/tooltip informing users that the "Pivot hint" highlights the standard textbook pivot rule and does not necessarily reflect their personal pivot path.
- [ ] **"Add Tableau" button UX change :** Change position of Add Tableau button at the end of the page so the user won't have to scroll up each time they want a new tableau.

## ♻️ Refactoring (`refactor`)
- [x] **[DONE] Refactor `script.js`:** Split the single `script.js` into ES modules without any behavior changes. This is necessary for future scalability and readability (<ins>**MANDATORY CHANGE**</ins>).

## ✨ New Features (`feat`)
- [ ] **Phase 1 Auxiliary Objective ($W$) Preview & Tableau Notation:**
  * **Preview Tab Display:** Explicitly display the Phase 1 auxiliary objective function being minimized ($\min W = \sum a_i$, or equivalently $\max (-W) = -\sum a_i$) in the preview tab alongside the normalized constraints *(exact UI/UX layout to be finalized later)*.
  * **Phase 1 Tableau Labels:** Update the Phase 1 tableau row labels to use $W_j$ and $C_j - W_j$ instead of $Z_j$ and $C_j - Z_j$, clearly distinguishing the Phase 1 auxiliary objective from the original Phase 2 objective ($Z$).
  * **Phase 2 Transition:** Automatically revert the labels back to $Z_j$ and $C_j - Z_j$ once Phase 1 finishes ($W = 0$) and the user transitions to Phase 2.

- [ ] **Standard Form Explanation:** Allow for an option to demonstrate how constraints were normalized. In addition, allow the user to see the added variables in the constraints, such as slack ($s_i$), surplus/excess ($e_i$), or artificial variables ($a_i$) (after adding the Big-M method feature).

- [ ] **Equivalent Values of $C_j - Z_j$ (Tie-Breaker):** Treat the case when there are 2 or more choices of pivots by following the **Greatest Improvement Rule (Largest Objective Change Tie-Breaker)**:

  When two or more entering variables $x_j$ have equal $C_j - Z_j$ values in the Simplex method:

  1. **Minimum Ratio for each tied column $j$:**

     $$\theta_j = \min_{a_{ij} > 0} \left( \frac{b_i}{a_{ij}} \right)$$

  2. **Total Objective Improvement for column $j$:**

     $$\Delta Z_j = |C_j - Z_j| \times \theta_j$$

  3. **Pivot Column Selection Rule** *(since $|C_j - Z_j|$ is equal for all tied columns)*:

     $$j^* = \arg\max_{j \in \{\text{tied}\}} \left( \theta_j \right) = \arg\max_{j \in \{\text{tied}\}} \left[ \min_{a_{ij} > 0} \left( \frac{b_i}{a_{ij}} \right) \right]$$

  * **Pivot Column:** $j^*$ *(the tied column with the **maximum** minimum-ratio $\theta_j$)*
  * **Pivot Row:** $i^*$ *(the row that produced $\theta_{j^*}$)*
  * **Pivot Element:** $a_{i^* j^*}$

- [ ] **Equivalent Values of Ratio (Degeneracy Tie-Breaker):** Treat the case when two or more rows produce the same minimum ratio $\theta_{\min}$ by following the **Minimum Row Coefficient Sum Rule**:

  When two or more leaving rows $i$ tie for the minimum ratio $\theta_{\min} = \min_{a_{ik} > 0} \left( \frac{b_i}{a_{ik}} \right)$ in pivot column $k$:

  1. **Sum of Coefficients for each tied row $i$:**

     $$S_i = \sum_{j=1}^{n} a_{ij}$$

     *(Sum all constraint coefficients $a_{ij}$ across row $i$, excluding the RHS $b_i$ and the ratio column)*.

  2. **Leaving Row Selection Rule:**

     $$i^* = \arg\min_{i \in \{\text{tied}\}} \left( S_i \right) = \arg\min_{i \in \{\text{tied}\}} \left( \sum_{j=1}^{n} a_{ij} \right)$$

  * **Pivot Column:** $k$ *(the selected entering variable column)*
  * **Pivot Row (Leaving Variable):** $i^*$ *(the tied row with the **minimum** sum of coefficients $S_i$)*
  * **Pivot Element:** $a_{i^* k}$

- [ ] **Big-M Method:** Add support for solving LP problems using the Big-M method alongside Two-Phase Simplex.
