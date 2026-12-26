(function () {
  "use strict";
  var App = (window.App = window.App || {});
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

  function setIssue(section, issue) {
    App.ui.dom.$("msg").textContent = issue;
    App.ui.dom.$("resultBox").hidden = true;
    var note = section && section.querySelector("[data-note]");
    if (note) note.textContent = issue;
  }

  function replay(problem) {
    return App.core.phases.rebuildTableauChain(
      problem,
      App.ui.tableauParse.getTableauChain(problem),
    );
  }

  function findEarlierWrong(problem, sections, tableaux, index) {
    for (var tableIndex = 0; tableIndex < index; tableIndex++) {
      var parsed = App.ui.tableauParse.parseTableau(
        problem,
        sections[tableIndex],
        false,
      );
      var comparison = App.core.analysis.compareAndMark(
        parsed,
        tableaux[tableIndex],
        null,
      );
      if (comparison.wrong) return tableIndex + 1;
    }
    return null;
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
    var index = sections.indexOf(section);
    var chain = replay(problem);
    if (chain.error) {
      sections.forEach(App.ui.tableauRender.clearMarks);
      setIssue(section, chain.error);
      return;
    }
    var tableau = App.ui.tableauParse.parseTableau(problem, section, true);
    if (!tableau) {
      var issue = "Fill this tableau with valid numbers before analysis.";
      App.ui.dom.$("msg").textContent = issue;
      var note = section.querySelector("[data-note]");
      if (note && note.textContent.indexOf("Checked ") !== 0) {
        note.textContent = issue;
      }
      App.ui.dom.$("resultBox").hidden = true;
      return;
    }
    var expected = chain.tableaux[index];
    var comparison = App.core.analysis.compareAndMark(tableau, expected, null);
    if (comparison.wrong) {
      setIssue(
        section,
        "Tableau " +
          (index + 1) +
          " differs from the tableau rebuilt from the original LP. Run Check before analysis.",
      );
      return;
    }
    var data = App.core.analysis.analyze(problem, expected, forced);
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
    var chain = replay(problem);
    if (chain.error) {
      sections.forEach(App.ui.tableauRender.clearMarks);
      setIssue(section, chain.error);
      return;
    }
    var current = App.ui.tableauParse.parseTableau(problem, section, false);
    var expected = chain.tableaux[index];
    var earlierWrong = findEarlierWrong(
      problem,
      sections,
      chain.tableaux,
      index,
    );
    var previousSection = sections[index - 1];
    var previous = App.ui.tableauParse.parseTableau(
      problem,
      previousSection,
      false,
    );
    previous.A = chain.tableaux[index - 1].A;
    previous.b = chain.tableaux[index - 1].b;
    if (action === "reveal") {
      if (expected.explanations) {
        App.ui.tableauExplanation.attach(
          section,
          previousSection,
          expected.explanations,
        );
      }
      App.ui.tableauRender.fillTableau(section, expected);
      if (earlierWrong) {
        section.querySelector("[data-note]").textContent +=
          " Tableau " +
          earlierWrong +
          " has incorrect filled values; run Check there.";
      }
      return;
    }
    var comparison = App.core.analysis.compareAndMark(
      current,
      expected,
      previous,
    );
    markResults(section, comparison, previousSection);
    var note =
      "Checked " +
      comparison.checked +
      " filled cells; wrong: " +
      comparison.wrong +
      ".";
    if (expected.soft) note += " " + expected.soft;
    if (earlierWrong) {
      note +=
        " Tableau " +
        earlierWrong +
        " has incorrect filled values; run Check there.";
    }
    section.querySelector("[data-note]").textContent = note;
    if (
      comparison.wrong === 0 &&
      App.ui.tableauParse.parseTableau(problem, section, true)
    )
      analyze(section, false);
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
