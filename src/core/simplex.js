(function () {
  "use strict";
  var App = window.App = window.App || {};
  App.core = App.core || {};

  function computeStandardChoice(problem, tableau) {
    var columns = tableau.cols;
    var nonBasic = [];
    for (var columnIndex = 0; columnIndex < columns.length; columnIndex++) {
      if (tableau.basis.indexOf(columns[columnIndex].key) === -1) {
        nonBasic.push(columnIndex);
      }
    }

    var maximum = null;
    var enteringSet = [];
    nonBasic.forEach(function (index) {
      var reducedCost = tableau.cjz[index];
      if (!reducedCost || !reducedCost.isPos()) return;
      if (maximum === null || reducedCost.gt(maximum)) {
        maximum = reducedCost;
        enteringSet = [index];
      } else if (reducedCost.eq(maximum)) {
        enteringSet.push(index);
      }
    });
    if (!enteringSet.length) {
      return { enteringSet: [], leavingSet: [], entering: null, ratioTie: false };
    }

    var entering = enteringSet[0];
    var minRatio = null;
    var leavingSet = [];
    for (var rowIndex = 0; rowIndex < problem.m; rowIndex++) {
      var coefficient = tableau.A[rowIndex][entering];
      var rhs = tableau.b[rowIndex];
      if (!coefficient || !rhs || !coefficient.isPos()) continue;
      var ratio = rhs.div(coefficient);
      if (minRatio === null || ratio.lt(minRatio)) {
        minRatio = ratio;
        leavingSet = [rowIndex];
      } else if (ratio.eq(minRatio)) {
        leavingSet.push(rowIndex);
      }
    }
    return {
      enteringSet: enteringSet,
      leavingSet: leavingSet,
      entering: entering,
      ratioTie: leavingSet.length > 1,
    };
  }

  function getCjFractions(values) {
    return values.map(function (value) {
      return App.core.Fraction.parse(value);
    });
  }

  function buildExpectedNext(problem, previous, currentBasis, cjValues, activeColumns) {
    var Fraction = App.core.Fraction;
    var columns = activeColumns;
    var rowCount = problem.m;
    var columnCount = columns.length;
    var changedRows = [];
    for (var rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      if (currentBasis[rowIndex] && currentBasis[rowIndex] !== previous.basis[rowIndex]) {
        changedRows.push(rowIndex);
      }
    }
    if (changedRows.length !== 1) {
      return { error: "Set basis labels so exactly one row changes from the previous tableau." };
    }

    var leavingRow = changedRows[0];
    var enteringKey = currentBasis[leavingRow];
    var enteringColumn = columns.findIndex(function (column) {
      return column.key === enteringKey;
    });
    if (enteringColumn === -1) {
      return { error: "The new basic variable label is invalid. Use x, s, e or a labels." };
    }
    for (rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      if (rowIndex !== leavingRow && previous.basis[rowIndex] === enteringKey) {
        return {
          error: "Basic variable " + enteringKey + " is already basic in another row of the previous tableau.",
        };
      }
    }
    var pivot = previous.A[leavingRow][enteringColumn];
    if (!pivot || pivot.isZero()) {
      return { error: "Pivot element is zero, so this pivot is invalid." };
    }

    var basis = previous.basis.slice();
    basis[leavingRow] = enteringKey;
    var pivotRow = [];
    for (var column = 0; column < columnCount; column++) {
      pivotRow.push(previous.A[leavingRow][column].div(pivot));
    }
    var pivotRhs = previous.b[leavingRow].div(pivot);
    var matrix = [];
    var rhsValues = [];
    for (rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      if (rowIndex === leavingRow) {
        matrix.push(pivotRow.slice());
        rhsValues.push(pivotRhs);
      } else {
        var factor = previous.A[rowIndex][enteringColumn];
        var nextRow = [];
        for (column = 0; column < columnCount; column++) {
          nextRow.push(previous.A[rowIndex][column].sub(factor.mul(pivotRow[column])));
        }
        matrix.push(nextRow);
        rhsValues.push(previous.b[rowIndex].sub(factor.mul(pivotRhs)));
      }
    }

    var costs = getCjFractions(cjValues);
    var cb = basis.map(function (key) {
      var index = columns.findIndex(function (item) { return item.key === key; });
      return costs[index] || Fraction.zero();
    });
    var zj = [];
    for (column = 0; column < columnCount; column++) {
      var sum = Fraction.zero();
      for (rowIndex = 0; rowIndex < rowCount; rowIndex++) {
        sum = sum.add(cb[rowIndex].mul(matrix[rowIndex][column]));
      }
      zj.push(sum);
    }
    var zval = Fraction.zero();
    for (rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      zval = zval.add(cb[rowIndex].mul(rhsValues[rowIndex]));
    }
    var cjz = costs.map(function (cost, index) {
      return cost.sub(zj[index]);
    });

    var softNotes = [];
    var standard = computeStandardChoice(problem, previous);
    if (pivot.lt(Fraction.zero())) {
      softNotes.push("Soft note: negative pivot, b will go negative.");
    }
    if (standard.enteringSet.length && standard.enteringSet.indexOf(enteringColumn) === -1) {
      softNotes.push("Soft note: entering variable is not from the largest c_j - z_j set (ties are valid).");
    }
    var minRatio = null;
    var leavingRows = [];
    for (rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      var ratioPivot = previous.A[rowIndex][enteringColumn];
      if (!ratioPivot || !ratioPivot.isPos()) continue;
      var ratio = previous.b[rowIndex].div(ratioPivot);
      if (minRatio === null || ratio.lt(minRatio)) {
        minRatio = ratio;
        leavingRows = [rowIndex];
      } else if (ratio.eq(minRatio)) {
        leavingRows.push(rowIndex);
      }
    }
    if (leavingRows.indexOf(leavingRow) === -1) {
      softNotes.push("Soft note: leaving row is not from the minimum ratio set for the chosen entering variable (ties are valid).");
    }
    return {
      phase: previous.phase,
      cols: columns,
      cj: cjValues,
      basis: basis,
      cb: cb,
      A: matrix,
      b: rhsValues,
      zj: zj,
      cjz: cjz,
      zval: zval,
      enterCol: enteringColumn,
      soft: softNotes.join(" "),
    };
  }

  function tableauOptimal(_problem, tableau) {
    return (
      tableau.cols.length === tableau.cjz.length &&
      tableau.cjz.every(function (value) {
        return value && !value.isPos();
      })
    );
  }

  App.core.simplex = {
    computeStandardChoice: computeStandardChoice,
    buildExpectedNext: buildExpectedNext,
    tableauOptimal: tableauOptimal,
    getCjFractions: getCjFractions,
  };
})();
