// The menu with the rarer buttons. The browser opens and closes it; this only puts it under its button and closes it after a choice.
// A browser without popovers shows the buttons in the toolbar, as before.
export function initMoreMenu(document) {
  const [button, menu] = ["more-button", "more-menu"].map((id) => document.getElementById(id));
  if (typeof menu.showPopover !== "function") {
    button.hidden = true;
    menu.classList.remove("more-menu");
    menu.classList.add("control-group");
    return;
  }
  menu.addEventListener("toggle", (event) => {
    if (event.newState !== "open") return;
    const { left, bottom } = button.getBoundingClientRect();
    menu.style.top = `${bottom + 6}px`;
    menu.style.left = `${Math.max(8, Math.min(left, document.documentElement.clientWidth - menu.offsetWidth - 8))}px`;
  });
  menu.addEventListener("click", (event) => {
    if (event.target.closest("button")) menu.hidePopover();
  });
}
