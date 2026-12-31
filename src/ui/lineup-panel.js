// The line under a row of things in one scale: how wide the one in the middle is, a button to the next and a slider.
export function initLineupPanel(document, { onSlide, onNext }) {
  const [panel, readout, slider, next] = ["lineup-panel", "lineup-readout", "lineup-along", "lineup-next"].map((id) => document.getElementById(id));
  slider.addEventListener("input", () => onSlide(Number(slider.value)));
  next.addEventListener("click", onNext);

  return function update(look) {
    panel.hidden = !look;
    if (!look) return;
    const { along, last, text, end } = look;
    slider.max = String(last);
    if (Number(slider.value) !== along) slider.value = String(along);
    if (readout.textContent !== text) {
      readout.textContent = text;
      slider.setAttribute("aria-valuetext", text);
    }
    const word = end ? "Start again" : "Next larger";
    if (next.textContent !== word) Object.assign(next, { textContent: word, title: end ? "Move the view back to the smallest one" : "Move the view to the next larger one" });
  };
}
