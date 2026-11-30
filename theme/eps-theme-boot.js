/* Load synchronously in <head>, after <meta charset>, before CSS. ES5 syntax. */
(function (w, d) {
  'use strict';
  var root = d.documentElement;
  var app = root.getAttribute('data-eps-app') || 'tableau-de-bord-eps';
  var key = 'eps.theme.v1.' + app;
  var current = 'light';
  var persistent = true;
  function valid(value) { return value === 'light' || value === 'dark'; }
  function read() {
    try {
      var value = w.localStorage.getItem(key);
      if (valid(value)) return value;
    } catch (error) { persistent = false; }
    return 'light';
  }
  function paint() {
    root.setAttribute('data-theme', current);
    root.style.colorScheme = current;
    var meta = d.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', current === 'dark' ? '#111820' : '#f8f8fc');
  }
  var listeners = [];
  function notify() {
    for (var i = 0; i < listeners.length; i++) listeners[i](current, persistent);
  }
  function set(value) {
    if (!valid(value)) return false;
    current = value;
    persistent = true;
    try { w.localStorage.setItem(key, value); }
    catch (error) { persistent = false; }
    paint();
    notify();
    return true;
  }
  current = read();
  paint();
  w.EPSTheme = {
    version: '1.0.0',
    get: function () { return current; },
    set: set,
    isPersistent: function () { return persistent; },
    subscribe: function (fn) {
      listeners.push(fn);
      return function () {
        var index = listeners.indexOf(fn);
        if (index >= 0) listeners.splice(index, 1);
      };
    }
  };
  w.addEventListener('storage', function (event) {
    if (event.key !== key && event.key !== null) return;
    current = read();
    paint();
    notify();
  });
})(window, document);

