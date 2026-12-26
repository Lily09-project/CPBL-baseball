/* Loaded in <head> before anything is painted, so a saved dark page never flashes white.
   It also tells index.html which static page to show until the app has loaded. */
(function () {
  var root = document.documentElement;
  // The last button tapped before the app is here is handed to it (src/lib/takeover.ts).
  addEventListener("click", function (event) {
    if (!event.target.closest) return;
    root.earlyTap = event.target.closest("button");
    // An address with "#main" would be read as a page of that name; the app does the same as this once it is here.
    if (!event.target.closest(".skip-link")) return;
    event.preventDefault();
    document.getElementById("main").focus();
  }, true);
  // A phone paints the first screen of the static home page first; the rest of it follows in the pause before the
  // app arrives (routes/Home.css). The file can arrive in pieces, so the first screen counts once the footer is in.
  requestAnimationFrame(function first() {
    if (document.readyState === "loading" && !document.querySelector("footer")) return requestAnimationFrame(first);
    requestAnimationFrame(function () {
      setTimeout(function () { root.setAttribute("data-painted", ""); });
    });
  });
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
