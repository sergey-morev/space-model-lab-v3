// Headless check of clusters of galaxies. Run: node src/dev/clusters-check.js
import { APP_CONFIG } from "../config.js";
import { PALETTE } from "../objects/catalog.js";
import { clusterEnergy, createCluster, moveCluster } from "../simulation/clusters.js";
import { addBody, decodeBodies, encodeBodies, moveBody } from "../simulation/edit.js";
import { paceOf } from "../simulation/pace.js";
import { clusterFor, discsFor, prepare, rulesOf } from "../simulation/rules.js";
import { getScene } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { createAppState } from "../state.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const KM_S = 436.8 / Math.sqrt(1.35988e13); // one unit of speed: the speed around one Sun at a million light-years
const object = (id) => PALETTE.find((item) => item.id === id).object;
const isHalo = (body) => body.object.kind === "halo";
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const spread = (list) => Math.sqrt(list.reduce((sum, value) => sum + value * value, 0) / list.length);

function open(scene, given = scene.bodies) {
  const state = createAppState();
  const { simulation } = state;
  Object.assign(simulation, rulesOf(scene));
  simulation.bodies = prepare(given, simulation);
  Object.assign(simulation, { tides: null, twin: null, discs: discsFor(simulation), cluster: clusterFor(simulation), pace: paceOf(simulation.bodies, simulation.calm, simulation.heavy) });
  return state;
}
const million = ({ time, daysPerUnit }) => time * daysPerUnit / 365.25e6;
function run(state, until, watch) {
  const { simulation } = state;
  const energy = clusterEnergy(simulation.bodies);
  let drift = 0;
  while (million(simulation) < until) {
    stepSimulation(state);
    if (simulation.stepCount % 20 === 0) drift = Math.max(drift, Math.abs(clusterEnergy(simulation.bodies) / energy - 1));
    watch?.(simulation);
  }
  return drift;
}
const push = (bodies) => bodies.reduce(([x, y], body) => [x + body.mass * body.velocity.x, y + body.mass * body.velocity.y], [0, 0]);
const still = (bodies) => Math.hypot(...push(bodies)) / bodies.reduce((sum, body) => sum + body.mass * Math.hypot(body.velocity.x, body.velocity.y), 0);
const reachOf = ({ bodies, cluster }) => ({
  big: median(bodies.filter((body) => !isHalo(body)).map((body) => Math.hypot(body.position.x, body.position.y))),
  small: median(cluster.small.map((item) => Math.hypot(item.x, item.y)))
});

// Coma: published numbers, then five billion years.
const coma = open(getScene("coma"));
const [mass] = coma.simulation.bodies.filter(isHalo);
const inside = mass.mass * (9.46 / Math.hypot(9.46, mass.core)) ** 3;
check("Coma: mass inside 9.5 million light-years within 30% of 1,400 trillion Suns", Math.abs(inside / 1.4e15 - 1) < 0.3, `${(inside / 1e12).toFixed(0)} trillion`);
const speeds = ({ cluster }) => spread(cluster.small.filter((item) => Math.hypot(item.x, item.y) < 2 * mass.core).flatMap((item) => [item.vx, item.vy])) * KM_S;
const before = reachOf(coma.simulation);
const speedBefore = speeds(coma.simulation);
const comaDrift = run(coma, 5000);
const after = reachOf(coma.simulation);
check("Coma: galaxies move at about the published 1,000 to 1,100 km/s", [speedBefore, speeds(coma.simulation)].every((speed) => speed > 850 && speed < 1250), `${speedBefore.toFixed(0)}, then ${speeds(coma.simulation).toFixed(0)} km/s`);
check("Coma: invisible mass holds it together for five billion years", after.big < 1.4 * before.big && after.small < 1.25 * before.small, `median distance ${before.small.toFixed(1)}, then ${after.small.toFixed(1)}`);
check("Coma: energy holds", comaDrift <= APP_CONFIG.tolerances.relativeEnergyDrift, comaDrift.toExponential(2));
check("Coma: momentum holds", still(coma.simulation.bodies) < 1e-9);

const loose = open(getScene("coma-visible"));
const looseBefore = reachOf(loose.simulation);
const looseDrift = run(loose, 5000);
check("without invisible mass the same galaxies fly apart", reachOf(loose.simulation).big > 3 * looseBefore.big, `median distance ${looseBefore.big.toFixed(1)}, then ${reachOf(loose.simulation).big.toFixed(1)}`);
check("without invisible mass: energy holds", looseDrift <= APP_CONFIG.tolerances.relativeEnergyDrift, looseDrift.toExponential(2));
const ways = loose.simulation.bodies.reduce(([x, y], { position }) => { const twice = 2 * Math.atan2(position.y, position.x); return [x + Math.cos(twice), y + Math.sin(twice)]; }, [0, 0]);
check("they fly apart to all sides", Math.hypot(...ways) / loose.simulation.bodies.length < 0.45, (Math.hypot(...ways) / loose.simulation.bodies.length).toFixed(2));
const saved = open(getScene("coma-visible"), addBody(getScene("coma-visible").bodies, object("halo"), { x: 0, y: 0 }));
const savedBefore = reachOf(saved.simulation);
run(saved, 5000);
check("invisible mass put back by hand holds them again", reachOf(saved.simulation).big < 1.5 * savedBefore.big, reachOf(saved.simulation).big.toFixed(1));

// The Bullet Cluster. Observed today: about 2.35 million light-years between the two mass peaks, shortly after the pass.
const bullet = open(getScene("bullet"));
let [closest, passed, today] = [Infinity, 0, null];
const bulletDrift = run(bullet, 2500, (simulation) => {
  const [a, b] = simulation.bodies;
  const gap = Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
  if (gap < closest) [closest, passed] = [gap, million(simulation)];
  if (today || gap < 2.35 || million(simulation) < passed + 1 || closest > 1) return;
  const [gasA, gasB] = simulation.cluster.clouds;
  const behind = (cloud, halo) => Math.hypot(cloud.x - halo.position.x, cloud.y - halo.position.y);
  const own = simulation.bodies.filter((body) => body.id.startsWith("bullet-mass-"));
  today = {
    after: million(simulation) - passed, speed: Math.hypot(b.velocity.x - a.velocity.x, b.velocity.y - a.velocity.y) * KM_S,
    gas: [behind(gasA, a), behind(gasB, b)], between: Math.hypot(gasA.x - gasB.x, gasA.y - gasB.y), galaxies: median(own.map((body) => Math.hypot(body.position.x - b.position.x, body.position.y - b.position.y)))
  };
});
check("Bullet: the small cluster moves at 2,000 to 4,000 km/s after the pass", today && today.speed > 2000 && today.speed < 4000, `${today?.speed.toFixed(0)} km/s, ${today?.after.toFixed(0)} million years after`);
check("Bullet: gas stays between the two masses", today && today.between < 0.85 * 2.35 && today.gas[1] > 0.2, `${today?.gas.map((gap) => gap.toFixed(2))} behind, ${today?.between.toFixed(2)} apart`);
check("Bullet: galaxies stay with the mass, not with the gas", today && today.galaxies < 1.5, today?.galaxies.toFixed(2));
check("Bullet: energy holds", bulletDrift <= APP_CONFIG.tolerances.relativeEnergyDrift, bulletDrift.toExponential(2));

// Edits, links and bounds.
const { bodies } = open(getScene("coma")).simulation;
const round = addBody(bodies.slice(0, 1), object("spiral"), { x: 5, y: 0 });
let circling = round;
const dt = 0.001 * paceOf(round, 1);
let [low, high] = [Infinity, 0];
for (let i = 0; i < 9000; i += 1) {
  circling = moveCluster(circling, dt);
  const gap = Math.hypot(circling[1].position.x - circling[0].position.x, circling[1].position.y - circling[0].position.y);
  [low, high] = [Math.min(low, gap), Math.max(high, gap)];
}
check("an added galaxy gets a round orbit", low > 4.95 && high < 5.05, `${low.toFixed(3)} to ${high.toFixed(3)}`);
const opened = prepare(decodeBodies(encodeBodies(bodies)), rulesOf(getScene("coma")));
check("a link keeps the invisible mass", opened[0].core === bodies[0].core && opened[0].mass === bodies[0].mass);
const first = createCluster(bodies);
first.clouds[0].x = 1;
const kept = createCluster(moveBody(bodies, bodies[0].id, { x: 3, y: 0 }), first);
check("after an edit gas and small galaxies stay where they were", kept.clouds[0].x === 1 && kept.small.length === first.small.length && kept.small[0] !== first.small[0]);
check("many invisible masses keep the number of points in bounds", createCluster(Array.from({ length: 30 }, (_, i) => ({ ...bodies[0], id: `h${i}` }))).small.length <= 900);

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some((item) => !item.pass)) process.exitCode = 1;
