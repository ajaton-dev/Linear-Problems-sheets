(function () {
  "use strict";
  var App = window.App = window.App || {};
  App.ui = App.ui || {};

  function byId(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[character];
    });
  }

  function subscript(prefix, index) {
    return prefix + "<sub>" + index + "</sub>";
  }

  function getTableSections() {
    return [].slice.call(byId("out").querySelectorAll("section.tableau"));
  }

  function getInput(section, role, row, col) {
    var selector = 'input[data-role="' + role + '"]';
    if (row != null) selector += '[data-row="' + row + '"]';
    if (col != null) selector += '[data-col="' + col + '"]';
    return section.querySelector(selector);
  }

  function attrString(attributes) {
    var parts = [];
    Object.keys(attributes || {}).forEach(function (key) {
      parts.push(" data-" + key + '="' + escapeHtml(attributes[key]) + '"');
    });
    return parts.join("");
  }

  function cell(value, className, attributes) {
    return (
      "<td" +
      (className ? ' class="' + className + '"' : "") +
      "><input" +
      attrString(attributes || {}) +
      ' value="' +
      escapeHtml(value) +
      '"></td>'
    );
  }

  App.ui.dom = {
    $: byId,
    esc: escapeHtml,
    sb: subscript,
    getTableSections: getTableSections,
    getInput: getInput,
    cell: cell,
  };
})();
