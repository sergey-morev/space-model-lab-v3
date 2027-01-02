// The line under the picture of a black hole: from where we look, a slider for the tilt, and buttons for names and straight light.
export function initHolePanel(document, { onTilt, onNames, onStraight }) {
  const [panel, readout, slider, names, straight] = ["hole-panel", "hole-readout", "hole-tilt", "hole-names", "hole-straight"].map((id) => document.getElementById(id));
  slider.addEventListener("input", () => onTilt(Number(slider.value)));
  names.addEventListener("click", onNames);
  straight.addEventListener("click", onStraight);

  return function update(look) {
    panel.hidden = !look;
    if (!look) return;
    if (Number(slider.value) !== look.tilt) slider.value = String(look.tilt);
    names.setAttribute("aria-pressed", String(look.names));
    straight.setAttribute("aria-pressed", String(look.straight));
    if (readout.textContent !== look.text) {
      readout.textContent = look.text;
      slider.setAttribute("aria-valuetext", look.text);
    }
  };
}
