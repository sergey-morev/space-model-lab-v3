// Headless check of the mergers. Run: node src/dev/waves-check.js
import { APP_CONFIG } from "../config.js";
import { daysPerUnit } from "../simulation/real-systems.js";
import { computeTotalEnergy, computeTotalMomentum } from "../simulation/diagnostics.js";
import { createNews } from "../app/news.js";
import { createObject } from "../objects/catalog.js";
import { setObject } from "../simulation/edit.js";
import { getScene } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { createWaves, mergedMass } from "../simulation/waves.js";
import { ergOf, shiningSuns, yearsToMerge } from "../simulation/wave-energy.js";
import { createAppState } from "../state.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const near = (value, expected, part) => Math.abs(value / expected - 1) <= part;

const scene = getScene("merger");
const seconds = daysPerUnit(scene.au) * 86400;
const start = (waves) => {
  const state = createAppState();
  Object.assign(state.simulation, { bodies: scene.bodies, waves: waves && createWaves(scene.waves) });
  return state;
};

const state = start(true);
const { simulation } = state;
const [a, b] = scene.bodies;
const gap = (bodies) => Math.hypot(bodies[1].position.x - bodies[0].position.x, bodies[1].position.y - bodies[0].position.y);
const first = gap(scene.bodies);
const energy = computeTotalEnergy(scene.bodies);
let worst = 0;
let heard = null;
let last = null;
while (!simulation.waves.merged && simulation.stepCount < 60000) {
  last = { gap: gap(simulation.bodies), frequency: simulation.waves.frequency / seconds };
  stepSimulation(state);
  if (simulation.waves.merged) break;
  worst = Math.max(worst, Math.abs((computeTotalEnergy(simulation.bodies) + simulation.waves.radiated - energy) / energy));
  if (heard === null && simulation.waves.frequency / seconds >= 35) heard = simulation.time;
}

// Peters (1964) for a circular orbit shrinking from one size to another.
const half = 1.47663 / 700;
const expected = 5 / 256 * (first ** 4 - last.gap ** 4) / (half ** 2.5 * a.mass * b.mass * (a.mass + b.mass));
check("the holes merge when Peters' formula says", near(simulation.time, expected, 0.03), `${(simulation.time * seconds).toFixed(3)} s, formula ${(expected * seconds).toFixed(3)} s`);
check("GW150914: from 35 Hz to the merger in about 0.2 s", near((simulation.time - heard) * seconds, 0.2, 0.15), ((simulation.time - heard) * seconds).toFixed(3));
check("GW150914: the tone ends near 250 Hz", near(last.frequency, 250, 0.15), last.frequency.toFixed(0));
check("GW150914: 36 and 29 Suns leave about 62", near(simulation.waves.merged.mass, 62, 0.01), simulation.waves.merged.mass.toFixed(2));
check("energy lost by the orbit equals energy carried by waves", worst < APP_CONFIG.tolerances.relativeEnergyDrift, worst.toExponential(2));
check("one body is left, resting at the center of mass", simulation.bodies.length === 1 && Math.hypot(...Object.values(simulation.bodies[0].position)) < 1e-6
  && Math.hypot(...Object.values(computeTotalMomentum(simulation.bodies))) < 1e-6);
check("a light partner keeps almost all its mass, equal holes lose about 5%", mergedMass(50, 0.01) > 50.009 && near(mergedMass(1, 1), 1.9032, 0.001));
for (let i = 0; i < 2000; i += 1) stepSimulation(state);
check("the ringing dies out", simulation.waves.history.at(-1).strength < 1e-6 && simulation.waves.history.every((item) => Number.isFinite(item.angle) && item.strength <= 1.001));

// By hand: 3 Suns are 5.4e54 erg (Abbott et al. 2016 give the mass); the Sun gives 1.208e51 erg in 10 billion years; the Hulse-Taylor
// pair, if its orbit were round, would need 1.6 billion years or so; ten times wider means ten thousand times longer.
check("three Suns of mass are 5.4e54 erg, the light of 4,400 Suns", near(ergOf(3), 5.36e54, 0.002) && near(shiningSuns(3), 5.36e54 / 1.208e51, 0.002), `${ergOf(3).toExponential(3)}, ${shiningSuns(3).toFixed(0)}`);
check("the time that is left follows Peters", near(yearsToMerge(36, 29, first * 700) * 3.15576e7, expected * seconds, 0.01) && near(yearsToMerge(1.44, 1.39, 1.95e6), 1.6e9, 0.05)
  && near(yearsToMerge(10, 10, 3e7) / yearsToMerge(10, 10, 3e6), 1e4, 1e-9), `${yearsToMerge(1.44, 1.39, 1.95e6).toExponential(2)} years`);

const heavy = createAppState();
heavy.simulation.waves = createWaves(scene.waves);
heavy.simulation.bodies = scene.bodies.map((item) => setObject([item], item.id, createObject("black-hole", { mass: 250 }))[0]);
stepSimulation(heavy);
check("a merger of two heavy holes loses about 5%", near(heavy.simulation.bodies[0].mass, 2 * 250 * 0.9516, 0.001), heavy.simulation.bodies[0].mass.toFixed(0));

// The two scenes with neutron stars, against the same formula. GW170817: 2.73 Suns, light debris; GW200115: no light.
for (const [id, kind, thrown] of [["neutron-merger", "black-hole", 0.04], ["hole-and-star", "black-hole", 0]]) {
  const { au, bodies, waves } = getScene(id);
  const app = createAppState();
  Object.assign(app.simulation, { bodies, waves: createWaves(waves) });
  const total = bodies[0].mass + bodies[1].mass;
  let before = gap(bodies);
  const news = createNews(app);
  const marks = news.marks();
  while (!app.simulation.waves.merged && app.simulation.stepCount < 60000) {
    before = gap(app.simulation.bodies);
    stepSimulation(app);
  }
  news.tell(marks);
  check(`${id}: the page tells the energy`, (thrown ? /0\.057 Suns of mass left as gravitational waves \(1\.0 × 10⁵³ erg, .+\), 0\.04 as glowing gas\. Press/ : /0\.22 Suns of mass left as gravitational waves \(3\.9 × 10⁵³ erg, .+\)\. Press/).test(app.ui.hint), app.ui.hint);
  const { merged } = app.simulation.waves;
  const time = 5 / 256 * (gap(bodies) ** 4 - before ** 4) / ((1.47663 / waves.km) ** 2.5 * bodies[0].mass * bodies[1].mass * total);
  const ms = daysPerUnit(au) * 86400 * 1000;
  check(`${id}: merges when Peters' formula says`, merged && near(app.simulation.time, time, 0.05), `${(app.simulation.time * ms).toFixed(1)} ms, formula ${(time * ms).toFixed(1)} ms, ${(before * waves.km).toFixed(0)} km apart`);
  check(`${id}: mass is accounted for`, merged?.kind === kind && merged.thrown === thrown && merged.lost > 0 && merged.lost < 0.05 * total
    && Math.abs(merged.mass + merged.lost + merged.thrown - total) < 1e-9 && Math.abs(app.simulation.bodies[0].mass - merged.mass) < 1e-6, `${merged?.mass.toFixed(3)} left, ${merged?.lost.toFixed(3)} in waves`);
}

const newton = start(false);
for (let i = 0; i < 20000; i += 1) stepSimulation(newton);
check("without waves the same pair never approaches", near(gap(newton.simulation.bodies), first, 0.001), gap(newton.simulation.bodies).toFixed(4));

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
