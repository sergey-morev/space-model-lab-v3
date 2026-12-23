// The line at the bottom of the map: how far an orbit has turned, and how far Einstein's formula says it should.
import { solverOf } from "../physics/solvers/index.js";

const CENTURY = 36525; // days
const MINUTE = Math.PI / 180 / 60;

export function angleText(angle) {
  const size = Math.abs(angle) / MINUTE;
  const [value, unit] = size >= 60 ? [size / 60, "°"] : size >= 1 ? [size, "′"] : [size * 60, "″"];
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return Number(value.toFixed(digits)) === 0 ? "0″" : `${angle < 0 ? "-" : ""}${Number(value.toFixed(digits)).toLocaleString("en-US")}${unit}`;
}

export function turnText({ turning, bodies, daysPerUnit }) {
  const name = bodies.find(({ id }) => id === turning.id)?.name;
  if (!name || !turning.last) return "";
  if (!turning.bound) return `${name} is not on a closed orbit`;
  if (turning.round) return `${name}: the orbit is almost a circle, so nothing shows whether it turns`;
  const perTurn = turning.passes ? turning.turned / turning.passes : null;
  const days = (turning.period ?? 2 * Math.PI * Math.sqrt((turning.last.width / (1 - turning.last.e ** 2)) ** 3 / turning.last.mass)) * (daysPerUnit ?? NaN);
  // Large angles are told per turn, small ones per century or per year, as astronomers do.
  const perCentury = days > 0 && Math.max(Math.abs(perTurn ?? 0), turning.expected ?? 0) < MINUTE;
  const yearly = Math.max(Math.abs(perTurn ?? 0), turning.expected ?? 0) * CENTURY / days > 1; // more than 57 degrees per century
  const rate = (angle) => (!perCentury ? `${angleText(angle)} per turn` : yearly ? `${angleText(angle * CENTURY / 100 / days)} per year` : `${angleText(angle * CENTURY / days)} per century`);
  const parts = [perTurn === null ? `${name}: two close passes are needed to see its orbit turn` : `${name}: orbit turns by ${rate(perTurn)}, seen over ${turning.passes} ${turning.passes === 1 ? "turn" : "turns"}`];
  if (turning.expected) parts.push(`Einstein's part should be ${rate(turning.expected)}`);
  return parts.join(" · ");
}

export function initTurnPanel(document) {
  const panel = document.getElementById("turn-panel");
  const readout = document.getElementById("turn-readout");
  return function update(simulation) {
    const solver = solverOf(simulation);
    const trouble = solver.trouble?.(simulation.bodies, simulation);
    const text = simulation.waves || simulation.lens || simulation.nebula ? ""
      : trouble ? trouble
        : simulation.turning && (simulation.watch || solver.id !== "newton") ? turnText(simulation) : "";
    panel.hidden = !text;
    if (readout.textContent !== text) readout.textContent = text;
  };
}
