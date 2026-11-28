(function () {
  "use strict";
  var App = window.App = window.App || {};
  App.storage = App.storage || {};

  var KEY = "simplex-sheet-v3-state";

  App.storage.read = function () {
    try {
      var value = localStorage.getItem(KEY);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      return null;
    }
  };

  App.storage.write = function (value) {
    try {
      localStorage.setItem(KEY, JSON.stringify(value));
    } catch (error) {
      return false;
    }
    return true;
  };

  App.storage.remove = function () {
    try {
      localStorage.removeItem(KEY);
    } catch (error) {
      return false;
    }
    return true;
  };
})();
