// The Measure panel: distance of a body from what it circles, a stopwatch, a planet at a chosen distance, the mass of the star.
import { EARTHS_IN_SUN } from "../objects/catalog.js";
import { averageOf, closest, elapsed, pairOf, starOf, unitOf } from "../simulation/measure.js";
import { ALIKE, weigh } from "../simulation/weigh.js";

const KM = 149597870.7; // in one AU
const YEAR = 365.25;

// always: also where the distance is long, so that all moons of a planet can be compared.
export const distanceText = (au, always = false) => (!Number.isFinite(au) ? "n/a" : always || au < 1e-3 ? `${Number((au * KM).toPrecision(4)).toLocaleString("en-US")} km` : `${au.toFixed(au < 0.1 ? 5 : au < 100 ? 3 : 1)} AU`);
export function timeText(days) {
  if (days < 2) return `${(days * 24).toFixed(2)} hours`;
  const years = days / YEAR;
  return `${days.toFixed(days < 100 ? 2 : 1)} days = ${years.toFixed(years < 0.1 ? 5 : 3)} years`;
}
// Near a planet in both units, so that Kepler's law can be used with either.
const bothUnits = (au) => `${distanceText(au, true)}\n${au < 1e-3 ? au.toPrecision(3) : au.toFixed(5)} AU`;

const four = (value) => value.toLocaleString("en-US", { maximumSignificantDigits: 4 });
function massText(suns, small) {
  const value = four(small ? suns * EARTHS_IN_SUN : suns);
  return `${value} ${small ? "Earth" : "Sun"}${value === "1" ? "" : "s"}`;
}
const turnTime = (days) => (days < 1 ? `${four(days * 24)} hours` : days < 1000 ? `${four(days)} days` : `${four(days / YEAR)} years`);

// The answer behind the button Weigh.
export function weighText(simulation) {
  const result = weigh(simulation);
  if (!result) return "";
  const { body, center, together, found, real, gap, why, inside, days, au } = result;
  const small = real < 0.01;
  const reason = {
    inside: `${inside?.name} is inside this orbit too, and an orbit weighs all that is inside.`,
    strong: "So close to a black hole Kepler's law itself no longer holds.",
    sun: "The Sun, outside this map, pulls too.",
    unknown: "This page cannot tell why. Often another body pulled on the orbit: then it is no scale."
  }[why];
  return `One turn of ${body.name}: ${turnTime(days)}. Average distance: ${distanceText(au, unitOf(simulation).name === "km")}. Mass of ${center.name}${together ? ` and ${body.name} together` : ""} from this orbit: ${massText(found, small)}. On this map it is ${massText(real, small)}.${
    Math.abs(gap) > ALIKE ? ` That is ${Math.abs(gap * 100).toFixed(Math.abs(gap) < 0.1 ? 1 : 0)}% too ${gap > 0 ? "much" : "little"}. ${reason}` : ""}`;
}
// A comma is a decimal point in many countries.
// thousands: in kilometers 120,000 is a whole number.
export const numberFrom = (value, thousands = false) => {
  const typed = value.trim();
  if (typed === "") return NaN;
  return Number(thousands && /^\d{1,3}([, ]\d{3})+$/.test(typed) ? typed.replace(/[, ]/g, "") : typed.replace(",", "."));
};

export function initMeasurePanel({ document, state, onToggleMeasure, onPick, onStopwatch, onClear, onWeigh, onAddAt, onSetMass }) {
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
  element("weigh").addEventListener("click", onWeigh);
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
    const show = (value) => (pair ? (unit.name === "km" && Number.isFinite(value) ? bothUnits : distanceText)(value * simulation.au) : "n/a");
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
    element("weigh").disabled = !measure?.turn;
    element("weigh").setAttribute("aria-pressed", String(Boolean(measure?.weighed)));
    text("weigh", pair ? `Weigh ${pair.center.name}` : "Weigh");
    text("weigh-text", measure?.weighed ? weighText(simulation) : !pair ? "" : measure?.turn ? "Work it out first, then press." : "The button wakes up after a full turn.");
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
