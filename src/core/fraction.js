(function () {
  "use strict";
  var App = window.App = window.App || {};
  App.core = App.core || {};

  function absBig(value) {
    return value < 0n ? -value : value;
  }

  function gcd(a, b) {
    while (b !== 0n) {
      var remainder = a % b;
      a = b;
      b = remainder;
    }
    return a || 1n;
  }

  function Fraction(numerator, denominator) {
    if (denominator === 0n) throw new Error("Zero denominator");
    if (denominator < 0n) {
      numerator = -numerator;
      denominator = -denominator;
    }
    var divisor = gcd(absBig(numerator), denominator);
    this.n = numerator / divisor;
    this.d = denominator / divisor;
  }

  Fraction.zero = function () {
    return new Fraction(0n, 1n);
  };

  Fraction.parseIntOrDec = function (value) {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return null;
    var negative = value[0] === "-";
    if (value[0] === "+" || value[0] === "-") value = value.slice(1);
    if (value.indexOf(".") === -1) {
      var integer = BigInt(value || "0");
      return new Fraction(negative ? -integer : integer, 1n);
    }
    var parts = value.split(".");
    var whole = parts[0] || "0";
    var decimal = parts[1] || "";
    var denominator = 10n ** BigInt(decimal.length);
    var numerator = BigInt(whole + decimal);
    return new Fraction(negative ? -numerator : numerator, denominator);
  };

  Fraction.parse = function (value) {
    value = String(value || "")
      .trim()
      .replace(/\s+/g, "")
      .replace(/,/g, ".");
    if (!value) return null;
    var slash = value.indexOf("/");
    if (slash === -1) return Fraction.parseIntOrDec(value);
    if (
      slash === 0 ||
      slash === value.length - 1 ||
      value.indexOf("/", slash + 1) !== -1
    ) return null;
    var numerator = Fraction.parseIntOrDec(value.slice(0, slash));
    var denominator = Fraction.parseIntOrDec(value.slice(slash + 1));
    if (!numerator || !denominator || denominator.n === 0n) return null;
    return numerator.div(denominator);
  };

  Fraction.prototype.add = function (other) {
    return new Fraction(
      this.n * other.d + other.n * this.d,
      this.d * other.d,
    );
  };
  Fraction.prototype.sub = function (other) {
    return new Fraction(
      this.n * other.d - other.n * this.d,
      this.d * other.d,
    );
  };
  Fraction.prototype.mul = function (other) {
    return new Fraction(this.n * other.n, this.d * other.d);
  };
  Fraction.prototype.div = function (other) {
    return new Fraction(this.n * other.d, this.d * other.n);
  };
  Fraction.prototype.eq = function (other) {
    return this.n === other.n && this.d === other.d;
  };
  Fraction.prototype.gt = function (other) {
    return this.n * other.d > other.n * this.d;
  };
  Fraction.prototype.lt = function (other) {
    return this.n * other.d < other.n * this.d;
  };
  Fraction.prototype.isZero = function () {
    return this.n === 0n;
  };
  Fraction.prototype.isPos = function () {
    return this.n > 0n;
  };
  Fraction.prototype.toString = function () {
    if (this.d === 1n) return this.n.toString();
    return this.n + "/" + this.d;
  };

  App.core.Fraction = Fraction;
})();
