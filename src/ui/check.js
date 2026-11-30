(function () {
  "use strict";
  var App = window.App = window.App || {};
  App.ui = App.ui || {};

  function markResults(section, results, previousSection) {
    App.ui.tableauRender.clearMarks(section);
    results.cells.forEach(function (result) {
      var targetSection =
        result.target === "previous" ? previousSection : section;
      var input = App.ui.dom.getInput(
        targetSection,
        result.role,
        result.row,
        result.col,
      );
      if (!input) return;
      var cell = input.parentElement;
      cell.classList.remove("chk-ok", "chk-bad");
      cell.removeAttribute("title");
      cell.removeAttribute("data-mark");
      cell.classList.add(result.ok ? "chk-ok" : "chk-bad");
      cell.setAttribute("data-mark", result.ok ? "OK" : "ERR");
      if (!result.ok) cell.title = "Expected: " + result.expected;
    });
  }

  function analyze(section, forced) {
    var problem = App.state.problem;
    if (!problem) {
      App.ui.dom.$("msg").textContent = "Generate a tableau first.";
      return;
    }
    var sections = App.ui.dom.getTableSections();
    section = section || sections[sections.length - 1];
    if (!section) return;
    var tableau = App.ui.tableauParse.parseTableau(problem, section, true);
    if (!tableau) {
      var issue = "Fill this tableau with valid numbers before analysis.";
      App.ui.dom.$("msg").textContent = issue;
      var note = section.querySelector("[data-note]");
      if (note) note.textContent = issue;
      return;
    }
    var data = App.core.analysis.analyze(problem, tableau, forced);
    if (!data) return;
    App.ui.resultPanel.render(data, section);
    App.ui.tableauRender.updatePhaseControls();
  }

  function handleAction(action, section) {
    var problem = App.state.problem;
    if (!problem) return;
    if (action === "toggle-prefill") {
      App.ui.tableauRender.togglePhase2Prefill(
        section,
        section.querySelector('[data-act="toggle-prefill"]'),
      );
      return;
    }
    if (action === "remove") {
      App.ui.tableauExplanation.invalidate(section);
      section.remove();
      App.ui.tableauRender.renumber();
      App.ui.tableauRender.updateHints();
      App.ui.tableauRender.updatePhaseControls();
      App.hooks.save && App.hooks.save();
      return;
    }
    var sections = App.ui.dom.getTableSections();
    var index = sections.indexOf(section);
    if (index <= 0) return;
    var previousSection = sections[index - 1];
    var previous = App.ui.tableauParse.parseTableau(problem, previousSection, true);
    if (!previous) {
      section.querySelector("[data-note]").textContent =
        "Previous tableau must be fully and validly filled first.";
      return;
    }
    var currentModel = App.ui.tableauParse.getTableModel(section, problem);
    if (
      previous.phase !== currentModel.phase ||
      previous.cols.length !== currentModel.cols.length ||
      previous.cols.some(function (column, columnIndex) {
        return (
          column.key !== currentModel.cols[columnIndex].key ||
          column.type !== currentModel.cols[columnIndex].type
        );
      })
    ) {
      section.querySelector("[data-note]").textContent =
        "The current and previous tableaux must use the same phase and columns.";
      return;
    }
    var current = App.ui.tableauParse.parseTableau(problem, section, false);
    var expected = App.core.simplex.buildExpectedNext(
      problem,
      previous,
      current.basis,
      previous.cj,
      previous.cols,
    );
    if (expected.error) {
      section.querySelector("[data-note]").textContent = expected.error;
      return;
    }
    if (action === "reveal") {
      App.ui.tableauExplanation.attach(section, previousSection, expected.explanations);
      App.ui.tableauRender.fillTableau(section, expected);
      return;
    }
    var comparison = App.core.analysis.compareAndMark(
      current,
      expected,
      previous,
    );
    markResults(section, comparison, previousSection);
    var note =
      "Checked " + comparison.checked + " filled cells; wrong: " +
      comparison.wrong + ".";
    if (expected.soft) note += " " + expected.soft;
    section.querySelector("[data-note]").textContent = note;
    if (comparison.wrong === 0) analyze(section, false);
    App.ui.tableauRender.updateHints();
    App.ui.tableauRender.updatePhaseControls();
    App.hooks.save && App.hooks.save();
  }

  App.ui.check = {
    markResults: markResults,
    analyze: analyze,
    handleAction: handleAction,
  };
})();
