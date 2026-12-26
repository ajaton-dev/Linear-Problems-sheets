(function () {
  "use strict";
  var App = (window.App = window.App || {});
  App.ui = App.ui || {};

  function addTable(first, model, initial, prefillSeed, prefillRoles) {
    var state = App.state;
    state.tableauCount++;
    var problem = state.problem;
    var sections = App.ui.dom.getTableSections();
    var previous = sections[sections.length - 1];
    if (!model && previous) {
      model = App.ui.tableauParse.getTableModel(previous, problem);
    }
    if (!model) model = { phase: "single", cols: problem.cols, cj: problem.cj };

    var rowCount = problem.m;
    var columnCount = model.cols.length;
    var academic = problem.st === "B";
    var phaseLabel =
      model.phase === "1"
        ? " — Phase 1"
        : model.phase === "2"
          ? " — Phase 2"
          : "";
    var seedText = prefillSeed ? JSON.stringify(prefillSeed) : "";
    var controls =
      '<div class="tctl">' +
      (!first
        ? '<button class="ghost" data-act="check">Check my work</button><button class="ghost" data-act="reveal">Reveal tableau</button>'
        : "") +
      (prefillSeed
        ? '<button class="ghost" data-act="toggle-prefill">' +
          (prefillRoles ? "Hide Phase 2 prefill" : "Show Phase 2 prefill") +
          "</button>"
        : "") +
      '<button class="ghost" data-act="remove">Remove</button></div>';
    var html =
      '<section class="tableau" data-phase="' +
      App.ui.dom.esc(model.phase) +
      '" data-cols="' +
      App.ui.dom.esc(JSON.stringify(model.cols)) +
      '" data-cj="' +
      App.ui.dom.esc(JSON.stringify(model.cj)) +
      '"' +
      (seedText
        ? ' data-prefill-seed="' +
          App.ui.dom.esc(seedText) +
          '" data-prefilled="' +
          (prefillRoles ? "true" : "false") +
          '"'
        : "") +
      '><div class="tt"><b>Tableau ' +
      state.tableauCount +
      phaseLabel +
      "</b>" +
      controls +
      '</div><div class="wrap"><table>';

    var variableHeaders = model.cols
      .map(function (column, index) {
        return (
          "<th" +
          (index === 0 && !academic ? ' class="sepl"' : "") +
          ">" +
          App.ui.dom.sb(column.type, parseInt(column.key.slice(1), 10)) +
          "</th>"
        );
      })
      .join("");
    if (academic) {
      html +=
        '<tr><th>Max</th><th colspan="2">C<sub>j</sub></th>' +
        model.cj
          .map(function (value) {
            return "<th>" + App.ui.dom.esc(value) + "</th>";
          })
          .join("") +
        "<th></th></tr>" +
        "<tr><th>c<sub>B</sub></th><th>B</th><th>b</th>" +
        variableHeaders +
        "<th>Ratio</th></tr>";
    } else {
      html +=
        '<tr><th colspan="2">c<sub>j</sub></th>' +
        model.cj
          .map(function (value, index) {
            return (
              "<th" +
              (index === 0 ? ' class="sepl"' : "") +
              ">" +
              App.ui.dom.esc(value) +
              "</th>"
            );
          })
          .join("") +
        '<th class="sepl void"></th><th class="void"></th></tr>' +
        "<tr><th>Basis</th><th>c<sub>B</sub></th>" +
        variableHeaders +
        '<th class="sepl">b</th><th>Ratio</th></tr>';
    }
    for (var rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      var cells = [];
      for (var columnIndex = 0; columnIndex < columnCount; columnIndex++) {
        cells.push(
          App.ui.dom.cell("", columnIndex === 0 && !academic ? "sepl" : "", {
            role: "a",
            row: rowIndex,
            col: columnIndex,
          }),
        );
      }
      var basisCell = App.ui.dom.cell("", "b", {
        role: "basis",
        row: rowIndex,
      });
      var cbCell = App.ui.dom.cell("", "", { role: "cb", row: rowIndex });
      var bCell = App.ui.dom.cell("", academic ? "" : "sepl", {
        role: "b",
        row: rowIndex,
      });
      html +=
        "<tr>" +
        (academic
          ? cbCell +
            basisCell +
            bCell +
            cells.join("") +
            App.ui.dom.cell("", "", { role: "ratio", row: rowIndex })
          : basisCell +
            cbCell +
            cells.join("") +
            bCell +
            App.ui.dom.cell("", "", { role: "ratio", row: rowIndex })) +
        "</tr>";
    }
    var zjCells = [];
    var cjzCells = [];
    for (columnIndex = 0; columnIndex < columnCount; columnIndex++) {
      var className = columnIndex === 0 && !academic ? "sepl" : "";
      zjCells.push(
        App.ui.dom.cell("", className, { role: "zj", col: columnIndex }),
      );
      cjzCells.push(
        App.ui.dom.cell("", className, { role: "cjz", col: columnIndex }),
      );
    }
    if (academic) {
      html +=
        '<tr class="z"><td></td><td class="lab">Z<sub>j</sub></td>' +
        App.ui.dom.cell("", "", { role: "zval" }) +
        zjCells.join("") +
        "<td></td></tr>" +
        '<tr><td class="lab" colspan="3">C<sub>j</sub> - Z<sub>j</sub></td>' +
        cjzCells.join("") +
        "<td></td></tr>";
    } else {
      html +=
        '<tr class="z"><td class="void"></td><td class="lab">z<sub>j</sub></td>' +
        zjCells.join("") +
        App.ui.dom.cell("", "sepl", { role: "zval" }) +
        '<td class="void"></td></tr>' +
        '<tr><td class="void"></td><td class="lab">c<sub>j</sub> - z<sub>j</sub></td>' +
        cjzCells.join("") +
        '<td class="sepl void"></td><td class="void"></td></tr>';
    }
    html += '</table></div><div class="note" data-note></div></section>';
    App.ui.dom.$("out").insertAdjacentHTML("beforeend", html);
    var section = App.ui.dom.getTableSections().slice(-1)[0];
    if (initial) fillTableau(section, initial, prefillRoles, false);
    else updateHints();
    renumber();
    updatePhaseControls();
    App.hooks.save && App.hooks.save();
  }

  function renumber() {
    var sections = App.ui.dom.getTableSections();
    sections.forEach(function (section, index) {
      var heading = section.querySelector(".tt > b");
      var phase = section.getAttribute("data-phase");
      var label =
        phase === "1" ? " - Phase 1" : phase === "2" ? " - Phase 2" : "";
      if (heading) heading.textContent = "Tableau " + (index + 1) + label;
    });
    App.state.tableauCount = sections.length;
  }

  function clearMarks(section) {
    section.querySelectorAll("td").forEach(function (cell) {
      cell.classList.remove("chk-ok", "chk-bad");
      cell.removeAttribute("data-mark");
      cell.removeAttribute("title");
    });
  }

  function fillTableau(section, expected, roles, showNote) {
    var rowCount = App.state.problem.m;
    var columnCount = expected.cols.length;
    function includes(role) {
      return !roles || roles.indexOf(role) !== -1;
    }
    for (var rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      if (includes("basis")) {
        App.ui.dom.getInput(section, "basis", rowIndex).value =
          expected.basis[rowIndex];
      }
      if (includes("cb")) {
        App.ui.dom.getInput(section, "cb", rowIndex).value =
          expected.cb[rowIndex].toString();
      }
      if (includes("b")) {
        App.ui.dom.getInput(section, "b", rowIndex).value =
          expected.b[rowIndex].toString();
      }
      if (includes("ratio")) {
        App.ui.dom.getInput(section, "ratio", rowIndex).value = "";
      }
      if (includes("a")) {
        for (var columnIndex = 0; columnIndex < columnCount; columnIndex++) {
          App.ui.dom.getInput(section, "a", rowIndex, columnIndex).value =
            expected.A[rowIndex][columnIndex].toString();
        }
      }
    }
    if (includes("zval")) {
      App.ui.dom.getInput(section, "zval").value = expected.zval.toString();
    }
    if (includes("zj") || includes("cjz")) {
      for (columnIndex = 0; columnIndex < columnCount; columnIndex++) {
        if (includes("zj")) {
          App.ui.dom.getInput(section, "zj", null, columnIndex).value =
            expected.zj[columnIndex].toString();
        }
        if (includes("cjz")) {
          App.ui.dom.getInput(section, "cjz", null, columnIndex).value =
            expected.cjz[columnIndex].toString();
        }
      }
    }
    clearMarks(section);
    var note = section.querySelector("[data-note]");
    if (showNote !== false) {
      note.textContent =
        "Revealed from your chosen pivot." +
        (expected.soft ? " " + expected.soft : "");
    }
    updateHints();
    updatePhaseControls();
    App.hooks.save && App.hooks.save();
  }

  function togglePhase2Prefill(section, button) {
    App.ui.tableauExplanation.invalidate(section);
    var seed = JSON.parse(section.getAttribute("data-prefill-seed") || "{}");
    var isPrefilled = section.getAttribute("data-prefilled") === "true";
    if (isPrefilled) {
      section
        .querySelectorAll(
          'input[data-role="basis"], input[data-role="a"], input[data-role="b"]',
        )
        .forEach(function (input) {
          input.value = "";
        });
      section.setAttribute("data-prefilled", "false");
      button.textContent = "Show Phase 2 prefill";
      clearMarks(section);
      updateHints();
      App.hooks.save && App.hooks.save();
      return;
    }
    var model = App.ui.tableauParse.getTableModel(section, App.state.problem);
    fillTableau(
      section,
      {
        cols: model.cols,
        basis: seed.basis,
        A: seed.A,
        b: seed.b,
      },
      ["basis", "a", "b"],
      false,
    );
    section.setAttribute("data-prefilled", "true");
    button.textContent = "Hide Phase 2 prefill";
    App.hooks.save && App.hooks.save();
  }

  function updatePhaseControls() {
    var button = App.ui.dom.$("startPhase2");
    if (!button) return;
    button.hidden = true;
    var problem = App.state.problem;
    if (!problem) return;
    var sections = App.ui.dom.getTableSections();
    var section = sections[sections.length - 1];
    if (
      !section ||
      App.ui.tableauParse.getTableModel(section, problem).phase !== "1"
    ) {
      return;
    }
    var chain = App.core.phases.rebuildTableauChain(
      problem,
      App.ui.tableauParse.getTableauChain(problem),
    );
    if (chain.error) return;
    var tableau = chain.tableaux[chain.tableaux.length - 1];
    if (
      tableau &&
      App.core.simplex.tableauOptimal(problem, tableau) &&
      tableau.zval &&
      tableau.zval.isZero()
    ) {
      button.hidden = false;
    }
  }

  function updateHints() {
    var enabled = App.ui.dom.$("hint").checked;
    App.ui.dom.getTableSections().forEach(function (section) {
      section.querySelectorAll("td").forEach(function (cell) {
        cell.classList.remove("hint-col", "hint-row");
      });
      if (!enabled) return;
      var problem = App.state.problem;
      var tableau =
        problem && App.ui.tableauParse.parseTableau(problem, section, true);
      if (!tableau) return;
      var choice = App.core.simplex.computeStandardChoice(problem, tableau);
      if (choice.entering == null || !choice.leavingSet.length) return;
      var entering = choice.entering;
      var leaving = choice.leavingSet[0];
      section
        .querySelectorAll('input[data-col="' + entering + '"]')
        .forEach(function (input) {
          input.parentElement.classList.add("hint-col");
        });
      ["basis", "cb", "b", "ratio"].forEach(function (role) {
        var input = App.ui.dom.getInput(section, role, leaving);
        if (input) input.parentElement.classList.add("hint-row");
      });
      for (var column = 0; column < tableau.cols.length; column++) {
        var input = App.ui.dom.getInput(section, "a", leaving, column);
        if (input) input.parentElement.classList.add("hint-row");
      }
    });
  }

  App.ui.tableauRender = {
    addTable: addTable,
    renumber: renumber,
    clearMarks: clearMarks,
    fillTableau: fillTableau,
    togglePhase2Prefill: togglePhase2Prefill,
    updatePhaseControls: updatePhaseControls,
    updateHints: updateHints,
  };
})();
