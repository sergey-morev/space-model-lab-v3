// Headless check of Einstein's correction and of the measuring of turning orbits. Run: node src/dev/einstein-check.js
import { einstein, extraPull, isTooStrong } from "../physics/solvers/einstein.js";
import { solverOf } from "../physics/solvers/index.js";
import { precise } from "../physics/solvers/precise.js";
import { PALETTE } from "../objects/catalog.js";
import { addBody } from "../simulation/edit.js";
import { paceOf } from "../simulation/pace.js";
import { EXCEPTIONS, crowdFor, prepare, rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { createTurning } from "../simulation/turning.js";
import { createAppState } from "../state.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const open = (scene, solver, watch = scene.watch, bodies = scene.bodies) => {
  const state = createAppState();
  Object.assign(state.simulation, rulesOf(scene), { solver });
  state.simulation.bodies = prepare(bodies, state.simulation);
  state.simulation.pace = paceOf(state.simulation.bodies, state.simulation.calm, state.simulation.heavy, state.simulation.quick);
  if (watch) state.simulation.turning = createTurning(watch);
  return state;
};
const SECONDS = 180 * 3600 / Math.PI;

// How far an orbit turns each time around, and how long that takes, as the page measures it.
function measure(scene, solver, turns, watch) {
  const state = open(scene, solver, watch);
  const { turning } = state.simulation;
  for (let i = 0; turning.passes < turns && i < 3e6; i += 1) stepSimulation(state);
  const days = turning.period * state.simulation.daysPerUnit;
  return { passes: turning.passes, angle: turning.turned / turning.passes, days, century: turning.turned / turning.passes * SECONDS * 36525 / days, year: turning.turned / turning.passes * 180 / Math.PI * 365.25 / days, expected: turning.expected };
}

// Published numbers.
const mercury = measure(getScene("mercury"), "einstein", 40);
check("Mercury's orbit turns by the published 42.98 arcseconds per century", Math.abs(mercury.century - 42.98) < 0.05, mercury.century.toFixed(3));
const still = measure(getScene("mercury"), "precise", 40);
check("precise Newton leaves it where it is", Math.abs(still.century) < 0.01, `${still.century.toExponential(1)} arcseconds`);
const wrong = measure(getScene("mercury"), "newton", 40);
check("simple Newton turns it the wrong way, more than a hundred times faster, as the page says", wrong.century < -100 * 42.98 && wrong.century > -1000 * 42.98, `${(wrong.century / 42.98).toFixed(0)} times`);
const s2 = measure(getScene("galactic-center"), "einstein", 2, "s2");
const s2still = measure(getScene("galactic-center"), "precise", 2, "s2");
const s2own = (s2.angle - s2still.angle) * SECONDS / 60;
check("the star S2 turns by about 12 arcminutes each time, as measured", Math.abs(s2own - 12.1) < 0.3, `${s2own.toFixed(2)}`);
const pulsar = measure(getScene("hulse-taylor"), "einstein", 20);
check("two neutron stars of equal weight: 4.2266 degrees per year, as measured", Math.abs(pulsar.year - 4.2266) < 0.03, pulsar.year.toFixed(4));
const rosette = measure(getScene("rosette"), "einstein", 5);
check("Rosette: about six degrees each time, a few percent from the formula of 1915", Math.abs(rosette.angle / rosette.expected - 1) < 0.05 && Math.abs(rosette.angle * 180 / Math.PI - 6) < 0.6, `${(rosette.angle * 180 / Math.PI).toFixed(2)}, formula ${(rosette.expected * 180 / Math.PI).toFixed(2)}`);

// Line by line against print. The correction is written down here a second and a third time, as published, term after term,
// and compared for random bodies. G = 1; x_ab points from b to a.
const minus = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const total = (list) => list.reduce((sum, value) => sum + value, 0);
const others = (bodies, ...without) => bodies.filter((body) => !without.includes(body));
const gap = (a, b) => Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
const between = (a, b) => minus(a.position, b.position);
const unit = (a, b) => ({ x: between(a, b).x / gap(a, b), y: between(a, b).y / gap(a, b) });
const adding = (pairs) => ({ x: total(pairs.map(([factor, vector]) => factor * vector.x)), y: total(pairs.map(([factor, vector]) => factor * vector.y)) });

// Will, On incorporating post-Newtonian effects in N-body dynamics, Phys. Rev. D 89, 044043 (2014), equation (3.1), arXiv:1312.1289v3.
// k: the eleven coefficients in the order of print.
const WILL = [4, 5, 1, 4, -1 / 2, -1, 4, -2, 3 / 2, -7 / 2, 1];
const will = (bodies, k = WILL) => bodies.map((a) => adding(others(bodies, a).flatMap((b) => {
  const [x, r, third] = [between(a, b), gap(a, b), others(bodies, a, b)];
  const [va, vb] = [a.velocity, b.velocity];
  const bracket = k[0] * b.mass / r + k[1] * a.mass / r + k[2] * total(third.map((c) => c.mass / gap(b, c))) + k[3] * total(third.map((c) => c.mass / gap(a, c)))
    + k[4] * total(third.map((c) => c.mass / gap(b, c) ** 3 * dot(x, between(b, c)))) + k[5] * dot(va, va) + k[6] * dot(va, vb) + k[7] * dot(vb, vb) + k[8] * dot(vb, unit(a, b)) ** 2;
  return [
    [b.mass / r ** 3 * bracket, x],
    ...third.map((c) => [k[9] * b.mass / r * c.mass / gap(b, c) ** 3, between(b, c)]),
    [k[10] * b.mass / r ** 3 * dot(x, adding([[4, va], [-3, vb]])), minus(va, vb)]
  ];
})));

// The other common form, with the accelerations of the other bodies in it, as in the article on the
// Einstein-Infeld-Hoffmann equations in Wikipedia; Newton's accelerations are put in, as that article advises.
const BOOK = [1, 2, -4, -3 / 2, -4, -1, 1 / 2, 4, -3, 7 / 2];
const book = (bodies, k = BOOK) => bodies.map((a) => adding(others(bodies, a).flatMap((b) => {
  const [va, vb, r] = [a.velocity, b.velocity, gap(a, b)];
  const pull = adding(others(bodies, b).map((c) => [c.mass / gap(b, c) ** 3, between(c, b)]));
  const bracket = k[0] * dot(va, va) + k[1] * dot(vb, vb) + k[2] * dot(va, vb) + k[3] * dot(unit(a, b), vb) ** 2
    + k[4] * total(others(bodies, a).map((c) => c.mass / gap(a, c))) + k[5] * total(others(bodies, b).map((c) => c.mass / gap(b, c))) + k[6] * dot(between(b, a), pull);
  return [[b.mass / r ** 2 * bracket, unit(b, a)], [b.mass / r ** 2 * dot(unit(a, b), adding([[k[7], va], [k[8], vb]])), minus(va, vb)], [k[9] * b.mass / r, pull]];
})));

let seed = 11;
const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const crowds = Array.from({ length: 60 }, (_, i) => Array.from({ length: 2 + (i % 4) }, (__, id) => ({
  id: `${id}`, mass: 0.1 + chance(), position: { x: 4 * chance() - 2, y: 4 * chance() - 2 }, velocity: { x: 2 * chance() - 1, y: 2 * chance() - 1 }
})));
// The largest difference, as a share of the largest correction among the bodies.
const apart = (printed, k) => Math.max(...crowds.map((bodies) => {
  const [ours, theirs] = [extraPull(bodies, { lightSpeed: 1 }), printed(bodies, k)];
  return Math.max(...ours.map((pull, i) => Math.hypot(pull.x - theirs[i].x, pull.y - theirs[i].y))) / Math.max(...theirs.map((pull) => Math.hypot(pull.x, pull.y)));
}));
for (const [name, printed, list] of [["Will 2014, equation 3.1", will, WILL], ["the form with accelerations", book, BOOK]]) {
  check(`every term agrees with print: ${name}`, apart(printed) < 1e-11, `${apart(printed).toExponential(1)} at most, ${crowds.length} groups of 2 to 5 bodies`);
  const seen = list.map((_, i) => apart(printed, list.map((value, n) => (n === i ? 1.01 * value : value))));
  check("a coefficient wrong by 1 percent would be noticed, each of them", seen.every((value) => value > 1e-4), `${list.length} coefficients, the faintest gives ${Math.min(...seen).toExponential(1)}`);
}

// Energy and momentum as printed in the same paper, equations (3.2a) and (3.2b).
const printedEnergy = (bodies, light) => total(bodies.map((a) => {
  const near = total(others(bodies, a).map((b) => b.mass / gap(a, b)));
  const square = dot(a.velocity, a.velocity);
  const pairs = total(others(bodies, a).map((b) => b.mass / gap(a, b) * (7 * dot(a.velocity, b.velocity) + dot(a.velocity, unit(a, b)) * dot(b.velocity, unit(a, b)))));
  return a.mass * ((square - near) / 2 + (3 / 8 * square ** 2 + 3 / 2 * square * near + near ** 2 / 2 - pairs / 4) / light ** 2);
}));
const printedMomentum = (bodies, light) => adding(bodies.flatMap((a) => [
  [a.mass * (1 + (dot(a.velocity, a.velocity) - total(others(bodies, a).map((b) => b.mass / gap(a, b)))) / (2 * light ** 2)), a.velocity],
  ...others(bodies, a).map((b) => [-a.mass * b.mass / gap(a, b) * dot(a.velocity, unit(a, b)) / (2 * light ** 2), unit(a, b)])
]));
const off = crowds.map((bodies) => {
  if (isTooStrong(bodies, { lightSpeed: 40 })) return 0;
  const [ours, energy, momentum] = [einstein.invariants(bodies, { lightSpeed: 40 }), printedEnergy(bodies, 40), printedMomentum(bodies, 40)];
  return Math.max(Math.abs(ours.totalEnergy - energy), Math.hypot(ours.totalMomentum.x - momentum.x, ours.totalMomentum.y - momentum.y));
});
check("energy and momentum agree with print: Will 2014, equations 3.2a and 3.2b", Math.max(...off) < 1e-11 && off.filter(Boolean).length > 40, Math.max(...off).toExponential(1));

// Its own conserved quantities come from another formula than the motion. What is left must shrink as the fourth power of
// the speed of light: then every term of the first correction is right, also between three bodies of similar weight.
const three = [[1, 0.5, 0, 0, 0.5], [0.6, -0.7, 0.2, -0.1, -0.7], [0.3, 0.1, 1.6, -0.8, 0.1]]
  .map(([mass, x, y, u, w], i) => ({ id: `${i}`, mass, position: { x, y }, velocity: { x: u, y: w } }));
const slip = (lightSpeed) => {
  let bodies = three;
  const first = einstein.invariants(bodies, { lightSpeed });
  const worst = [0, 0, 0];
  for (let i = 0; i < 4000; i += 1) {
    bodies = einstein.step(bodies, 0.0005, { lightSpeed });
    const now = einstein.invariants(bodies, { lightSpeed });
    [now.totalEnergy - first.totalEnergy, now.totalAngularMomentum - first.totalAngularMomentum, Math.hypot(now.totalMomentum.x - first.totalMomentum.x, now.totalMomentum.y - first.totalMomentum.y)]
      .forEach((value, k) => { worst[k] = Math.max(worst[k], Math.abs(value)); });
  }
  return worst;
};
const [near, far] = [slip(40), slip(80)];
const falls = near.map((value, i) => value / far[i]);
check("three bodies: energy, turning and momentum of the theory hold up to the next order", falls.every((value) => value > 13 && value < 19), `twice the speed of light, ${falls.map((value) => value.toFixed(1)).join(", ")} times less`);

const same = (a, b, limit) => a.every((body, i) => ["position", "velocity"].every((key) => Math.hypot(body[key].x - b[i][key].x, body[key].y - b[i][key].y) <= limit));
let [slow, plain, there] = [three, three, three];
for (let i = 0; i < 1000; i += 1) [slow, plain] = [einstein.step(slow, 0.001, { lightSpeed: 1e9 }), precise.step(plain, 0.001)];
check("with an endless speed of light it is Newton again", same(slow, plain, 1e-12));
for (const way of [1, -1]) for (let i = 0; i < 500; i += 1) there = einstein.step(there, way * 0.001, { lightSpeed: 40 });
check("run backwards, it returns to its start", same(there, three, 1e-9));

// Weightless points: the same law, written down a second time for speed.
const pointApart = Math.max(...crowds.map((bodies) => {
  const [body, ...heavy] = bodies.map((item, i) => (i ? item : { ...item, mass: 0 }));
  const map = { lightSpeed: 40 };
  if (isTooStrong([body, ...heavy], map)) return 0;
  const point = { x: body.position.x, y: body.position.y, vx: body.velocity.x, vy: body.velocity.y };
  const time = 0.01; // long enough for the difference not to drown in rounding
  einstein.dots(heavy, map)(point, time);
  const middle = { ...body, velocity: { x: (body.velocity.x + point.vx) / 2, y: (body.velocity.y + point.vy) / 2 } };
  const [extra] = extraPull([middle, ...heavy], map);
  const pull = adding(others([body, ...heavy], body).map((b) => [b.mass / gap(body, b) ** 2, unit(b, body)]));
  return Math.hypot((point.vx - body.velocity.x) / time - pull.x - extra.x, (point.vy - body.velocity.y) / time - pull.y - extra.y) / Math.hypot(extra.x, extra.y);
}));
check("a weightless point is pulled by the same law as a body", pointApart < 1e-6, `${pointApart.toExponential(1)} of the correction`);
{
  const point = () => ({ x: 0.01, y: 0, vx: 0, vy: 1 });
  const [here, newtons] = [point(), point()];
  const heavy = [{ mass: 1, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } }];
  einstein.dots(heavy, { lightSpeed: 10 })(here, 1e-6);
  einstein.dots(heavy, { lightSpeed: 1e12 })(newtons, 1e-6);
  check("too close to a giant a point follows Newton, as bodies do", Math.abs(here.vx - newtons.vx) < 1e-12 && here.vx < 0);
}

// The strings of stars in Rosette.
function strings(solver, steps) {
  const scene = getScene("rosette");
  const state = open(scene, solver);
  const { simulation } = state;
  simulation.crowd = crowdFor(simulation);
  const { points } = simulation.crowd;
  const [center] = simulation.bodies;
  const seen = points.map(() => ({ last: null, turns: [], nearest: Infinity }));
  const twin = { id: "twin", mass: 0, position: { x: points[0].x, y: points[0].y }, velocity: { x: points[0].vx, y: points[0].vy } };
  let pair = [center, twin];
  for (let i = 0; i < steps; i += 1) {
    stepSimulation(state);
    if (i < 1000) pair = solverOf(simulation).step(pair, 0.001 * simulation.pace, simulation);
    if (i === 999) simulation.apart = Math.hypot(pair[1].position.x - points[0].x, pair[1].position.y - points[0].y) / Math.hypot(points[0].x, points[0].y);
    const hole = simulation.bodies[0];
    points.forEach((point, k) => {
      const [x, y, u, w] = [point.x - hole.position.x, point.y - hole.position.y, point.vx - hole.velocity.x, point.vy - hole.velocity.y];
      const [far, outward] = [Math.hypot(x, y), x * u + y * w];
      const track = seen[k];
      track.nearest = Math.min(track.nearest, far);
      // Farthest point: the direction of the closest one, seen from Newton's ellipse.
      if (track.last > 0 && outward <= 0) track.turns.push(Math.atan2(((u * u + w * w) - hole.mass / far) * y - outward * w, ((u * u + w * w) - hole.mass / far) * x - outward * u));
      track.last = outward;
    });
  }
  let from = 0;
  return { left: simulation.crowd.points.length, all: points.length, apart: simulation.apart, rings: scene.crowd.rings.map(({ count, size, e }) => {
    const ring = seen.slice(from, from += count);
    const { turns } = ring[0];
    const turned = turns.slice(1).reduce((sum, angle, i) => sum + Math.atan2(Math.sin(angle - turns[i]), Math.cos(angle - turns[i])), 0) / (turns.length - 1);
    const nearest = ring.map((track) => track.nearest);
    return { turned: turned * 180 / Math.PI, expected: 1080 * center.mass / (simulation.lightSpeed ** 2 * size * (1 - e * e)), spread: Math.max(...nearest) / Math.min(...nearest) - 1 };
  }) };
}
const [bent, straight] = [strings("einstein", 11000), strings("precise", 11000)];
check("four strings of stars turn by the formula of 1915, the inner ones faster", bent.rings.every(({ turned, expected }, i, list) => Math.abs(turned / expected - 1) < 0.03 && (!i || turned < list[i - 1].turned)), bent.rings.map(({ turned, expected }) => `${turned.toFixed(2)} (${expected.toFixed(2)})`).join(", "));
check("by Newton they stay where they are", straight.rings.every(({ turned }) => Math.abs(turned) < 0.03), straight.rings.map(({ turned }) => turned.toFixed(3)).join(", "));
check("all stars of a string keep to one orbit, and none is lost", [bent, straight].every(({ rings, left, all }) => left === all && rings.every(({ spread }) => spread < 0.01)), `closest points differ by ${(100 * Math.max(...bent.rings.map(({ spread }) => spread))).toFixed(2)}% at most`);
check("a star of the swarm arrives where a weightless body does", bent.apart < 1e-3, bent.apart.toExponential(1));

// What the line on the page follows.
const follow = (id) => {
  const state = open(getScene("solar-system"), "einstein", id);
  for (let i = 0; i < 5; i += 1) stepSimulation(state);
  return state.simulation.turning.center;
};
const [sun, , , earth] = getScene("solar-system").bodies;
check("planets are measured around the Sun, and the Sun around nothing", follow(earth.id) === sun.id && follow(sun.id) === null, `${earth.name}, ${sun.name}`);

// Where the correction means nothing.
const hole = PALETTE.find((item) => item.id === "supermassive").object;
const crowded = addBody(getScene("mercury").bodies, hole, { x: 0.5, y: 0.4 });
const light = rulesOf(getScene("mercury"));
check("too close to a giant hole it steps back and says so", isTooStrong(crowded, light) && same(einstein.step(crowded, 0.001, light), precise.step(crowded, 0.001), 0) && einstein.invariants(crowded, light) === null);
// Radius of a hole: 2 G M / c^2. A light body on a round orbit, and one falling from rest far away.
const at = (radii, square) => [{ id: "hole", mass: 1, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } }, { id: "light", mass: 0, position: { x: radii * 2 / 1e4, y: 0 }, velocity: { x: 0, y: Math.sqrt(square / (radii * 2 / 1e4)) } }];
const switched = (square) => [4.9, 5.1, 9.9, 10.1].map((radii) => isTooStrong(at(radii, square), { lightSpeed: 100 }));
check("it is switched off inside 5 radii of the hole on a round orbit and 10 in a fall, as the page says", `${switched(1)}` === "true,false,false,false" && `${switched(2)}` === "true,true,true,false");
const allowed = SCENES.filter((scene) => !EXCEPTIONS.einstein(scene));
check("no scene starts there", allowed.every((scene) => !isTooStrong(open(scene).simulation.bodies, rulesOf(scene))));
check("it runs in every scene with a true scale", allowed.every((scene) => {
  const state = open(scene, "einstein");
  for (let i = 0; i < 100; i += 1) stepSimulation(state);
  return solverOf(state.simulation) === einstein && state.simulation.bodies.every(({ position, velocity }) => [position.x, position.y, velocity.x, velocity.y].every(Number.isFinite));
}), `${allowed.length} of ${SCENES.length}`);
const refused = SCENES.filter((scene) => EXCEPTIONS.einstein(scene));
check("elsewhere it gives way to Newton", refused.every((scene) => solverOf({ ...rulesOf(scene), solver: "einstein" }).id === (EXCEPTIONS.solvers(scene) ? "newton" : "precise")), refused.map((scene) => scene.id).join(", "));

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
