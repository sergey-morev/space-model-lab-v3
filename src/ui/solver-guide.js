// Fills the list of ways to compute gravity and explains them: what each way to compute gravity does, what it is for, what it cannot do and what it costs. The words live with the solvers.
const PARTS = [["What it does", "what"], ["What it is for", "why"], ["What it cannot do", "limits"], ["What it costs", "price"]];

export function initSolverGuide(document, solvers) {
  for (const solver of solvers) {
    const option = document.createElement("option");
    [option.value, option.textContent] = [solver.id, solver.name];
    document.getElementById("gravity-solver").append(option);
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
}
