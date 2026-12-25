// The menu next to a body: right button of the mouse, or a finger that rests on it. Its buttons press those of the toolbar,
// which act on the selected body, so both ways do the same. A browser without popovers has the toolbar only.
export function initBodyMenu(document) {
  const element = (id) => document.getElementById(id);
  const menu = element("body-menu");
  if (typeof menu.showPopover !== "function") {
    menu.hidden = true;
    return { open() {} };
  }
  const close = () => { if (menu.matches(":popover-open")) menu.hidePopover(); };

  for (const [from, to] of [["menu-duplicate", "duplicate-body"], ["menu-delete", "delete-body"]]) {
    element(from).addEventListener("click", () => {
      close();
      element(to).click();
    });
  }
  document.addEventListener("pointerdown", (event) => { if (!menu.contains(event.target)) close(); }, true);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });

  return {
    open({ name, id }, { x, y }) {
      element("body-menu-name").textContent = name ?? id;
      if (!menu.matches(":popover-open")) menu.showPopover();
      const { clientWidth, clientHeight } = document.documentElement;
      menu.style.left = `${Math.max(8, Math.min(x + 12, clientWidth - menu.offsetWidth - 8))}px`;
      menu.style.top = `${Math.max(8, Math.min(y + 12, clientHeight - menu.offsetHeight - 8))}px`;
      element("menu-duplicate").focus({ preventScroll: true });
    }
  };
}
