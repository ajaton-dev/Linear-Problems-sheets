(function () {
  "use strict";
  var App = (window.App = window.App || {});
  App.ui = App.ui || {};

  function readForm() {
    var result = { z: [], cons: [] };
    App.ui.dom
      .$("form")
      .querySelectorAll(".r")
      .forEach(function (row, index) {
        var values = [].map.call(
          row.querySelectorAll("input"),
          function (input) {
            return input.value.trim();
          },
        );
        if (index === 0) {
          result.z = values;
        } else {
          var relation = row.querySelector("select");
          result.cons.push({
            a: values.slice(0, -1),
            b: values[values.length - 1],
            rel: relation ? relation.value : "<=",
          });
        }
      });
    return result;
  }

  function expression(coefficients) {
    var output = "";
    coefficients.forEach(function (coefficient, index) {
      coefficient = String(coefficient || "")
        .replace(/\s/g, "")
        .replace(/^\+/, "");
      if (coefficient === "" || coefficient === "0") return;
      var fraction = App.core.Fraction.parse(coefficient);
      if (fraction && fraction.isZero()) return;
      var negative = coefficient[0] === "-";
      var magnitude = negative ? coefficient.slice(1) : coefficient;
      var term =
        (magnitude === "1" ? "" : App.ui.dom.esc(magnitude)) +
        App.ui.dom.sb("x", index + 1);
      output =
        output === ""
          ? (negative ? "-" : "") + term
          : output + (negative ? " - " : " + ") + term;
    });
    return output || "0";
  }

  function preview() {
    var formData = readForm();
    var variableNames = [];
    for (var index = 1; index <= formData.z.length; index++) {
      variableNames.push(App.ui.dom.sb("x", index));
    }
    var lines = formData.cons.map(function (constraint) {
      var normalized = App.core.problem.normalizeConstraint(constraint);
      var relation =
        normalized.rel === "<="
          ? "&le;"
          : normalized.rel === ">="
            ? "&ge;"
            : "=";
      return (
        "<div>" +
        expression(normalized.a) +
        " " +
        relation +
        " " +
        App.ui.dom.esc(normalized.b) +
        (normalized.normalized ? " <small>(normalized)</small>" : "") +
        "</div>"
      );
    });
    lines.push("<div>" + variableNames.join(", ") + " &ge; 0</div>");
    App.ui.dom.$("prev").innerHTML =
      "<div>Max z = " +
      expression(formData.z) +
      '</div><div class="sc"><span>s.c.</span><span class="brace" style="font-size:' +
      Math.max(1.8, formData.cons.length * 1.6) +
      'em">{</span><div>' +
      lines.join("") +
      "</div></div>";
  }

  function renderForm() {
    var current = readForm();
    var variableCount = Math.max(
      1,
      Math.min(8, +App.ui.dom.$("nv").value || 1),
    );
    var constraintCount = Math.max(
      1,
      Math.min(8, +App.ui.dom.$("mc").value || 1),
    );
    var html = '<div class="row r"><b>Max z =</b>';
    for (var column = 0; column < variableCount; column++) {
      html +=
        '<input class="c" placeholder="x' +
        (column + 1) +
        '" value="' +
        App.ui.dom.esc(current.z[column] || "") +
        '">';
    }
    html += "</div>";
    for (var rowIndex = 0; rowIndex < constraintCount; rowIndex++) {
      var constraint = current.cons[rowIndex] || { a: [], b: "" };
      var relation = constraint.rel || "<=";
      html += '<div class="row r">';
      for (column = 0; column < variableCount; column++) {
        html +=
          '<input class="c" placeholder="x' +
          (column + 1) +
          '" value="' +
          App.ui.dom.esc(constraint.a[column] || "") +
          '">';
      }
      html +=
        '<select aria-label="Constraint relation">' +
        '<option value="&lt;="' +
        (relation === "<=" ? " selected" : "") +
        ">&le;</option>" +
        '<option value="&gt;="' +
        (relation === ">=" ? " selected" : "") +
        ">&ge;</option>" +
        '<option value="="' +
        (relation === "=" ? " selected" : "") +
        ">=</option></select>" +
        '<input class="c" placeholder="b" value="' +
        App.ui.dom.esc(constraint.b || "") +
        '"></div>';
    }
    App.ui.dom.$("form").innerHTML = html;
    preview();
    App.hooks.save && App.hooks.save();
  }

  function notifyStaleTableaux() {
    if (
      !App.state.restoring &&
      App.state.problem &&
      App.ui.dom.getTableSections().length > 0
    ) {
      App.ui.dom.$("msg").textContent =
        "You changed the problem. Click Generate to update the tableaux.";
    }
  }

  function generate() {
    var result = App.core.problem.buildProblem(
      readForm(),
      document.querySelector('input[name="st"]:checked').value,
    );
    if (result.error) {
      App.ui.dom.$("msg").textContent = result.error;
      return;
    }
    if (
      App.ui.dom.getTableSections().length > 0 &&
      !confirm("Generate a new tableau and discard the existing tableaux?")
    ) {
      return;
    }
    var problem = result.problem;
    App.state.problem = problem;
    var hasArtificials = problem.cols.some(function (column) {
      return column.type === "a";
    });
    var model = hasArtificials
      ? App.core.phases.phaseOneModel(problem)
      : { phase: "single", cols: problem.cols, cj: problem.cj };
    var initial = App.core.phases.buildInitialTableau(problem, model);
    App.ui.dom.$("msg").textContent = "";
    App.state.tableauCount = 0;
    App.ui.dom.$("out").innerHTML = "";
    App.ui.dom.$("resultBox").hidden = true;
    App.ui.dom.$("startPhase2").hidden = true;
    App.ui.tableauRender.addTable(true, model, initial);
    App.ui.dom.$("bar").hidden = false;
    if (
      model.phase === "1" &&
      App.core.simplex.tableauOptimal(problem, initial)
    ) {
      var sections = App.ui.dom.getTableSections();
      App.ui.check.analyze(sections[sections.length - 1], true);
    }
    App.hooks.save && App.hooks.save();
  }

  function buildPresetButtons() {
    App.ui.dom.$("presets").innerHTML = Object.keys(App.presets.all)
      .map(function (key) {
        return (
          '<button class="ghost" data-preset="' +
          key +
          '">' +
          App.ui.dom.esc(App.presets.all[key].label) +
          "</button>"
        );
      })
      .join("");
  }

  function loadPreset(id) {
    var preset = App.presets.all[id];
    if (!preset) return;
    App.ui.dom.$("nv").value = preset.z.length;
    App.ui.dom.$("mc").value = preset.cons.length;
    renderForm();
    var rows = App.ui.dom.$("form").querySelectorAll(".r");
    rows[0].querySelectorAll("input").forEach(function (input, index) {
      input.value = preset.z[index] || "0";
    });
    for (var rowIndex = 1; rowIndex < rows.length; rowIndex++) {
      var constraint = preset.cons[rowIndex - 1];
      var inputs = rows[rowIndex].querySelectorAll("input");
      for (var column = 0; column < preset.z.length; column++) {
        inputs[column].value = constraint.a[column] || "0";
      }
      inputs[preset.z.length].value = constraint.b;
      var relation = rows[rowIndex].querySelector("select");
      if (relation) relation.value = constraint.rel || "<=";
    }
    preview();
    notifyStaleTableaux();
    App.hooks.save && App.hooks.save();
  }

  App.ui.form = {
    readForm: readForm,
    renderForm: renderForm,
    preview: preview,
    notifyStaleTableaux: notifyStaleTableaux,
    generate: generate,
    buildPresetButtons: buildPresetButtons,
    loadPreset: loadPreset,
  };
})();
