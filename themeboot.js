// Sets the theme before first paint, from the settings cache (ADR 0037) or, when the file has no
// settings, from the browser's own saved preference. Loaded blocking in every page's <head>.
(function () {
  var theme = "dark";
  try {
    var pick = function (t) { var m = t && /^Theme:[ \t]*(light|dark)[ \t]*$/mi.exec(t); return m ? m[1].toLowerCase() : null; };
    var c = JSON.parse(localStorage.getItem("lyre-settings-cache") || "null");
    if (c && c.active) {
      var mem = sessionStorage.getItem("lyre-session:Theme");
      var mine = c.deviceName && c.deviceName === localStorage.getItem("lyre-device-name") ? pick(c.device) : null;
      theme = (mem === "light" || mem === "dark" ? mem : null) || mine || pick(c.shared) || "dark";
    } else {
      theme = localStorage.getItem("lyre-theme") || "dark";
    }
  } catch (e) {}
  document.documentElement.dataset.theme = theme === "light" ? "light" : "dark";
})();
