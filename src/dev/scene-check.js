// Headless check of the scenes and body edits. Run: node src/dev/scene-check.js
import { readFileSync } from "node:fs";
import { APP_CONFIG } from "../config.js";
import { integrateStep } from "../physics/integrator.js";
import { computeTotalEnergy } from "../simulation/diagnostics.js";
import {
  MAX_BODIES, addBody, decodeBodies, encodeBodies, largestSeparation, makeTwin, moveBody, removeBody
} from "../simulation/edit.js";
import { SCENES } from "../simulation/scenes.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const dt = APP_CONFIG.physics.timeStep;
const distance = (a, b) => Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
const run = (bodies, steps, watch) => {
  let current = bodies;
  for (let step = 1; step <= steps; step += 1) {
    current = integrateStep(current).bodies;
    watch?.(current, step);
  }
  return current;
};

const markup = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const tabs = [...markup.matchAll(/id="scene-([^"]+)" type="button"/g)].map((match) => match[1]);
check("the page has one tab per scene, in order", tabs.join() === SCENES.map((scene) => scene.id).join(), tabs.length);

for (const { id, bodies: first, twin: hasTwin } of SCENES.filter((scene) => scene.bodies.length)) {
  const energy = computeTotalEnergy(first);
  let peak = 0;
  let twin = makeTwin(first);
  const last = run(first, 12000, (bodies, step) => {
    if (hasTwin) twin = integrateStep(twin).bodies;
    if (step % 20 === 0) peak = Math.max(peak, Math.abs((computeTotalEnergy(bodies) - energy) / energy));
    // Published period of the figure-eight orbit: 6.32591398.
    if (id === "figure-eight" && step === Math.round(6.32591398 / dt)) {
      const miss = largestSeparation(bodies, first);
      check("figure-eight returns to its start after one period", miss < 0.01, miss.toExponential(2));
    }
  });
  check(`${id}: energy drift to t=12`, peak <= APP_CONFIG.tolerances.relativeEnergyDrift, peak.toExponential(2));
  if (hasTwin) check(`${id}: twins separate`, largestSeparation(last, twin) > 0.4, largestSeparation(last, twin).toFixed(3));
  if (id === "two-suns") {
    const radius = Math.hypot(last[2].position.x, last[2].position.y);
    check("two-suns: planet stays in orbit", radius > 1.2 && radius < 2.2, radius.toFixed(3));
  }
  const decoded = decodeBodies(encodeBodies(first));
  check(`${id}: link round trip`, decoded && largestSeparation(first, decoded) < 1e-9);
}

const star = { id: "star", mass: 1, position: { x: 0.2, y: -0.1 }, velocity: { x: 0.3, y: 0 } };
const spread = (pair) => {
  const radius = distance(pair[0], pair[1]);
  let widest = 0;
  run(pair, 5000, (bodies) => { widest = Math.max(widest, Math.abs(distance(bodies[0], bodies[1]) - radius)); });
  return widest;
};
const placed = addBody([star], 0.03, { x: 0.9, y: -0.1 });
check("a tapped body gets a circular orbit around a moving star", spread(placed) < 1e-4, spread(placed).toExponential(2));

const before = JSON.stringify(placed);
const moved = moveBody(placed, "added-1", { x: 0.2, y: 1.1 });
check("a dragged planet lands where it was dropped", moved[1].position.x === 0.2 && moved[1].position.y === 1.1);
check("a dragged planet gets a circular orbit there", spread(moved) < 1e-4, spread(moved).toExponential(2));
check("dragging leaves the other bodies and the input unchanged", moved[0] === star && JSON.stringify(placed) === before);

const dragged = moveBody(placed, "star", { x: 0, y: 0.5 });
check("a dragged star keeps its velocity", dragged[0].position.y === 0.5 && dragged[0].velocity === star.velocity);

const lone = addBody([], 1, { x: 0, y: 0 });
check("a first body starts at rest", lone[0].velocity.x === 0 && lone[0].velocity.y === 0);
check("a thrown body keeps the given velocity", addBody([star], 1, { x: 1, y: 1 }, { x: 0.5, y: -2 })[1].velocity.y === -2);
const three = addBody(addBody(placed, 1, { x: 3, y: 3 }), 1, { x: -3, y: 3 });
const refilled = addBody(removeBody(three, "added-2"), 1, { x: 5, y: 5 });
check("body ids stay unique after a delete", new Set(refilled.map((item) => item.id)).size === 4);

for (const text of ["", "1,2,3", "1,0,0,0,x", "-1,0,0,0,0", "1,0,0,0,1e9", "1,,0,0,0", Array(MAX_BODIES + 1).fill("1,0,0,0,0").join(";")]) {
  check(`rejects bad link "${text.slice(0, 12)}"`, decodeBodies(text) === null);
}

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
