(function () {
  "use strict";
  var App = (window.App = window.App || {});
  App.ui = App.ui || {};

  function normBasisLabel(value) {
    var match = String(value || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "")
      .match(/^([xsea])_?(\d+)$/);
    if (!match) return "";
    return match[1] + parseInt(match[2], 10);
  }

  function parseCell(text) {
    var raw = String(text || "").trim();
    if (!raw) return { empty: true, frac: null, raw: raw };
    var fraction = App.core.Fraction.parse(raw);
    if (!fraction) return { empty: false, frac: null, raw: raw };
    return { empty: false, frac: fraction, raw: raw };
  }

  function getTableModel(section, problem) {
    var colsText = section.getAttribute("data-cols");
    var cjText = section.getAttribute("data-cj");
    return {
      phase: section.getAttribute("data-phase") || "single",
      cols: colsText ? JSON.parse(colsText) : problem.cols,
      cj: cjText ? JSON.parse(cjText) : problem.cj,
    };
  }

  function parseTableau(problem, section, strict) {
    var model = getTableModel(section, problem);
    var rowCount = problem.m;
    var columnCount = model.cols.length;
    var basis = [];
    var cb = [];
    var A = [];
    var b = [];
    var ratios = [];
    var zj = [];
    var cjz = [];
    var inputs = {
      basis: [],
      cb: [],
      A: [],
      b: [],
      ratio: [],
      zj: [],
      cjz: [],
      zval: null,
    };
    for (var rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      var basisInput = App.ui.dom.getInput(section, "basis", rowIndex);
      var basisValue = basisInput ? basisInput.value : "";
      basis.push(normBasisLabel(basisValue));
      inputs.basis.push(basisValue);
      var cbInput = parseCell(
        App.ui.dom.getInput(section, "cb", rowIndex).value,
      );
      var bInput = parseCell(App.ui.dom.getInput(section, "b", rowIndex).value);
      var ratioInput = parseCell(
        App.ui.dom.getInput(section, "ratio", rowIndex).value,
      );
      if (strict && (!cbInput.frac || !bInput.frac)) return null;
      cb.push(cbInput.frac);
      b.push(bInput.frac);
      ratios.push(ratioInput.frac);
      inputs.cb.push(cbInput);
      inputs.b.push(bInput);
      inputs.ratio.push(ratioInput);
      var row = [];
      var inputRow = [];
      for (var columnIndex = 0; columnIndex < columnCount; columnIndex++) {
        var cell = parseCell(
          App.ui.dom.getInput(section, "a", rowIndex, columnIndex).value,
        );
        if (strict && !cell.frac) return null;
        row.push(cell.frac);
        inputRow.push(cell);
      }
      A.push(row);
      inputs.A.push(inputRow);
    }

    for (columnIndex = 0; columnIndex < columnCount; columnIndex++) {
      var zjInput = parseCell(
        App.ui.dom.getInput(section, "zj", null, columnIndex).value,
      );
      var cjzInput = parseCell(
        App.ui.dom.getInput(section, "cjz", null, columnIndex).value,
      );
      if (strict && (!zjInput.frac || !cjzInput.frac)) return null;
      zj.push(zjInput.frac);
      cjz.push(cjzInput.frac);
      inputs.zj.push(zjInput);
      inputs.cjz.push(cjzInput);
    }
    var zvalInput = parseCell(App.ui.dom.getInput(section, "zval").value);
    if (strict && !zvalInput.frac) return null;
    inputs.zval = zvalInput;
    return {
      phase: model.phase,
      cols: model.cols,
      cj: model.cj,
      basis: basis,
      cb: cb,
      A: A,
      b: b,
      ratios: ratios,
      zj: zj,
      cjz: cjz,
      zval: zvalInput.frac,
      inputs: inputs,
    };
  }

  function getTableauChain(problem) {
    return App.ui.dom.getTableSections().map(function (section) {
      var model = getTableModel(section, problem);
      var tableau = parseTableau(problem, section, false);
      return {
        phase: model.phase,
        cols: model.cols,
        cj: model.cj,
        basis: tableau ? tableau.basis : [],
      };
    });
  }

  App.ui.tableauParse = {
    normBasisLabel: normBasisLabel,
    parseCell: parseCell,
    getTableModel: getTableModel,
    parseTableau: parseTableau,
    getTableauChain: getTableauChain,
  };
})();
