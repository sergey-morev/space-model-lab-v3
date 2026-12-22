// Headless check of the sandbox scenes. Run: node sandbox/check.js
import { APP_CONFIG } from "../src/config.js";
import { integrateStep } from "../src/physics/integrator.js";
import { computeTotalEnergy } from "../src/simulation/diagnostics.js";
import { SCENES, circularOrbitVelocity, decodeBodies, encodeBodies, largestSeparation, makeTwin } from "./world.js";

const results = [];
const check = (name, pass, detail) => results.push({ name, pass: Boolean(pass), detail });
const dt = APP_CONFIG.physics.timeStep;

for (const [id, scene] of Object.entries(SCENES)) {
  const first = scene.bodies();
  const energy = computeTotalEnergy(first);
  let bodies = first;
  let twin = scene.twin ? makeTwin(first) : null;
  let peak = 0;
  for (let step = 1; step <= 12000; step += 1) {
    bodies = integrateStep(bodies).bodies;
    if (twin) twin = integrateStep(twin).bodies;
    if (step % 20 === 0) peak = Math.max(peak, Math.abs((computeTotalEnergy(bodies) - energy) / energy));
    // Published period of the figure-eight orbit: 6.32591398.
    if (id === "eight" && step === Math.round(6.32591398 / dt)) {
      const miss = largestSeparation(bodies, first);
      check("eight returns to its start after one period", miss < 0.01, miss.toExponential(2));
    }
  }
  check(`${id}: energy drift to t=12`, peak <= APP_CONFIG.tolerances.relativeEnergyDrift, peak.toExponential(2));
  if (twin) check(`${id}: twins separate`, largestSeparation(bodies, twin) > 0.4, largestSeparation(bodies, twin).toFixed(3));
  if (id === "binary") {
    const radius = Math.hypot(bodies[2].position.x, bodies[2].position.y);
    check("binary: planet stays in orbit", radius > 1.2 && radius < 2.2, radius.toFixed(3));
  }
  const decoded = decodeBodies(encodeBodies(first));
  check(`${id}: link round trip`, decoded && largestSeparation(first, decoded) < 1e-9, `${decoded?.length} bodies`);
}

const star = { mass: 1, position: { x: 0.2, y: -0.1 }, velocity: { x: 0.3, y: 0 } };
const position = { x: 0.9, y: -0.1 };
let pair = [star, { mass: 0.03, position, velocity: circularOrbitVelocity([star], position, 0.03) }];
let widest = 0;
for (let step = 0; step < 5000; step += 1) {
  pair = integrateStep(pair).bodies;
  widest = Math.max(widest, Math.abs(largestSeparation([pair[0]], [pair[1]]) - 0.7));
}
check("tap gives a circular orbit around a moving star", widest < 1e-4, widest.toExponential(2));

for (const text of ["", "1,2,3", "1,0,0,0,x", "-1,0,0,0,0", "1,0,0,0,1e9", "1,,0,0,0", Array(31).fill("1,0,0,0,0").join(";")]) {
  check(`rejects bad link "${text.slice(0, 12)}"`, decodeBodies(text) === null, "");
}

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
