// The line at the bottom of the map: how far an orbit has turned, and how far Einstein's formula says it should.
import { SOLVERS, solverOf } from "../physics/solvers/index.js";
import { farthestApart } from "../simulation/apart.js";
import { lawName } from "../simulation/compare.js";

const CENTURY = 36525; // days
const MINUTE = Math.PI / 180 / 60;

function angleText(angle) {
  const size = Math.abs(angle) / MINUTE;
  const [value, unit] = size >= 60 ? [size / 60, "°"] : size >= 1 ? [size, "′"] : [size * 60, "″"];
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return Number(value.toFixed(digits)) === 0 ? "0″" : `${angle < 0 ? "-" : ""}${Number(value.toFixed(digits)).toLocaleString("en-US")}${unit}`;
}

// How long one turn takes, in days: measured, or from the ellipse until then.
const daysOf = ({ last, period }, daysPerUnit) => (period ?? 2 * Math.PI * Math.sqrt((last.width / (1 - last.e ** 2)) ** 3 / last.mass)) * (daysPerUnit ?? NaN);

// Large angles are told per turn, small ones per century or per year, as astronomers do.
function rateFor(largest, days) {
  const perCentury = days > 0 && largest < MINUTE;
  const yearly = largest * CENTURY / days > 1; // more than 57 degrees per century
  return (angle) => (!perCentury ? `${angleText(angle)} per turn` : yearly ? `${angleText(angle * CENTURY / 100 / days)} per year` : `${angleText(angle * CENTURY / days)} per century`);
}

// Both laws side by side, in the same unit.
function compareText(simulation) {
  const { turning, twinTurning, twinLaw, bodies, daysPerUnit } = simulation;
  const name = bodies.find(({ id }) => id === turning.id)?.name;
  const both = [turning, twinTurning];
  if (!name || both.some((item) => !item?.last)) return "";
  if (both.some(({ bound }) => !bound)) return `${name} is not on a closed orbit, so the two laws cannot be compared`;
  if (both.some(({ round }) => round)) return `${name}: the orbit is almost a circle, so nothing shows whether it turns`;
  const passes = Math.min(...both.map((item) => item.passes));
  if (!passes) return `${name}: two close passes are needed to compare the turn of its orbit`;
  const [own, other] = both.map((item) => item.turned / item.passes);
  const rate = rateFor(Math.max(Math.abs(own), Math.abs(other)), daysOf(turning, daysPerUnit));
  return `${name}, its orbit turns · ${lawName(solverOf(simulation).id)}: ${rate(own)} · ${lawName(twinLaw)} (pale): ${rate(other)} · seen over ${passes} ${passes === 1 ? "turn" : "turns"}`;
}

// The simple way beside the precise one: how far a body is from where it belongs, and what the energy says about it.
function apartText(simulation, selected) {
  const found = farthestApart(simulation, selected ?? simulation.watch);
  if (!found) return "Nothing here circles anything, so there is no place to compare";
  const { energy } = simulation.apart;
  const turns = Math.abs(found.angle) / (2 * Math.PI);
  const place = turns < 1 ? angleText(Math.abs(found.angle)) : `${turns.toFixed(1)} turns`;
  const parts = energy > 1e-12 ? Number((1 / energy).toPrecision(2)) : Infinity;
  const told = parts === Infinity ? "the energy has not changed" : parts < 10 ? "the energy is wrong too" : `the energy was never wrong by more than 1 part in ${parts.toLocaleString("en-US", parts < 1e6 ? {} : { notation: "compact", compactDisplay: "long" })}`;
  if (found.parted) return `${found.name} goes another way than its pale copy, so an angle says nothing: after a close encounter a tiny error grows fast · ${told}`;
  return `${found.name} is ${place === "0″" ? "where it belongs" : `${place} ${found.angle < 0 ? "behind" : "ahead of"} its pale copy`} · ${told}`;
}

function turnText({ turning, bodies, daysPerUnit }) {
  const name = bodies.find(({ id }) => id === turning.id)?.name;
  if (!name || !turning.last) return "";
  if (!turning.bound) return `${name} is not on a closed orbit`;
  if (turning.round) return `${name}: the orbit is almost a circle, so nothing shows whether it turns`;
  const perTurn = turning.passes ? turning.turned / turning.passes : null;
  const rate = rateFor(Math.max(Math.abs(perTurn ?? 0), turning.expected ?? 0), daysOf(turning, daysPerUnit));
  const parts = [perTurn === null ? `${name}: two close passes are needed to see its orbit turn` : `${name}: orbit turns by ${rate(perTurn)}, seen over ${turning.passes} ${turning.passes === 1 ? "turn" : "turns"}`];
  if (turning.expected) parts.push(`Einstein's part should be ${rate(turning.expected)}`);
  else if (turning.strong) parts.push("gravity is too strong here for Einstein's formula of 1915");
  return parts.join(" · ");
}

export function initTurnPanel(document) {
  const panel = document.getElementById("turn-panel");
  const readout = document.getElementById("turn-readout");
  return function update(simulation, chosen, selected = null) {
    const solver = solverOf(simulation);
    const beside = SOLVERS.find(({ id }) => id === simulation.twinLaw);
    const trouble = solver.trouble?.(simulation.bodies, simulation) || beside?.trouble?.(simulation.twin, simulation);
    const text = simulation.waves || simulation.lens || simulation.nebula ? ""
      : trouble ? trouble
        : simulation.apart ? apartText(simulation, selected)
        : simulation.turning && (simulation.watch || beside || solver.id === "einstein" || (chosen && solver.id === "precise")) ? (beside ? compareText : turnText)(simulation) : "";
    panel.hidden = !text;
    if (readout.textContent !== text) readout.textContent = text;
  };
}
