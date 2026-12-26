// The way into the world of a planet and back, on the map.
export function initWorldBar(document, { onEnter, onBack }) {
  const [bar, enter, back, days] = ["world-bar", "world-enter", "world-back", "world-days"].map((id) => document.getElementById(id));
  const show = (item, shown) => { if (item.hidden === shown) item.hidden = !shown; };
  const write = (item, text) => { if (item.textContent !== text) item.textContent = text; };

  function update({ enter: offer, days: passed }) {
    const inside = passed !== null;
    // A keyboard stays on the bar when its button gives way to the other one.
    const focused = bar.contains(document.activeElement);
    show(bar, inside || Boolean(offer));
    show(enter, Boolean(offer));
    show(back, inside);
    show(days, inside);
    if (offer) write(enter, offer);
    if (inside) write(days, `Day ${passed.toFixed(1)} here`);
    if (focused && document.activeElement?.hidden) (inside ? back : enter).focus({ preventScroll: true });
  }

  // A quick second press on the same place must not lead straight back out.
  enter.addEventListener("click", (event) => { if (event.detail < 2) onEnter(); });
  back.addEventListener("click", (event) => { if (event.detail < 2) onBack(); });
  return update;
}
