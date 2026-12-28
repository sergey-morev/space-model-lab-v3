// The way into the world of a planet and back, and the button that brings its moon close, on the map.
export function initWorldBar(document, { onEnter, onBack, onClose, onRhythm, onReal }) {
  const [bar, enter, back, days, close, rhythm, real, scale] = ["world-bar", "world-enter", "world-back", "world-days", "world-close", "world-rhythm", "world-real", "world-scale"].map((id) => document.getElementById(id));
  const show = (item, shown) => { if (item.hidden === shown) item.hidden = !shown; };
  const write = (item, text) => { if (item.textContent !== text) item.textContent = text; };

  // nearer: what the button says that brings a moon close or puts it back.
  // marked: the button for the rings of Saturn, with its words and whether it is on.
  // sizes: whether everything is drawn in one scale, and the line about it.
  function update({ enter: offer, days: passed }, nearer = null, marked = null, sizes = null) {
    const inside = passed !== null;
    // A keyboard stays on the bar when its button gives way to the other one.
    const focused = bar.contains(document.activeElement);
    show(bar, inside || Boolean(offer) || Boolean(nearer) || Boolean(marked) || Boolean(sizes));
    show(close, Boolean(nearer));
    if (nearer) write(close, nearer);
    show(rhythm, Boolean(marked));
    if (marked) {
      write(rhythm, marked.text);
      rhythm.setAttribute("aria-pressed", String(marked.on));
    }
    show(real, Boolean(sizes));
    show(scale, Boolean(sizes));
    if (sizes) {
      real.setAttribute("aria-pressed", String(sizes.on));
      write(scale, sizes.line);
    }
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
  close.addEventListener("click", (event) => { if (event.detail < 2) onClose(); });
  rhythm.addEventListener("click", (event) => { if (event.detail < 2) onRhythm(); });
  real.addEventListener("click", (event) => { if (event.detail < 2) onReal(); });
  return update;
}
