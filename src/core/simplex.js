(function () {
  "use strict";
  var App = (window.App = window.App || {});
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
      return {
        enteringSet: [],
        leavingSet: [],
        entering: null,
        ratioTie: false,
      };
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

  function buildExpectedNext(
    problem,
    previous,
    currentBasis,
    cjValues,
    activeColumns,
  ) {
    var Fraction = App.core.Fraction;
    var columns = activeColumns;
    var rowCount = problem.m;
    var columnCount = columns.length;
    var changedRows = [];
    for (var rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      if (
        currentBasis[rowIndex] &&
        currentBasis[rowIndex] !== previous.basis[rowIndex]
      ) {
        changedRows.push(rowIndex);
      }
    }
    if (changedRows.length !== 1) {
      return {
        error:
          "Set basis labels so exactly one row changes from the previous tableau.",
      };
    }

    var leavingRow = changedRows[0];
    var enteringKey = currentBasis[leavingRow];
    var enteringColumn = columns.findIndex(function (column) {
      return column.key === enteringKey;
    });
    if (enteringColumn === -1) {
      return {
        error:
          "The new basic variable label is invalid. Use x, s, e or a labels.",
      };
    }
    for (rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      if (rowIndex !== leavingRow && previous.basis[rowIndex] === enteringKey) {
        return {
          error:
            "Basic variable " +
            enteringKey +
            " is already basic in another row of the previous tableau.",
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
    var explanations = {
      current: { basis: [], cb: [], a: [], b: [], zj: [], cjz: [], zval: null },
      previous: { ratio: [] },
    };
    function explanation(
      title,
      operation,
      calculation,
      result,
      values,
      sources,
    ) {
      return {
        title: title,
        operation: operation,
        calculation: calculation,
        result: result,
        values: values,
        sources: sources,
      };
    }
    explanations.current.basis[leavingRow] = explanation(
      "Basis change",
      "The entering variable replaces the leaving basic variable in the pivot row.",
      previous.basis[leavingRow] +
        " → " +
        enteringKey +
        " (pivot element " +
        pivot.toString() +
        ")",
      enteringKey,
      [
        { label: "Leaving variable", value: previous.basis[leavingRow] },
        { label: "Entering variable", value: enteringKey },
        { label: "Pivot element", value: pivot.toString() },
      ],
      [
        { tableau: "previous", role: "basis", row: leavingRow },
        {
          tableau: "previous",
          role: "a",
          row: leavingRow,
          col: enteringColumn,
        },
      ],
    );
    for (var column = 0; column < columnCount; column++) {
      pivotRow.push(previous.A[leavingRow][column].div(pivot));
      var oldValue = previous.A[leavingRow][column];
      explanations.current.a[leavingRow] =
        explanations.current.a[leavingRow] || [];
      explanations.current.a[leavingRow][column] = explanation(
        "Pivot row",
        "Divide the previous pivot-row value by the pivot element.",
        oldValue.toString() +
          " ÷ " +
          pivot.toString() +
          " = " +
          pivotRow[column].toString(),
        pivotRow[column].toString(),
        [
          { label: "Previous cell", value: oldValue.toString() },
          { label: "Pivot element", value: pivot.toString() },
        ],
        [
          { tableau: "previous", role: "a", row: leavingRow, col: column },
          {
            tableau: "previous",
            role: "a",
            row: leavingRow,
            col: enteringColumn,
          },
        ],
      );
    }
    var pivotRhs = previous.b[leavingRow].div(pivot);
    explanations.current.b[leavingRow] = explanation(
      "Pivot-row RHS",
      "Divide the previous pivot-row RHS by the pivot element.",
      previous.b[leavingRow].toString() +
        " ÷ " +
        pivot.toString() +
        " = " +
        pivotRhs.toString(),
      pivotRhs.toString(),
      [
        { label: "Previous RHS", value: previous.b[leavingRow].toString() },
        { label: "Pivot element", value: pivot.toString() },
      ],
      [
        { tableau: "previous", role: "b", row: leavingRow },
        {
          tableau: "previous",
          role: "a",
          row: leavingRow,
          col: enteringColumn,
        },
      ],
    );
    var matrix = [];
    var rhsValues = [];
    for (rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      if (rowIndex === leavingRow) {
        matrix.push(pivotRow.slice());
        rhsValues.push(pivotRhs);
      } else {
        var factor = previous.A[rowIndex][enteringColumn];
        var nextRow = [];
        explanations.current.a[rowIndex] = [];
        for (column = 0; column < columnCount; column++) {
          nextRow.push(
            previous.A[rowIndex][column].sub(factor.mul(pivotRow[column])),
          );
          var oldConstraintValue = previous.A[rowIndex][column];
          explanations.current.a[rowIndex][column] = explanation(
            "Constraint row",
            "Subtract the entering-column factor times the corresponding new pivot-row value.",
            oldConstraintValue.toString() +
              " − (" +
              factor.toString() +
              " × " +
              pivotRow[column].toString() +
              ") = " +
              nextRow[column].toString(),
            nextRow[column].toString(),
            [
              { label: "Previous cell", value: oldConstraintValue.toString() },
              { label: "Entering-column factor", value: factor.toString() },
              {
                label: "New pivot-row value",
                value: pivotRow[column].toString(),
              },
            ],
            [
              { tableau: "previous", role: "a", row: rowIndex, col: column },
              {
                tableau: "previous",
                role: "a",
                row: rowIndex,
                col: enteringColumn,
              },
              { tableau: "current", role: "a", row: leavingRow, col: column },
            ],
          );
        }
        matrix.push(nextRow);
        rhsValues.push(previous.b[rowIndex].sub(factor.mul(pivotRhs)));
        explanations.current.b[rowIndex] = explanation(
          "Constraint-row RHS",
          "Subtract the entering-column factor times the new pivot-row RHS.",
          previous.b[rowIndex].toString() +
            " − (" +
            factor.toString() +
            " × " +
            pivotRhs.toString() +
            ") = " +
            rhsValues[rowIndex].toString(),
          rhsValues[rowIndex].toString(),
          [
            { label: "Previous RHS", value: previous.b[rowIndex].toString() },
            { label: "Entering-column factor", value: factor.toString() },
            { label: "New pivot-row RHS", value: pivotRhs.toString() },
          ],
          [
            { tableau: "previous", role: "b", row: rowIndex },
            {
              tableau: "previous",
              role: "a",
              row: rowIndex,
              col: enteringColumn,
            },
            { tableau: "current", role: "b", row: leavingRow },
          ],
        );
      }
    }

    var costs = getCjFractions(cjValues);
    var cb = basis.map(function (key) {
      var index = columns.findIndex(function (item) {
        return item.key === key;
      });
      return costs[index] || Fraction.zero();
    });
    for (rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      explanations.current.cb[rowIndex] = explanation(
        "Basic cost",
        "cB is the objective coefficient of the variable currently in the basis.",
        "cB(" + basis[rowIndex] + ") = " + cb[rowIndex].toString(),
        cb[rowIndex].toString(),
        [
          { label: "Basic variable", value: basis[rowIndex] },
          { label: "Objective coefficient", value: cb[rowIndex].toString() },
        ],
        [{ tableau: "current", role: "basis", row: rowIndex }],
      );
    }
    var zj = [];
    for (column = 0; column < columnCount; column++) {
      var sum = Fraction.zero();
      var zjTerms = [];
      var zjValues = [];
      var zjSources = [];
      for (rowIndex = 0; rowIndex < rowCount; rowIndex++) {
        sum = sum.add(cb[rowIndex].mul(matrix[rowIndex][column]));
        zjTerms.push(
          cb[rowIndex].toString() + " × " + matrix[rowIndex][column].toString(),
        );
        zjValues.push(
          {
            label: "cB for " + basis[rowIndex],
            value: cb[rowIndex].toString(),
          },
          {
            label: basis[rowIndex] + " row value",
            value: matrix[rowIndex][column].toString(),
          },
        );
        zjSources.push(
          { tableau: "current", role: "cb", row: rowIndex },
          { tableau: "current", role: "a", row: rowIndex, col: column },
        );
      }
      zj.push(sum);
      explanations.current.zj[column] = explanation(
        "Objective row (zj)",
        "Multiply each basic cost by its value in this column, then add the products.",
        zjTerms.join(" + ") + " = " + sum.toString(),
        sum.toString(),
        zjValues,
        zjSources,
      );
    }
    var zval = Fraction.zero();
    var zvalTerms = [];
    var zvalValues = [];
    var zvalSources = [];
    for (rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      zval = zval.add(cb[rowIndex].mul(rhsValues[rowIndex]));
      zvalTerms.push(
        cb[rowIndex].toString() + " × " + rhsValues[rowIndex].toString(),
      );
      zvalValues.push(
        { label: "cB for " + basis[rowIndex], value: cb[rowIndex].toString() },
        {
          label: basis[rowIndex] + " RHS",
          value: rhsValues[rowIndex].toString(),
        },
      );
      zvalSources.push(
        { tableau: "current", role: "cb", row: rowIndex },
        { tableau: "current", role: "b", row: rowIndex },
      );
    }
    explanations.current.zval = explanation(
      "Objective value (z)",
      "Multiply each basic cost by its RHS, then add the products.",
      zvalTerms.join(" + ") + " = " + zval.toString(),
      zval.toString(),
      zvalValues,
      zvalSources,
    );
    var cjz = costs.map(function (cost, index) {
      return cost.sub(zj[index]);
    });
    for (column = 0; column < columnCount; column++) {
      explanations.current.cjz[column] = explanation(
        "Reduced cost (cj − zj)",
        "Subtract zj from the objective coefficient cj.",
        costs[column].toString() +
          " − " +
          zj[column].toString() +
          " = " +
          cjz[column].toString(),
        cjz[column].toString(),
        [
          {
            label: "Objective coefficient (cj)",
            value: costs[column].toString(),
          },
          { label: "zj", value: zj[column].toString() },
        ],
        [{ tableau: "current", role: "zj", col: column }],
      );
    }
    for (rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      var ratioCoefficient = previous.A[rowIndex][enteringColumn];
      if (ratioCoefficient && ratioCoefficient.isPos()) {
        var ratioValue = previous.b[rowIndex].div(ratioCoefficient);
        explanations.previous.ratio[rowIndex] = explanation(
          "Ratio",
          "Divide this row's RHS by its positive coefficient in the entering column.",
          previous.b[rowIndex].toString() +
            " ÷ " +
            ratioCoefficient.toString() +
            " = " +
            ratioValue.toString(),
          ratioValue.toString(),
          [
            { label: "RHS", value: previous.b[rowIndex].toString() },
            {
              label: "Entering-column coefficient",
              value: ratioCoefficient.toString(),
            },
          ],
          [
            { tableau: "current", role: "b", row: rowIndex },
            {
              tableau: "current",
              role: "a",
              row: rowIndex,
              col: enteringColumn,
            },
          ],
        );
      } else {
        explanations.previous.ratio[rowIndex] = explanation(
          "Ratio",
          "A ratio is considered only when the entering-column coefficient is positive.",
          "No eligible ratio (entering-column coefficient " +
            (ratioCoefficient ? ratioCoefficient.toString() : "0") +
            ")",
          "—",
          [
            { label: "RHS", value: previous.b[rowIndex].toString() },
            {
              label: "Entering-column coefficient",
              value: ratioCoefficient ? ratioCoefficient.toString() : "0",
            },
          ],
          [
            { tableau: "current", role: "b", row: rowIndex },
            {
              tableau: "current",
              role: "a",
              row: rowIndex,
              col: enteringColumn,
            },
          ],
        );
      }
    }

    var softNotes = [];
    var standard = computeStandardChoice(problem, previous);
    if (pivot.lt(Fraction.zero())) {
      softNotes.push("Soft note: negative pivot, b will go negative.");
    }
    if (
      standard.enteringSet.length &&
      standard.enteringSet.indexOf(enteringColumn) === -1
    ) {
      softNotes.push(
        "Soft note: entering variable is not from the largest c_j - z_j set (ties are valid).",
      );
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
      softNotes.push(
        "Soft note: leaving row is not from the minimum ratio set for the chosen entering variable (ties are valid).",
      );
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
      explanations: explanations,
    };
  }

  function tableauOptimal(_problem, tableau) {
    return (
      tableau.cols.length === tableau.cjz.length &&
      tableau.b.length > 0 &&
      tableau.b.every(function (value) {
        return value && (value.isPos() || value.isZero());
      }) &&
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
