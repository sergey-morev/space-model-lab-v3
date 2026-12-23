import { NEBULAE, speedKmS } from "../simulation/nebulae.js";

// The timeline under a nebula: drag it to any year.
export function initNebulaPanel(document, onYears) {
  const panel = document.getElementById("nebula-panel");
  const readout = document.getElementById("nebula-readout");
  const slider = document.getElementById("nebula-years");
  let kind = null;
  slider.addEventListener("input", () => onYears(Number(slider.value)));
  document.getElementById("nebula-today").addEventListener("click", () => onYears(NEBULAE[kind].today));

  return function update({ nebula, time }) {
    panel.hidden = !nebula;
    kind = nebula;
    if (!nebula) return;
    const { end, radius, yearsPerUnit, dateText, detail } = NEBULAE[nebula];
    const years = time * yearsPerUnit;
    slider.max = String(end);
    slider.value = String(Math.round(years));
    const across = 2 * radius(years);
    const text = detail ? `${dateText(years)} · ${detail(years)}` : `${dateText(years)} · ${across.toFixed(across < 3 ? 2 : across < 100 ? 1 : 0)} light-years long · edge moves at ${Number(speedKmS(nebula, Math.max(1, years)).toPrecision(2)).toLocaleString("en-US")} km/s`;
    if (readout.textContent !== text) readout.textContent = text;
    slider.setAttribute("aria-valuetext", text);
  };
}
