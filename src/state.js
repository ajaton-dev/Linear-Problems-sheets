(function () {
  "use strict";
  var App = window.App = window.App || {};

  App.state = App.state || {
    problem: null,
    tableauCount: 0,
    restoring: false,
  };
  App.hooks = {};
})();
