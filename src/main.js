(function () {
  "use strict";
  var App = (window.App = window.App || {});

  function serializeTables() {
    return App.ui.dom.getTableSections().map(function (section) {
      var model = App.ui.tableauParse.getTableModel(section, App.state.problem);
      var seed = section.getAttribute("data-prefill-seed");
      return {
        phase: model.phase,
        cols: model.cols,
        cj: model.cj,
        prefillSeed: seed ? JSON.parse(seed) : null,
        prefilled: section.getAttribute("data-prefilled") === "true",
        explanations: section._calculationExplanations || null,
        cells: [].map
          .call(section.querySelectorAll("input[data-role]"), function (input) {
            return {
              role: input.getAttribute("data-role"),
              row: input.getAttribute("data-row"),
              col: input.getAttribute("data-col"),
              value: input.value,
            };
          })
          .filter(function (cell) {
            return cell.role;
          }),
      };
    });
  }

  function rebuildProblemFromSaved(problem, fallbackStyle) {
    if (
      !problem ||
      typeof problem.n !== "number" ||
      typeof problem.m !== "number"
    ) {
      return false;
    }
    var variableCount = problem.n;
    var constraintCount = problem.m;
    var rawCosts = Array.isArray(problem.cj)
      ? problem.cj.slice(0, variableCount)
      : [];
    while (rawCosts.length < variableCount) rawCosts.push("0");
    var variableCosts = App.core.problem.parseObjective(rawCosts);
    if (!variableCosts) return false;
    var relations = Array.isArray(problem.relations)
      ? problem.relations.slice(0, constraintCount)
      : new Array(constraintCount).fill("<=");
    while (relations.length < constraintCount) relations.push("<=");
    if (
      relations.some(function (relation) {
        return ["<=", ">=", "="].indexOf(relation) === -1;
      })
    ) {
      return false;
    }
    var coefficients = [];
    var rhs = [];
    for (var rowIndex = 0; rowIndex < constraintCount; rowIndex++) {
      var sourceRow = (problem.A && problem.A[rowIndex]) || [];
      var row = [];
      for (var column = 0; column < variableCount; column++) {
        var value = App.core.Fraction.parse(
          sourceRow[column] != null ? sourceRow[column] : "0",
        );
        if (!value) return false;
        row.push(value.toString());
      }
      var rhsValue = App.core.Fraction.parse(
        problem.b && problem.b[rowIndex] != null ? problem.b[rowIndex] : "0",
      );
      if (!rhsValue) return false;
      coefficients.push(row);
      rhs.push(rhsValue.toString());
    }
    var columns = App.core.problem.buildColumns(variableCount, relations);
    App.state.problem = {
      n: variableCount,
      m: constraintCount,
      cols: columns,
      cj: App.core.problem
        .costsForColumns(variableCosts, columns)
        .map(function (value) {
          return value.toString();
        }),
      relations: relations,
      A: coefficients,
      b: rhs,
      st: problem.st || problem.style || fallbackStyle || "A",
    };
    return true;
  }

  function saveStateMaybe() {
    if (App.state.restoring || !App.ui.dom.$("autosave").checked) return;
    var problem = App.state.problem;
    App.storage.write({
      nv: App.ui.dom.$("nv").value,
      mc: App.ui.dom.$("mc").value,
      st: document.querySelector('input[name="st"]:checked').value,
      form: App.ui.form.readForm(),
      hasS: !!problem,
      problem: problem
        ? {
            n: problem.n,
            m: problem.m,
            cj: problem.cj.slice(),
            relations: problem.relations.slice(),
            A: problem.A.map(function (row) {
              return row.slice();
            }),
            b: problem.b.slice(),
            st: problem.st,
          }
        : null,
      tables: problem ? serializeTables() : [],
      hint: App.ui.dom.$("hint").checked,
      cellExplanations: App.ui.dom.$("cellExplanations").checked,
      autosave: true,
    });
  }

  function restoreState(saved) {
    if (!saved) return;
    App.state.restoring = true;
    try {
      App.ui.dom.$("autosave").checked = !!saved.autosave;
      App.ui.dom.$("cellExplanations").checked =
        saved.cellExplanations !== false;
      App.ui.tableauExplanation.setEnabled(
        App.ui.dom.$("cellExplanations").checked,
      );
      if (saved.nv) App.ui.dom.$("nv").value = saved.nv;
      if (saved.mc) App.ui.dom.$("mc").value = saved.mc;
      App.ui.form.renderForm();
      if (saved.form) {
        var rows = App.ui.dom.$("form").querySelectorAll(".r");
        rows[0].querySelectorAll("input").forEach(function (input, index) {
          input.value = (saved.form.z && saved.form.z[index]) || "";
        });
        for (var rowIndex = 1; rowIndex < rows.length; rowIndex++) {
          var constraint = (saved.form.cons &&
            saved.form.cons[rowIndex - 1]) || { a: [], b: "" };
          var inputs = rows[rowIndex].querySelectorAll("input");
          for (var column = 0; column < inputs.length - 1; column++) {
            inputs[column].value = constraint.a[column] || "";
          }
          inputs[inputs.length - 1].value = constraint.b || "";
        }
      }
      App.ui.form.preview();
      if (saved.st) {
        var style = document.querySelector(
          'input[name="st"][value="' + saved.st + '"]',
        );
        if (style) style.checked = true;
      }
      if (
        saved.hasS &&
        saved.problem &&
        rebuildProblemFromSaved(saved.problem, saved.st)
      ) {
        App.state.tableauCount = 0;
        App.ui.dom.$("out").innerHTML = "";
        App.ui.dom.$("resultBox").hidden = true;
        var tables = saved.tables || [];
        if (tables.length) {
          for (var tableIndex = 0; tableIndex < tables.length; tableIndex++) {
            var item = Array.isArray(tables[tableIndex])
              ? { cells: tables[tableIndex] }
              : tables[tableIndex] || {};
            var previous = tableIndex > 0 ? tables[tableIndex - 1] : null;
            var previousPhase =
              previous && !Array.isArray(previous)
                ? previous.phase || "single"
                : "single";
            var phase = item.phase || "single";
            var model = {
              phase: phase,
              cols: item.cols || App.state.problem.cols,
              cj: item.cj || App.state.problem.cj,
            };
            App.ui.tableauRender.addTable(
              tableIndex === 0 || phase !== previousPhase,
              model,
              null,
              item.prefillSeed,
              item.prefilled ? ["basis", "a", "b"] : null,
            );
            if (item.explanations) {
              App.ui.tableauExplanation.restore(
                App.ui.dom.getTableSections().slice(-1)[0],
                item.explanations,
              );
            }
          }
        } else {
          var hasArtificials = App.state.problem.cols.some(function (column) {
            return column.type === "a";
          });
          var initialModel = hasArtificials
            ? App.core.phases.phaseOneModel(App.state.problem)
            : {
                phase: "single",
                cols: App.state.problem.cols,
                cj: App.state.problem.cj,
              };
          App.ui.tableauRender.addTable(
            true,
            initialModel,
            App.core.phases.buildInitialTableau(
              App.state.problem,
              initialModel,
            ),
          );
        }
        App.ui.dom.getTableSections().forEach(function (section, index) {
          var cells = Array.isArray(tables[index])
            ? tables[index]
            : (tables[index] && tables[index].cells) || [];
          cells.forEach(function (cell) {
            var input = App.ui.dom.getInput(
              section,
              cell.role,
              cell.row,
              cell.col,
            );
            if (input) input.value = cell.value || "";
          });
        });
        App.ui.dom.$("bar").hidden = false;
        App.ui.dom.$("hint").checked = !!saved.hint;
        App.ui.tableauRender.updateHints();
        App.ui.tableauRender.updatePhaseControls();
      }
    } finally {
      App.state.restoring = false;
    }
    saveStateMaybe();
  }

  function startPhase2() {
    var problem = App.state.problem;
    if (!problem) return;
    var sections = App.ui.dom.getTableSections();
    var section = sections[sections.length - 1];
    if (!section) return;
    var chain = App.core.phases.rebuildTableauChain(
      problem,
      App.ui.tableauParse.getTableauChain(problem),
    );
    if (chain.error) {
      App.ui.dom.$("msg").textContent = chain.error;
      App.ui.dom.$("resultBox").hidden = true;
      return;
    }
    var tableau = chain.tableaux[chain.tableaux.length - 1];
    if (
      !tableau ||
      tableau.phase !== "1" ||
      !App.core.simplex.tableauOptimal(problem, tableau)
    ) {
      App.ui.dom.$("msg").textContent =
        "Complete an optimal Phase 1 tableau first.";
      return;
    }
    if (!tableau.zval || !tableau.zval.isZero()) {
      App.ui.check.analyze(section, true);
      App.ui.dom.$("startPhase2").hidden = true;
      return;
    }
    var phaseTwo = App.core.phases.buildPhase2(problem, tableau);
    if (phaseTwo.error) {
      App.ui.check.analyze(section, true);
      App.ui.dom.$("startPhase2").hidden = true;
      return;
    }
    App.ui.dom.$("startPhase2").hidden = true;
    App.ui.dom.$("resultBox").hidden = true;
    App.ui.dom.$("msg").textContent = "";
    App.ui.tableauRender.addTable(
      true,
      phaseTwo.model,
      phaseTwo.initial,
      phaseTwo.seed,
      ["basis", "a", "b"],
    );
  }

  function bindEvents() {
    App.ui.tableauExplanation.bind();
    function bind(id, eventName, handler) {
      var element = App.ui.dom.$(id);
      if (element) element.addEventListener(eventName, handler);
    }
    function renderChangedForm() {
      App.ui.form.renderForm();
      App.ui.form.notifyStaleTableaux();
    }
    bind("nv", "change", renderChangedForm);
    bind("mc", "change", renderChangedForm);
    function formChanged() {
      App.ui.form.preview();
      App.ui.form.notifyStaleTableaux();
      saveStateMaybe();
    }
    bind("form", "input", formChanged);
    bind("form", "change", formChanged);
    document.querySelectorAll('input[name="st"]').forEach(function (radio) {
      radio.addEventListener("change", function () {
        App.ui.form.notifyStaleTableaux();
        saveStateMaybe();
      });
    });
    bind("gen", "click", App.ui.form.generate);
    bind("startPhase2", "click", startPhase2);
    bind("next", "click", function () {
      if (!App.state.problem) {
        if (App.ui.dom.$("msg")) {
          App.ui.dom.$("msg").textContent = "Generate first tableau first.";
        }
        return;
      }
      App.ui.tableauRender.addTable(false);
      App.ui.dom.$("out").lastElementChild.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
    bind("analyse", "click", function () {
      App.ui.check.analyze(null, true);
    });
    bind("printBtn", "click", function () {
      print();
    });
    bind("hint", "change", function () {
      App.ui.tableauRender.updateHints();
      saveStateMaybe();
    });
    bind("cellExplanations", "change", function (event) {
      App.ui.tableauExplanation.setEnabled(event.currentTarget.checked);
      saveStateMaybe();
    });
    bind("autosave", "change", function (event) {
      if (!event.currentTarget.checked) App.storage.remove();
      else saveStateMaybe();
    });
    bind("presets", "click", function (event) {
      var button = event.target.closest("button[data-preset]");
      if (button) App.ui.form.loadPreset(button.getAttribute("data-preset"));
    });
    bind("out", "click", function (event) {
      var button = event.target.closest("button[data-act]");
      if (button) {
        App.ui.check.handleAction(
          button.getAttribute("data-act"),
          button.closest("section.tableau"),
        );
      }
    });
    bind("out", "input", function (event) {
      var section = event.target.closest("section.tableau");
      if (!section || !App.state.problem) {
        saveStateMaybe();
        return;
      }
      if (event.target.getAttribute("data-role") !== "ratio") {
        App.ui.tableauExplanation.invalidate(section);
      }
      App.ui.tableauRender.updateHints();
      App.ui.tableauRender.updatePhaseControls();
      saveStateMaybe();
    });
  }

  function init() {
    App.hooks.save = saveStateMaybe;
    App.ui.form.buildPresetButtons();
    bindEvents();
    var saved = App.storage.read();
    App.ui.form.renderForm();
    restoreState(saved);
  }

  init();
})();
