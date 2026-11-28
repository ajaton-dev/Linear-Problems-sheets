(function () {
  "use strict";
  var App = window.App = window.App || {};
  App.core = App.core || {};

  function phaseOneModel(problem) {
    return {
      phase: "1",
      cols: problem.cols,
      cj: problem.cols.map(function (column) {
        return column.type === "a" ? "-1" : "0";
      }),
    };
  }

  function buildInitialTableau(problem, model) {
    var Fraction = App.core.Fraction;
    var columns = model.cols;
    var costs = App.core.simplex.getCjFractions(model.cj);
    var basis = problem.relations.map(function (relation, index) {
      return relation === "<=" ? "s" + (index + 1) : "a" + (index + 1);
    });
    var matrix = problem.A.map(function (row, rowIndex) {
      return columns.map(function (column) {
        var index = parseInt(column.key.slice(1), 10) - 1;
        if (column.type === "x") return Fraction.parse(row[index]);
        if (column.type === "s") {
          return new Fraction(column.key === "s" + (rowIndex + 1) ? 1n : 0n, 1n);
        }
        if (column.type === "e") {
          return new Fraction(column.key === "e" + (rowIndex + 1) ? -1n : 0n, 1n);
        }
        return new Fraction(column.key === "a" + (rowIndex + 1) ? 1n : 0n, 1n);
      });
    });
    var rhs = problem.b.map(function (value) {
      return Fraction.parse(value);
    });
    var cb = basis.map(function (key) {
      var index = columns.findIndex(function (column) {
        return column.key === key;
      });
      return costs[index] || Fraction.zero();
    });
    var zj = columns.map(function (_column, columnIndex) {
      return cb.reduce(function (sum, cost, rowIndex) {
        return sum.add(cost.mul(matrix[rowIndex][columnIndex]));
      }, Fraction.zero());
    });
    var zval = cb.reduce(function (sum, cost, index) {
      return sum.add(cost.mul(rhs[index]));
    }, Fraction.zero());
    return {
      phase: model.phase,
      cols: columns,
      cj: model.cj,
      basis: basis,
      cb: cb,
      A: matrix,
      b: rhs,
      zj: zj,
      cjz: costs.map(function (cost, index) {
        return cost.sub(zj[index]);
      }),
      zval: zval,
    };
  }

  function buildPhase2(problem, tableau) {
    var Fraction = App.core.Fraction;
    if (!tableau || tableau.phase !== "1" || !App.core.simplex.tableauOptimal(problem, tableau)) {
      return { error: "Complete an optimal Phase 1 tableau first." };
    }
    if (!tableau.zval || !tableau.zval.isZero()) {
      return { error: "Phase 1 is infeasible." };
    }
    var artificialBasic = tableau.basis.filter(function (key) {
      var index = tableau.cols.findIndex(function (column) {
        return column.key === key;
      });
      return index >= 0 && tableau.cols[index].type === "a";
    });
    if (artificialBasic.length) {
      return { error: "Artificial variables remain basic at zero." };
    }

    var columns = tableau.cols.filter(function (column) {
      return column.type !== "a";
    });
    var costs = columns.map(function (column) {
      var index = problem.cols.findIndex(function (item) {
        return item.key === column.key;
      });
      return problem.cj[index];
    });
    var initial = {
      phase: "2",
      cols: columns,
      cj: costs,
      basis: tableau.basis.slice(),
      A: tableau.A.map(function (row) {
        return row.filter(function (_value, index) {
          return tableau.cols[index].type !== "a";
        });
      }),
      b: tableau.b.slice(),
    };
    var cb = initial.basis.map(function (key) {
      var index = columns.findIndex(function (column) {
        return column.key === key;
      });
      return Fraction.parse(costs[index]) || Fraction.zero();
    });
    var zj = columns.map(function (_column, columnIndex) {
      return cb.reduce(function (sum, cost, rowIndex) {
        return sum.add(cost.mul(initial.A[rowIndex][columnIndex]));
      }, Fraction.zero());
    });
    var zval = cb.reduce(function (sum, cost, rowIndex) {
      return sum.add(cost.mul(initial.b[rowIndex]));
    }, Fraction.zero());
    var costFractions = costs.map(function (value) {
      return Fraction.parse(value);
    });
    initial.cb = cb;
    initial.zj = zj;
    initial.cjz = costFractions.map(function (cost, index) {
      return cost.sub(zj[index]);
    });
    initial.zval = zval;

    return {
      model: { phase: "2", cols: columns, cj: costs },
      initial: initial,
      seed: {
        basis: initial.basis.slice(),
        A: initial.A.map(function (row) {
          return row.map(function (value) { return value.toString(); });
        }),
        b: initial.b.map(function (value) { return value.toString(); }),
      },
    };
  }

  App.core.phases = {
    phaseOneModel: phaseOneModel,
    buildInitialTableau: buildInitialTableau,
    buildPhase2: buildPhase2,
  };
})();
