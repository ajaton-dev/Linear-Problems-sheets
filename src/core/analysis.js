(function () {
  "use strict";
  var App = (window.App = window.App || {});
  App.core = App.core || {};

  function analyze(problem, tableau, forced) {
    if (!problem || !tableau) return null;
    var Fraction = App.core.Fraction;
    var columns = tableau.cols;
    var nonBasic = [];
    for (var index = 0; index < columns.length; index++) {
      if (tableau.basis.indexOf(columns[index].key) === -1)
        nonBasic.push(index);
    }
    var optimal = App.core.simplex.tableauOptimal(problem, tableau);
    var infeasibleBasis = tableau.b.some(function (value) {
      return value && value.lt(Fraction.zero());
    });
    var unbounded = false;
    nonBasic.forEach(function (column) {
      if (!tableau.cjz[column] || !tableau.cjz[column].isPos()) return;
      var hasPositive = false;
      for (var row = 0; row < problem.m; row++) {
        if (tableau.A[row][column] && tableau.A[row][column].isPos()) {
          hasPositive = true;
          break;
        }
      }
      if (!hasPositive) unbounded = true;
    });
    var multipleOptima = false;
    if (optimal && tableau.phase !== "1") {
      nonBasic.forEach(function (column) {
        if (tableau.cjz[column] && tableau.cjz[column].isZero()) {
          multipleOptima = true;
        }
      });
    }
    var phaseOne = tableau.phase === "1";
    var infeasible =
      phaseOne && optimal && tableau.zval && !tableau.zval.isZero();
    var phaseOneFeasible =
      phaseOne && optimal && tableau.zval && tableau.zval.isZero();
    var artificialBasic = phaseOneFeasible
      ? tableau.basis.filter(function (key) {
          var column = columns.find(function (item) {
            return item.key === key;
          });
          return column && column.type === "a";
        })
      : [];
    var degenerate = tableau.b.some(function (value) {
      return value && value.isZero();
    });
    var choice = App.core.simplex.computeStandardChoice(problem, tableau);
    degenerate = degenerate || choice.ratioTie;
    if (!forced && !optimal && !unbounded && !infeasibleBasis) return null;

    var solution = new Array(problem.n).fill(Fraction.zero());
    for (var rowIndex = 0; rowIndex < problem.m; rowIndex++) {
      var basicColumn = columns.findIndex(function (column) {
        return column.key === tableau.basis[rowIndex];
      });
      if (basicColumn >= 0 && columns[basicColumn].type === "x") {
        var variableIndex = parseInt(columns[basicColumn].key.slice(1), 10) - 1;
        if (variableIndex >= 0 && variableIndex < problem.n) {
          solution[variableIndex] = tableau.b[rowIndex];
        }
      }
    }
    var objective = tableau.zval;
    if (!objective) {
      objective = Fraction.zero();
      var costs = App.core.simplex.getCjFractions(tableau.cj);
      for (index = 0; index < columns.length; index++) {
        if (columns[index].type === "x") {
          var xIndex = parseInt(columns[index].key.slice(1), 10) - 1;
          objective = objective.add(costs[index].mul(solution[xIndex]));
        }
      }
    }
    return {
      status: infeasibleBasis
        ? "Infeasible basis (wrong leaving row)"
        : infeasible
          ? "INFEASIBLE"
          : unbounded
            ? "Unbounded"
            : phaseOneFeasible
              ? "Phase 1 feasible (w = 0)"
              : optimal
                ? "Optimal tableau"
                : "Not yet optimal",
      phaseOne: phaseOne,
      infeasible: !!infeasible,
      infeasibleBasis: infeasibleBasis,
      unbounded: unbounded,
      optimal: optimal,
      phaseOneFeasible: !!phaseOneFeasible,
      artificialBasic: artificialBasic,
      multipleOptima: multipleOptima,
      degenerate: degenerate,
      ratioTie: choice.ratioTie,
      solution: solution.map(function (value) {
        return value.toString();
      }),
      objective: objective.toString(),
      objectiveLabel: phaseOne ? "w" : "z",
    };
  }

  function compareAndMark(current, expected, previous) {
    var checked = 0;
    var wrong = 0;
    var cells = [];
    function normalizeBasisLabel(value) {
      var match = String(value || "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "")
        .match(/^([xsea])_?(\d+)$/);
      return match ? match[1] + parseInt(match[2], 10) : "";
    }
    function compare(role, row, col, actual, target, label) {
      if (!actual || actual.empty) return;
      checked++;
      var ok = !!actual.frac && actual.frac.eq(target);
      if (!ok) wrong++;
      cells.push({
        role: role,
        row: row,
        col: col,
        ok: ok,
        expected: target.toString(),
      });
    }
    function compareText(row, actual, target) {
      if (!String(actual || "").trim()) return;
      checked++;
      var ok = normalizeBasisLabel(actual) === target;
      if (!ok) wrong++;
      cells.push({
        role: "basis",
        row: row,
        col: null,
        ok: ok,
        expected: target,
      });
    }

    for (var rowIndex = 0; rowIndex < expected.basis.length; rowIndex++) {
      compareText(
        rowIndex,
        current.inputs.basis[rowIndex],
        expected.basis[rowIndex],
      );
      compare(
        "cb",
        rowIndex,
        null,
        current.inputs.cb[rowIndex],
        expected.cb[rowIndex],
      );
      compare(
        "b",
        rowIndex,
        null,
        current.inputs.b[rowIndex],
        expected.b[rowIndex],
      );
      for (var colIndex = 0; colIndex < expected.cols.length; colIndex++) {
        compare(
          "a",
          rowIndex,
          colIndex,
          current.inputs.A[rowIndex][colIndex],
          expected.A[rowIndex][colIndex],
        );
      }
    }
    compare("zval", null, null, current.inputs.zval, expected.zval);
    for (colIndex = 0; colIndex < expected.cols.length; colIndex++) {
      compare(
        "zj",
        null,
        colIndex,
        current.inputs.zj[colIndex],
        expected.zj[colIndex],
      );
      compare(
        "cjz",
        null,
        colIndex,
        current.inputs.cjz[colIndex],
        expected.cjz[colIndex],
      );
    }

    if (previous && expected.enterCol != null) {
      for (rowIndex = 0; rowIndex < expected.basis.length; rowIndex++) {
        var actualRatio = previous.inputs.ratio[rowIndex];
        if (!actualRatio || actualRatio.empty) continue;
        checked++;
        var pivotColumn = previous.A[rowIndex][expected.enterCol];
        var rhs = previous.b[rowIndex];
        var expectedRatio =
          pivotColumn && pivotColumn.isPos() && rhs
            ? rhs.div(pivotColumn)
            : null;
        var marker = String(actualRatio.raw || "")
          .trim()
          .toLowerCase();
        var ratioOk = expectedRatio
          ? !!actualRatio.frac && actualRatio.frac.eq(expectedRatio)
          : ["-", "—", "∞", "inf", "n/a"].indexOf(marker) !== -1;
        if (!ratioOk) wrong++;
        cells.push({
          role: "ratio",
          target: "previous",
          row: rowIndex,
          col: null,
          ok: ratioOk,
          expected: expectedRatio ? expectedRatio.toString() : "— (a_ie <= 0)",
        });
      }
    }
    return { checked: checked, wrong: wrong, cells: cells };
  }

  App.core.analysis = {
    analyze: analyze,
    compareAndMark: compareAndMark,
  };
})();
