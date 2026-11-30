(function () {
  "use strict";
  var App = window.App = window.App || {};
  App.ui = App.ui || {};

  var HOVER_DELAY_MS = 700;
  var HIDE_DELAY_MS = 120;
  var enabled = true;
  var popup;
  var activeCell = null;
  var activeInput = null;
  var pendingCell = null;
  var showTimer = null;
  var hideTimer = null;

  function getExplanation(section, role, row, col) {
    var explanations = section && section._calculationExplanations;
    if (!explanations) return null;
    if (role === "zval") return explanations.zval || null;
    var cells = explanations[role];
    if (!cells) return null;
    if (row != null) {
      return cells[row] && (col != null ? cells[row][col] : cells[row]);
    }
    return cells[col] || null;
  }

  function sourceSection(section, source) {
    if (source.tableau !== "previous") return section;
    var sections = App.ui.dom.getTableSections();
    var index = sections.indexOf(section);
    return index > 0 ? sections[index - 1] : null;
  }

  function addText(parent, tagName, text) {
    var element = document.createElement(tagName);
    element.textContent = text;
    parent.appendChild(element);
    return element;
  }

  function clearHighlights() {
    document.querySelectorAll(".explanation-selected, .explanation-source").forEach(function (cell) {
      cell.classList.remove("explanation-selected", "explanation-source");
    });
  }

  function hide() {
    window.clearTimeout(showTimer);
    window.clearTimeout(hideTimer);
    showTimer = null;
    hideTimer = null;
    if (popup) popup.hidden = true;
    clearHighlights();
    activeCell = null;
    activeInput = null;
    pendingCell = null;
  }

  function scheduleHide() {
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(hide, HIDE_DELAY_MS);
  }

  function position(cell) {
    var rect = cell.getBoundingClientRect();
    var margin = 12;
    var popupRect = popup.getBoundingClientRect();
    var left = Math.max(margin, Math.min(
      rect.left + rect.width / 2 - popupRect.width / 2,
      window.innerWidth - popupRect.width - margin,
    ));
    var top = rect.bottom + 8;
    if (top + popupRect.height > window.innerHeight - margin) {
      top = rect.top - popupRect.height - 8;
    }
    popup.style.left = left + "px";
    popup.style.top = Math.max(margin, top) + "px";
  }

  function show(section, input, explanation) {
    if (!enabled || !section || !input || !explanation) return;
    window.clearTimeout(showTimer);
    window.clearTimeout(hideTimer);
    clearHighlights();
    pendingCell = null;
    activeCell = input.parentElement;
    activeInput = input;
    popup.textContent = "";
    addText(popup, "h3", explanation.title);
    addText(popup, "p", "Current cell value: " + (input.value || "Not populated"));
    addText(popup, "p", explanation.operation);
    var values = document.createElement("ul");
    explanation.values.forEach(function (item) {
      addText(values, "li", item.label + ": " + item.value);
    });
    popup.appendChild(values);
    addText(popup, "p", "Calculation: " + explanation.calculation);
    addText(popup, "p", "Result: " + explanation.result);

    activeCell.classList.add("explanation-selected");
    explanation.sources.forEach(function (source) {
      var sourceTable = sourceSection(section, source);
      if (!sourceTable) return;
      var sourceInput = App.ui.dom.getInput(
        sourceTable,
        source.role,
        source.row,
        source.col,
      );
      if (sourceInput) sourceInput.parentElement.classList.add("explanation-source");
    });
    popup.hidden = false;
    position(activeCell);
  }

  function selectedCell(target) {
    var cell = target.closest && target.closest("td");
    var input = cell && cell.querySelector('input[data-role]');
    var section = input && input.closest("section.tableau");
    if (!input || !section) return null;
    var rowValue = input.getAttribute("data-row");
    var colValue = input.getAttribute("data-col");
    return {
      cell: cell,
      input: input,
      section: section,
      explanation: getExplanation(
        section,
        input.getAttribute("data-role"),
        rowValue == null ? null : Number(rowValue),
        colValue == null ? null : Number(colValue),
      ),
    };
  }

  function scheduleShow(selection) {
    window.clearTimeout(showTimer);
    showTimer = null;
    if (!selection || !selection.explanation) {
      pendingCell = null;
      if (activeCell && (!selection || selection.cell !== activeCell)) {
        scheduleHide();
      }
      return;
    }
    window.clearTimeout(hideTimer);
    hideTimer = null;
    if (activeCell === selection.cell && !popup.hidden) return;
    if (activeCell && activeCell !== selection.cell) hide();
    pendingCell = selection.cell;
    showTimer = window.setTimeout(function () {
      if (pendingCell !== selection.cell) return;
      pendingCell = null;
      show(selection.section, selection.input, selection.explanation);
    }, HOVER_DELAY_MS);
  }

  function bind() {
    var output = App.ui.dom.$("out");
    enabled = App.ui.dom.$("cellExplanations").checked;
    popup = document.createElement("aside");
    popup.className = "cell-explanation";
    popup.setAttribute("role", "tooltip");
    popup.hidden = true;
    document.body.appendChild(popup);

    output.addEventListener("pointerover", function (event) {
      if (!enabled) return;
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      var selection = selectedCell(event.target);
      if (selection) scheduleShow(selection);
    });
    output.addEventListener("pointerout", function (event) {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      var cell = event.target.closest && event.target.closest("td");
      var relatedCell = event.relatedTarget && event.relatedTarget.closest &&
        event.relatedTarget.closest("td");
      if (!cell || cell === relatedCell) return;
      if (pendingCell === cell) {
        window.clearTimeout(showTimer);
        showTimer = null;
        pendingCell = null;
      }
      if (cell === activeCell) scheduleHide();
    });
    output.addEventListener("pointerdown", function (event) {
      if (!enabled) return;
      if (event.pointerType !== "touch") return;
      var selection = selectedCell(event.target);
      if (selection && selection.explanation) {
        show(selection.section, selection.input, selection.explanation);
      }
    });
    output.addEventListener("focusin", function (event) {
      if (!enabled) return;
      var selection = selectedCell(event.target);
      if (selection && selection.explanation) scheduleShow(selection);
    });
    output.addEventListener("focusout", function (event) {
      if (activeInput !== event.target) return;
      hideTimer = window.setTimeout(hide, HIDE_DELAY_MS);
    });
    document.addEventListener("pointerdown", function (event) {
      if (event.pointerType !== "touch" || popup.contains(event.target)) return;
      var selection = selectedCell(event.target);
      if (!selection || selection.cell !== activeCell) hide();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") hide();
    });
    window.addEventListener("scroll", function () {
      if (!popup.hidden || pendingCell) hide();
    }, true);
    window.addEventListener("resize", hide);
    window.addEventListener("blur", hide);
    document.addEventListener("pointerout", function (event) {
      if (!event.relatedTarget) hide();
    }, true);
  }

  function attach(section, previousSection, explanations) {
    if (!explanations) return;
    section._calculationExplanations = explanations.current;
    previousSection._calculationExplanations =
      previousSection._calculationExplanations || {};
    previousSection._calculationExplanations.ratio = explanations.previous.ratio;
  }

  function setEnabled(value) {
    enabled = !!value;
    if (!enabled) hide();
  }

  function restore(section, explanations) {
    section._calculationExplanations = explanations;
  }

  function invalidate(section) {
    var sections = App.ui.dom.getTableSections();
    var index = sections.indexOf(section);
    if (index < 0) return;
    if (index > 0 && sections[index - 1]._calculationExplanations) {
      var previousExplanations = sections[index - 1]._calculationExplanations;
      delete previousExplanations.ratio;
      if (!Object.keys(previousExplanations).length) {
        delete sections[index - 1]._calculationExplanations;
      }
    }
    sections.slice(index).forEach(function (item) {
      delete item._calculationExplanations;
    });
    hide();
  }

  App.ui.tableauExplanation = {
    bind: bind,
    attach: attach,
    restore: restore,
    invalidate: invalidate,
    setEnabled: setEnabled,
  };
})();
