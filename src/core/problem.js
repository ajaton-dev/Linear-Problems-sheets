(function () {
  "use strict";
  var App = window.App = window.App || {};
  App.core = App.core || {};

  function flipRelation(relation) {
    if (relation === "<=") return ">=";
    if (relation === ">=") return "<=";
    return relation;
  }

  function normBasisLabel(value) {
    var match = String(value || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "")
      .match(/^([xsea])_?(\d+)$/);
    return match ? match[1] + parseInt(match[2], 10) : "";
  }

  function normalizeConstraint(constraint) {
    var Fraction = App.core.Fraction;
    var relation = constraint.rel || "<=";
    var rhs = Fraction.parse(constraint.b || "0");
    if (!rhs || !rhs.lt(Fraction.zero())) {
      return {
        a: constraint.a.slice(),
        b: constraint.b || "0",
        rel: relation,
        normalized: false,
      };
    }

    var minusOne = new Fraction(-1n, 1n);
    return {
      a: constraint.a.map(function (value) {
        var coefficient = Fraction.parse(value || "0");
        return coefficient ? coefficient.mul(minusOne).toString() : value;
      }),
      b: rhs.mul(minusOne).toString(),
      rel: flipRelation(relation),
      normalized: true,
    };
  }

  function buildColumns(variableCount, relations) {
    var columns = [];
    var index;
    for (index = 1; index <= variableCount; index++) {
      columns.push({ key: "x" + index, type: "x" });
    }
    for (index = 0; index < relations.length; index++) {
      if (relations[index] === "<=") {
        columns.push({ key: "s" + (index + 1), type: "s" });
      } else if (relations[index] === ">=") {
        columns.push({ key: "e" + (index + 1), type: "e" });
      }
    }
    for (index = 0; index < relations.length; index++) {
      if (relations[index] !== "<=") {
        columns.push({ key: "a" + (index + 1), type: "a" });
      }
    }
    return columns;
  }

  function costsForColumns(variableCosts, columns) {
    var Fraction = App.core.Fraction;
    return columns.map(function (column) {
      if (column.type !== "x") return Fraction.zero();
      return variableCosts[parseInt(column.key.slice(1), 10) - 1];
    });
  }

  function parseObjective(values) {
    var Fraction = App.core.Fraction;
    var result = [];
    for (var index = 0; index < values.length; index++) {
      var value = Fraction.parse((values[index] || "0").trim() || "0");
      if (!value) return null;
      result.push(value);
    }
    return result;
  }

  function buildProblem(formData, style) {
    var variableCount = formData.z.length;
    var constraintCount = formData.cons.length;
    var objective = formData.z.map(function (value) {
      return (value || "0").trim() || "0";
    });
    var variableCosts = parseObjective(objective);
    if (!variableCosts) return { error: "Invalid objective coefficient format." };
    if (variableCosts.every(function (value) { return value.isZero(); })) {
      return { error: "Enter at least one non-zero objective coefficient." };
    }

    var coefficients = [];
    var rhsValues = [];
    var relations = [];
    for (var rowIndex = 0; rowIndex < constraintCount; rowIndex++) {
      var normalized = normalizeConstraint(formData.cons[rowIndex]);
      if (["<=", ">=", "="].indexOf(normalized.rel) === -1) {
        return { error: "Invalid constraint relation." };
      }
      var row = [];
      for (var colIndex = 0; colIndex < variableCount; colIndex++) {
        var coefficient = App.core.Fraction.parse(
          (normalized.a[colIndex] || "0").trim() || "0",
        );
        if (!coefficient) {
          return { error: "Invalid constraint coefficient format." };
        }
        row.push(coefficient.toString());
      }
      var rhs = App.core.Fraction.parse((normalized.b || "0").trim() || "0");
      if (!rhs) return { error: "Invalid right-hand side format." };
      relations.push(normalized.rel);
      coefficients.push(row);
      rhsValues.push(rhs.toString());
    }

    var columns = buildColumns(variableCount, relations);
    return {
      problem: {
        n: variableCount,
        m: constraintCount,
        cols: columns,
        cj: costsForColumns(variableCosts, columns).map(function (value) {
          return value.toString();
        }),
        relations: relations,
        A: coefficients,
        b: rhsValues,
        st: style,
      },
    };
  }

  App.core.problem = {
    buildProblem: buildProblem,
    buildColumns: buildColumns,
    costsForColumns: costsForColumns,
    normalizeConstraint: normalizeConstraint,
    parseObjective: parseObjective,
    normBasisLabel: normBasisLabel,
  };
})();
