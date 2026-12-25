/* Loaded in <head> before anything is painted, so a saved dark page never flashes white.
   It also tells index.html which static page to show until the app has loaded. */
(function () {
  var root = document.documentElement;
  root.setAttribute("data-boot", /^#?\/*(\?.*)?$/.test(location.hash) ? "home" : "page");
  try {
    if (localStorage.getItem("cpbl:theme") === "dark") {
      root.setAttribute("data-theme", "dark");
      document.querySelector('meta[name="color-scheme"]').content = "dark";
      document.querySelector('meta[name="theme-color"]').content = "#121614";
    }
  } catch (error) {
    /* Storage is blocked: keep the light page. */
  }
})();
