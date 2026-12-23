// Fills the list of ways to compute gravity and explains each: what it does, what it is for, what it cannot do and what it
// costs. The words live with the solvers. Returns a function that shows what is in use on a map.
import { solverOf, worksOn } from "../physics/solvers/index.js";

const PARTS = [["What it does", "what"], ["What it is for", "why"], ["What it cannot do", "limits"], ["What it costs", "price"]];

export function initSolverGuide(document, solvers) {
  const list = document.getElementById("gravity-solver");
  for (const solver of solvers) {
    const option = document.createElement("option");
    [option.value, option.textContent] = [solver.id, solver.name];
    list.append(option);
    const title = document.createElement("h3");
    title.textContent = solver.name;
    document.getElementById("solver-guide").append(title);
    for (const [heading, field] of PARTS) {
      const entry = document.createElement("p");
      const label = document.createElement("strong");
      label.textContent = `${heading}. `;
      entry.append(label, solver[field]);
      document.getElementById("solver-guide").append(entry);
    }
  }
  return function update(simulation) {
    solvers.forEach((solver, i) => { list.options[i].disabled = !worksOn(solver, simulation); });
    const { id } = solverOf(simulation);
    if (list.value !== id && document.activeElement !== list) list.value = id;
  };
}
