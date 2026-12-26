(function () {
  "use strict";
  var App = (window.App = window.App || {});
  App.ui = App.ui || {};

  function render(data, section) {
    if (!data) return;
    var lines = [
      "<h2>Analysis</h2>",
      '<div><span class="pill">' + data.status + "</span></div>",
      "<div><b>" +
        (data.infeasibleBasis ? "Basic values:" : "Solution:") +
        "</b> " +
        data.solution
          .map(function (value, index) {
            return "x" + (index + 1) + " = " + value;
          })
          .join(", ") +
        "</div>",
      "<div><b>" + data.objectiveLabel + "</b> = " + data.objective + "</div>",
    ];
    if (data.phaseOneFeasible && data.artificialBasic.length) {
      lines.push(
        '<div class="note">Phase 1 is feasible, but artificial variable' +
          (data.artificialBasic.length > 1 ? "s " : " ") +
          data.artificialBasic.join(", ") +
          (data.artificialBasic.length > 1 ? " remain" : " remains") +
          " basic at 0. Phase 2 cannot start yet.</div>",
      );
    }
    lines.push(
      "<div><b>Cases:</b> " +
        [
          data.infeasible
            ? "INFEASIBLE"
            : data.infeasibleBasis
              ? "Infeasible basis (wrong leaving row)"
              : data.unbounded
                ? "Unbounded"
                : "Bounded at this tableau",
          data.multipleOptima ? "Multiple optima" : "No multiple-optima flag",
          data.degenerate ? "Degenerate" : "Non-degenerate",
        ].join(" | ") +
        "</div>",
    );
    if (data.ratioTie) {
      lines.push(
        '<div class="note">Ratio tie detected in the standard pivot rule.</div>',
      );
    }
    App.ui.dom.$("resultBox").innerHTML = lines.join("");
    App.ui.dom.$("resultBox").hidden = false;
    if (section) {
      var note = section.querySelector("[data-note]");
      if (note) {
        note.textContent =
          "Analysis: " +
          data.status +
          (data.infeasibleBasis ? ". Basic values: " : ". Solution: ") +
          data.solution
            .map(function (value, index) {
              return "x" + (index + 1) + " = " + value;
            })
            .join(", ") +
          "; " +
          data.objectiveLabel +
          " = " +
          data.objective +
          ". Flags: " +
          [
            data.infeasibleBasis
              ? "Infeasible basis (wrong leaving row)"
              : data.unbounded
                ? "Unbounded"
                : "Bounded at this tableau",
            data.multipleOptima ? "Multiple optima" : "No multiple-optima flag",
            data.degenerate ? "Degenerate" : "Non-degenerate",
          ].join(" | ") +
          ".";
      }
    }
  }

  App.ui.resultPanel = { render: render };
})();
