// Headless check of the mergers. Run: node src/dev/waves-check.js
import { APP_CONFIG } from "../config.js";
import { daysPerUnit } from "../simulation/real-systems.js";
import { computeTotalEnergy, computeTotalMomentum } from "../simulation/diagnostics.js";
import { createWorld } from "../app/world.js";
import { createNews } from "../app/news.js";
import { createObject } from "../objects/catalog.js";
import { setObject } from "../simulation/edit.js";
import { rulesOf } from "../simulation/rules.js";
import { getScene } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { createWaves, mergedMass } from "../simulation/waves.js";
import { chirpMass, distanceFrom, farOf, readWaves, shareOf, strengthAt } from "../simulation/wave-reading.js";
import { createLigo } from "../app/ligo.js";
import { initLigoPanel } from "../ui/ligo-panel.js";
import { roundOrbits } from "../simulation/round.js";
import { ergOf, shiningSuns, yearsToMerge } from "../simulation/wave-energy.js";
import { SCIENCE } from "../objects/science.js";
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

// What LIGO reads. The masses of the bodies are the answer; the reading may use only the tone and the strength on arrival.
function listenTo(id, { mass = null, round = false, slower = 1 } = {}, until = 60000) {
  const { bodies, waves, au } = getScene(id);
  const app = createAppState();
  let pair = mass ? setObject(bodies, bodies[0].id, { ...bodies[0].object, mass }) : bodies;
  if (round) pair = roundOrbits(pair).bodies ?? roundOrbits(pair);
  if (slower !== 1) pair = pair.map((body) => ({ ...body, velocity: { x: slower * body.velocity.x, y: slower * body.velocity.y } }));
  Object.assign(app.simulation, { bodies: pair, waves: createWaves(waves), daysPerUnit: daysPerUnit(au) });
  const unit = app.simulation.daysPerUnit * 86400;
  const truth = chirpMass(...pair.map((body) => body.mass));
  const read = [];
  while (!app.simulation.waves.merged && app.simulation.stepCount < until) {
    stepSimulation(app);
    const now = app.simulation.stepCount % 100 === 0 || app.simulation.waves.merged ? readWaves(app.simulation.waves, unit) : null;
    if (now?.mass) read.push({ mass: now.mass / truth, far: distanceFrom(now.mass, strengthAt(now.loud, 250)) / 250 });
  }
  return { app, read, truth, last: readWaves(app.simulation.waves, unit) };
}
const off = (list, key) => Math.max(...list.map((item) => Math.abs(item[key] - 1)));
// By hand from the published masses: 36 and 29 Suns make 28.1, 1.46 and 1.27 make 1.185, 5.7 and 1.5 make 2.44.
for (const [id, chirp, options] of [["merger", 28.1], ["neutron-merger", 1.185], ["hole-and-star", 2.44], ["merger", 40.9, { mass: 80, round: true }]]) {
  const { read, truth, last: end } = listenTo(id, options);
  check(`${id}${options ? ", 80 Suns" : ""}: the tone alone tells the chirp mass, the strength the distance`, near(truth, chirp, 0.002) && near(end.mass, chirp, 0.01) && read.length > 20 && off(read, "mass") < 0.03 && off(read, "far") < 0.05 && near(read.at(-1).far, 1, 0.02),
    `${end.mass?.toFixed(2)}, at worst ${(100 * off(read, "mass")).toFixed(1)}% and ${(100 * off(read, "far")).toFixed(1)}% off`);
}
const uneven = [{ slower: 0.97 }, { slower: 0.85 }, { mass: 80 }, { mass: 10 }].map((options) => listenTo("merger", options, 20000));
check("orbits that are not round give no mass, and never a wrong one", uneven.every(({ read, last: end }) => !read.length && end.uneven && end.mass === null), uneven.map(({ read }) => read.length).join());

// By hand: 4 (G m1/c^2) (G m2/c^2) / distance / how far. 36 and 29 Suns 1,400 km apart, seen from 410 Mpc: 4 x 53.16 x 42.82 / 1400 / 1.2651e22 = 5.14e-22.
const early = listenTo("merger", {}, 40).last;
check("the strength on arrival is that of the formula, and twice as far is half as strong", near(strengthAt(early.size, 410), 5.14e-22, 0.01) && near(strengthAt(early.size, 820) / strengthAt(early.size, 410), 0.5, 1e-12), strengthAt(early.size, 410).toExponential(3));
check("the slider runs from 10 to 1,000 Mpc and back", farOf(0) === 10 && farOf(1) === 1000 && farOf(0.5) === 100 && [0.1, 0.37, 0.8].every((share) => Math.abs(shareOf(farOf(share)) - share) < 0.002));

// The words of the panel. By hand: 5.14e-22 of 4 km is 2.06e-18 m.
{
  const parts = {};
  const part = (id) => (parts[id] ??= { textContent: "", addEventListener() {}, setAttribute() {} });
  const show = initLigoPanel({ getElementById: part }, {});
  const look = { open: true, far: 410, share: shareOf(410), hidden: null, found: null, measured: "", merged: false, pair: [36, 29] };
  show({ ...look, reading: { ...early, uneven: false } });
  const arms = parts["ligo-strength"].textContent;
  show({ ...look, reading: uneven[0].last });
  const why = parts["ligo-mass"].textContent;
  check("the panel tells by how much the arms differ, and why an uneven orbit gives no mass", /: 5\.[12]\d? × 10⁻²²\..+differ by 2\.[01]\d? × 10⁻¹⁸ m/.test(arms) && /not round\. Press Round orbits/.test(why), `${arms} ${why}`);
}

// The task: a distance is hidden, well away from the slider, and told only by Show.
{
  const { app } = listenTo("merger", {}, 12000);
  const ligo = createLigo(app);
  const opened = ligo.look();
  const hidden = Array.from({ length: 200 }, () => {
    ligo.onHide();
    const { hidden: far, found } = ligo.look();
    ligo.onHide();
    const after = ligo.look();
    return { far, right: found === null && after.found === far && after.hidden === null };
  });
  check("a hidden distance lies on the slider, away from its knob, and is told only by Show", opened.far === 410 && opened.hidden === null && hidden.every(({ far, right }) => right && far >= 10 && far <= 1000 && Math.max(far / 410, 410 / far) > 1.4) && new Set(hidden.map(({ far }) => far)).size > 50);
  ligo.onFar(0.5);
  app.simulation.waves = createWaves(getScene("merger").waves);
  const again = ligo.look();
  app.simulation.waves = createWaves(getScene("neutron-merger").waves);
  const other = ligo.look().far;
  check("Restart keeps the slider, another scene brings its own distance", again.far === 100 && again.reading === null && other === 40);
  ligo.onFar(0.9); ligo.onHide(); ligo.onHide();
  const late = ligo.look();
  ligo.onHide();
  ligo.startAnew();
  const fresh = ligo.look();
  check("the same scene chosen again forgets the slider, the task and its answer", late.found !== null && late.far !== 40 && fresh.far === 40 && fresh.hidden === null && fresh.found === null);
}

// What the page says was measured, typed here once more from the papers: 1602.03837, 1710.05832 and 2106.15163.
for (const [id, day, chirp, far, [least, most]] of [["merger", "14 September 2015", "about 30 Suns by the tone heard on Earth", 410, [230, 570]], ["neutron-merger", "17 August 2017", "1.188 Suns at the pair itself", 40, [26, 48]], ["hole-and-star", "15 January 2020", "2.42 Suns at the pair itself", 300, [200, 450]]]) {
  const { far: opens, measured } = getScene(id).waves;
  check(`${id}: the measured values are those of the paper, and say whether they hold on Earth or at the pair`, opens === far && measured.startsWith(`Measured on ${day}: chirp mass ${chirp},`) && measured.endsWith(`distance ${far} Mpc (${least} to ${most}).`), measured);
}
const told = SCIENCE.flat(3).join(" ").match(/5\.4 × 10⁵⁴ erg.+?for (\d+) trillion years/);
check("the field guide tells how long the Sun would have to shine for three Suns of mass", told && near(Number(told[1]) * 1e12, 3 * 1.98841e33 * 2.99792458e10 ** 2 / 3.828e33 / 3.15576e7, 0.02), told?.[1]);

// A slider moved in the middle makes another pair: the detector starts to listen anew, and its old record gives no mass.
{
  const app = createAppState();
  const world = createWorld(app, { onBegin() {} });
  const { bodies } = getScene("merger");
  Object.assign(app.simulation, rulesOf(getScene("merger")));
  world.begin(bodies, false);
  const unit = app.simulation.daysPerUnit * 86400;
  for (let i = 0; i < 12000; i += 1) stepSimulation(app);
  const before = readWaves(app.simulation.waves, unit);
  world.changeObject(bodies[0].id, { ...bodies[0].object, mass: 30 });
  const cleared = readWaves(app.simulation.waves, unit);
  stepSimulation(app);
  check("another mass in the middle starts the listening anew", before.mass > 0 && cleared === null && app.simulation.waves.heard.count === 1 && app.simulation.waves.heard.pair[0] === 30);
}

const newton = start(false);
for (let i = 0; i < 20000; i += 1) stepSimulation(newton);
check("without waves the same pair never approaches", near(gap(newton.simulation.bodies), first, 0.001), gap(newton.simulation.bodies).toFixed(4));

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
