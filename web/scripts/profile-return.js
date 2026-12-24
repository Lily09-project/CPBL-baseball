// Keep a route back to the source profile. The two rosters may have different dates.
const profile = new URLSearchParams(window.location.search).get("profile");
const home = document.querySelector("[data-lab-home]");
if (home && profile && /^(batter|pitcher)\/[0-9]{1,20}$/.test(profile)) {
  const link = document.createElement("a");
  link.href = "../#/player/" + profile;
  link.textContent = profile.startsWith("pitcher/") ? "返回投手檔案" : "返回打者檔案";
  home.after(" · ", link);
}
