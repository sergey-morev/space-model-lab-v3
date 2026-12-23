// The Measure panel: distance of a body from what it circles, a stopwatch, a planet at a chosen distance, the mass of the star.
import { averageOf, elapsed, pairOf, starOf } from "../simulation/measure.js";

const KM = 149597870.7; // in one AU
const YEAR = 365.25;

export const distanceText = (au) => (!Number.isFinite(au) ? "n/a" : au < 1e-3 ? `${Number((au * KM).toPrecision(4)).toLocaleString("en-US")} km` : `${au.toFixed(au < 0.1 ? 5 : au < 100 ? 3 : 1)} AU`);
export function timeText(days) {
  if (days < 2) return `${(days * 24).toFixed(2)} hours`;
  return `${days.toFixed(1)} days = ${(days / YEAR).toFixed(3)} years`;
}
// A comma is a decimal point in many countries.
export const numberFrom = (value) => (value.trim() === "" ? NaN : Number(value.trim().replace(",", ".")));

export function initMeasurePanel({ document, state, onToggleMeasure, onPick, onStopwatch, onClear, onAddAt, onSetMass }) {
  const element = (id) => document.getElementById(id);
  const text = (id, value) => {
    if (element(id).textContent !== value) element(id).textContent = value;
  };
  const list = element("measure-body");
  let listed = "";

  element("toggle-measure").addEventListener("click", onToggleMeasure);
  element("stopwatch").addEventListener("click", onStopwatch);
  element("stopwatch-clear").addEventListener("click", onClear);
  list.addEventListener("change", () => onPick(list.value || null));
  for (const [form, field, handler] of [["add-at", "add-at-distance", onAddAt], ["star-mass", "star-mass-value", onSetMass]]) {
    element(form).addEventListener("submit", (event) => {
      event.preventDefault();
      handler(numberFrom(element(field).value));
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
    const show = (value) => (pair ? distanceText(value * simulation.au) : "n/a");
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
    text("add-at-label", star ? `New orbit around ${star.name}, AU` : "New orbit, AU");
    text("star-mass-label", star ? `Mass of ${star.name}, Suns` : "Mass, Suns");
  };
}
