(function () {
  "use strict";
  var App = (window.App = window.App || {});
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
          return new Fraction(
            column.key === "s" + (rowIndex + 1) ? 1n : 0n,
            1n,
          );
        }
        if (column.type === "e") {
          return new Fraction(
            column.key === "e" + (rowIndex + 1) ? -1n : 0n,
            1n,
          );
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
    if (
      !tableau ||
      tableau.phase !== "1" ||
      !App.core.simplex.tableauOptimal(problem, tableau)
    ) {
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
          return row.map(function (value) {
            return value.toString();
          });
        }),
        b: initial.b.map(function (value) {
          return value.toString();
        }),
      },
    };
  }

  function rebuildTableauChain(problem, entries) {
    if (!problem || !entries || !entries.length) {
      return {
        error: "No tableaux are available to rebuild from the original LP.",
      };
    }
    var hasArtificials = problem.cols.some(function (column) {
      return column.type === "a";
    });
    var initialModel = hasArtificials
      ? phaseOneModel(problem)
      : { phase: "single", cols: problem.cols, cj: problem.cj };
    var trueTables = [buildInitialTableau(problem, initialModel)];

    function sameModel(entry, expected) {
      return (
        entry.phase === expected.phase &&
        Array.isArray(entry.cols) &&
        entry.cols.length === expected.cols.length &&
        entry.cols.every(function (column, index) {
          return (
            column.key === expected.cols[index].key &&
            column.type === expected.cols[index].type
          );
        }) &&
        Array.isArray(entry.cj) &&
        entry.cj.length === expected.cj.length &&
        entry.cj.every(function (value, index) {
          var actual = App.core.Fraction.parse(value);
          var target = App.core.Fraction.parse(expected.cj[index]);
          return actual && target && actual.eq(target);
        })
      );
    }

    if (
      !Array.isArray(entries[0].basis) ||
      entries[0].basis.length !== problem.m ||
      entries[0].basis.some(function (label, row) {
        return !label || label !== trueTables[0].basis[row];
      }) ||
      !sameModel(entries[0], initialModel)
    ) {
      return {
        error:
          "Tableau 1 has missing or invalid initial basis labels or columns.",
      };
    }

    for (var index = 1; index < entries.length; index++) {
      var entry = entries[index];
      var previous = trueTables[index - 1];
      var expected;
      if (entry.phase === previous.phase) {
        if (
          !sameModel(entry, {
            phase: previous.phase,
            cols: previous.cols,
            cj: previous.cj,
          })
        ) {
          return {
            error: "Tableau " + (index + 1) + " has invalid phase or columns.",
          };
        }
        if (
          !Array.isArray(entry.basis) ||
          entry.basis.length !== problem.m ||
          entry.basis.some(function (label) {
            return !label;
          })
        ) {
          return {
            error:
              "Tableau " +
              (index + 1) +
              " has missing or invalid basis labels.",
          };
        }
        expected = App.core.simplex.buildExpectedNext(
          problem,
          previous,
          entry.basis,
          previous.cj,
          previous.cols,
        );
        if (expected.error) {
          return {
            error:
              "Tableau " +
              (index + 1) +
              " cannot be replayed: " +
              expected.error,
          };
        }
      } else if (previous.phase === "1" && entry.phase === "2") {
        var phaseTwo = buildPhase2(problem, previous);
        if (phaseTwo.error) {
          return {
            error:
              "Tableau " +
              (index + 1) +
              " cannot start Phase 2: " +
              phaseTwo.error,
          };
        }
        expected = phaseTwo.initial;
        if (
          !sameModel(entry, phaseTwo.model) ||
          !Array.isArray(entry.basis) ||
          entry.basis.length !== expected.basis.length ||
          entry.basis.some(function (label, row) {
            return label !== expected.basis[row];
          })
        ) {
          return {
            error:
              "Tableau " +
              (index + 1) +
              " has invalid Phase 2 basis labels or columns.",
          };
        }
      } else {
        return {
          error: "Tableau " + (index + 1) + " has an invalid phase transition.",
        };
      }
      trueTables.push(expected);
    }
    return { tableaux: trueTables };
  }

  App.core.phases = {
    phaseOneModel: phaseOneModel,
    buildInitialTableau: buildInitialTableau,
    buildPhase2: buildPhase2,
    rebuildTableauChain: rebuildTableauChain,
  };
})();
