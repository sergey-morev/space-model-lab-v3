// The row above the map holds what is used all the time. All scenes and the rarer tools are in two menus, which the browser opens and
// closes; this puts them under the row and closes them after a choice. Where the row is too narrow for a group, it moves into Tools.
// A browser without popovers shows everything in the row, which then wraps.
const GROUPS = [["zoom-group", 760], ["add-group", 1120], ["body-group", 1560], ["how-button", 900]]; // in their order, each with the width of the page it needs, in pixels
const STAYS = "#zoom-in, #zoom-out"; // pressed several times in a row

export function initMenus(document) {
  const byId = (id) => document.getElementById(id);
  const [bar, scenes, tools] = ["command-bar", "scene-menu", "tools-menu"].map(byId);
  const pairs = [[byId("scenes-button"), scenes], [byId("tools-button"), tools]];
  if (typeof tools.showPopover !== "function") {
    for (const [button] of pairs) button.hidden = true;
    return;
  }

  const first = tools.firstElementChild;
  let arranged = "";
  function arrange() {
    const width = document.documentElement.clientWidth;
    const fits = GROUPS.map(([, needed]) => width >= needed);
    if (fits.join() === arranged) return; // a phone reports a new size whenever its address bar slides away
    arranged = fits.join();
    tools.hidePopover();
    GROUPS.forEach(([id], i) => (fits[i] ? bar.insertBefore(byId(id), pairs[1][0]) : tools.insertBefore(byId(id), id === "how-button" ? null : first)));
  }
  arrange();
  document.defaultView.addEventListener("resize", arrange);

  for (const [button, menu] of pairs) {
    menu.addEventListener("toggle", (event) => {
      if (event.newState !== "open") return;
      const top = bar.getBoundingClientRect().bottom + 4;
      menu.style.top = `${top}px`;
      menu.style.maxHeight = `calc(100dvh - ${top + 8}px)`;
      menu.style.left = `${Math.max(8, Math.min(button.getBoundingClientRect().left, document.documentElement.clientWidth - menu.offsetWidth - 8))}px`;
      const open = menu.querySelector("[id^=scene-][aria-pressed=true]");
      if (open) menu.scrollTop += open.getBoundingClientRect().top - menu.getBoundingClientRect().top - menu.clientHeight / 2;
    });
    menu.addEventListener("click", (event) => {
      if (event.target.closest("button") && !event.target.closest(STAYS)) menu.hidePopover();
    });
    menu.addEventListener("change", () => menu.hidePopover());
  }
}
