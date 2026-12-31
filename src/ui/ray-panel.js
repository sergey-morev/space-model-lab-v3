// The line under the ray of light: how far it is turned, a slider for the aim and a button for many rays.
export function initRayPanel(document, { onAim, onMany }) {
  const [panel, readout, slider, many] = ["ray-panel", "ray-readout", "ray-aim", "ray-many"].map((id) => document.getElementById(id));
  slider.addEventListener("input", () => onAim(Number(slider.value)));
  many.addEventListener("click", onMany);

  return function update(look) {
    panel.hidden = !look;
    if (!look) return;
    if (Number(slider.value) !== look.aim) slider.value = String(look.aim);
    many.setAttribute("aria-pressed", String(look.many));
    if (readout.textContent !== look.text) {
      readout.textContent = look.text;
      slider.setAttribute("aria-valuetext", look.text);
    }
  };
}
