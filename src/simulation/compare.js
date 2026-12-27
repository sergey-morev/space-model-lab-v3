// The same start by two laws of gravity at once. The bodies of the map follow the one chosen in the toolbar, a pale copy the other one.
// Both take the same steps on the same clock, so that all that differs comes from the law.
import { SOLVERS, solverOf } from "../physics/solvers/index.js";
import { createTurning, stepTurning } from "./turning.js";

export const LAW = "law"; // what a start says instead of "twin" when its second map follows another law
const PALE = "#dfe7f2";

export const lawName = (id) => SOLVERS.find((solver) => solver.id === id)?.name ?? "";

// Einstein beside Newton. The simple way of computing gets the precise one beside it, which shows its own error.
export const otherLaw = (map) => (solverOf(map).id === "precise" ? "einstein" : "precise");

export const makeCopy = (bodies) => bodies.map((body) => ({ ...body }));

// The map as the copy feels it.
export const mapOfCopy = (simulation) => (simulation.twinLaw ? { ...simulation, solver: simulation.twinLaw } : simulation);

// The orbit of the copy is measured like the one of the map, from the same moment on.
export function measureCopy(simulation) {
  const { twinLaw, twin, turning, time, lightSpeed } = simulation;
  if (!twinLaw || !turning) return;
  if (simulation.twinTurning?.beside !== turning) simulation.twinTurning = { ...createTurning(turning.id), beside: turning };
  stepTurning({ turning: simulation.twinTurning, bodies: twin, time, lightSpeed });
}

// The copy as bodies to draw, with names and lines of their own.
export const paleBodies = ({ twinLaw, twin }) => (twinLaw && twin ? twin.map((body) => ({ ...body, id: `${body.id} by ${twinLaw}`, name: `${body.name}, ${lawName(twinLaw)}`, color: PALE, trail: PALE })) : []);

export function compareHint(simulation) {
  const simple = solverOf(simulation).id === "newton";
  return `The same start twice: in color by ${simple ? "Newton, the simple way" : lawName(solverOf(simulation).id)}, pale by ${lawName(simulation.twinLaw)}. ${simple ? "What differs is an error of computing, not nature. The line below measures it; a higher speed shows it sooner." : simulation.compared}`;
}
