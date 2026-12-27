// The Measure panel: distance of a body from what it circles, a stopwatch, a planet at a chosen distance, the mass of the star.
import { averageOf, closest, elapsed, pairOf, starOf, unitOf } from "../simulation/measure.js";

const KM = 149597870.7; // in one AU
const YEAR = 365.25;

// always: also where the distance is long, so that all moons of a planet can be compared.
export const distanceText = (au, always = false) => (!Number.isFinite(au) ? "n/a" : always || au < 1e-3 ? `${Number((au * KM).toPrecision(4)).toLocaleString("en-US")} km` : `${au.toFixed(au < 0.1 ? 5 : au < 100 ? 3 : 1)} AU`);
export function timeText(days) {
  if (days < 2) return `${(days * 24).toFixed(2)} hours`;
  return `${days.toFixed(1)} days = ${(days / YEAR).toFixed(3)} years`;
}
// A comma is a decimal point in many countries.
// thousands: in kilometers 120,000 is a whole number.
export const numberFrom = (value, thousands = false) => {
  const typed = value.trim();
  if (typed === "") return NaN;
  return Number(thousands && /^\d{1,3}([, ]\d{3})+$/.test(typed) ? typed.replace(/[, ]/g, "") : typed.replace(",", "."));
};

export function initMeasurePanel({ document, state, onToggleMeasure, onPick, onStopwatch, onClear, onAddAt, onSetMass }) {
  const element = (id) => document.getElementById(id);
  const text = (id, value) => {
    if (element(id).textContent !== value) element(id).textContent = value;
  };
  const list = element("measure-body");
  let listed = "";
  let offered = "AU"; // what the distance in the field was chosen for

  element("toggle-measure").addEventListener("click", onToggleMeasure);
  element("stopwatch").addEventListener("click", onStopwatch);
  element("stopwatch-clear").addEventListener("click", onClear);
  list.addEventListener("change", () => onPick(list.value || null));
  for (const [form, field, handler] of [["add-at", "add-at-distance", onAddAt], ["star-mass", "star-mass-value", onSetMass]]) {
    element(form).addEventListener("submit", (event) => {
      event.preventDefault();
      handler(numberFrom(element(field).value, field === "add-at-distance" && unitOf(state.simulation).name === "km"));
    });
  }

  function fillList(bodies) {
    const key = bodies.map(({ id, name }) => `${id}:${name}`).join("|");
    if (key === listed) return;
    listed = key;
    list.replaceChildren(...[{ id: "", name: "Choose a body" }, ...bodies].map(({ id, name }) => Object.assign(document.createElement("option"), { value: id, textContent: name })));
  }

  return function update() {
    const { simulation, ui } = state;
    const open = Boolean(ui.measuring && simulation.measurable);
    element("toggle-measure").hidden = !simulation.measurable;
    element("toggle-measure").setAttribute("aria-pressed", String(open));
    element("measure-panel").hidden = !open;
    if (!open) return;
    fillList(simulation.bodies);
    if (list.value !== (ui.selectedBodyId ?? "")) list.value = ui.selectedBodyId ?? "";
    const { measure } = simulation;
    const pair = pairOf(simulation);
    const unit = unitOf(simulation);
    const show = (value) => (pair ? distanceText(value * simulation.au, unit.name === "km") : "n/a");
    const average = measure && averageOf(measure);
    text("measure-from", pair ? `Distance from ${pair.center.name}` : ui.selectedBodyId ? "It circles nothing here" : "Distance");
    text("measure-now", show(pair?.far));
    text("measure-nearest", show(measure?.nearest));
    text("measure-farthest", show(measure?.farthest));
    text("measure-average", pair && average === null ? "after a full turn" : show(average));
    const running = Boolean(measure) && measure.started !== null && measure.stopped === null;
    text("stopwatch-value", timeText(elapsed(simulation) * simulation.daysPerUnit));
    text("stopwatch", running ? "Stop" : "Start");
    element("stopwatch").disabled = !pair;
    element("stopwatch-clear").disabled = !measure || measure.started === null;
    const star = starOf(simulation);
    text("add-at-label", star ? `New orbit around ${star.name}, ${unit.name}` : `New orbit, ${unit.name}`);
    // The field starts with a distance that fits: 4 AU from a star, near a planet twice the smallest orbit.
    const fits = unit.name === "km" && star ? star.name : unit.name;
    if (fits !== offered) {
      offered = fits;
      element("add-at-distance").value = unit.name === "km" && star ? String(Number((2 * closest(simulation, star, ui.newObject) * simulation.au * unit.size).toPrecision(2))) : "4";
    }
    text("star-mass-label", star ? `Mass of ${star.name}, Suns` : "Mass, Suns");
  };
}
