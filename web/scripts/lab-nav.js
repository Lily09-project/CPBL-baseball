// The 更多 list in the site menu closes the way it does on the rest of the site (components/Shell.tsx).
const more = document.querySelector(".nav-more details");
const closeMore = (focus) => {
  if (!more?.open) return;
  more.open = false;
  if (focus) more.querySelector("summary").focus();
};
document.addEventListener("pointerdown", (event) => { if (!more?.contains(event.target)) closeMore(false); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeMore(true); });
more?.addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (!link) return;
  if (link.hasAttribute("aria-current") && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) event.preventDefault();
  closeMore(event.defaultPrevented);
});
