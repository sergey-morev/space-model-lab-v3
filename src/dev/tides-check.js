// Headless check of bodies torn apart by black holes and neutron stars. Run: node src/dev/tides-check.js
import { createNews } from "../app/news.js";
import { APP_CONFIG } from "../config.js";
import { createObject } from "../objects/catalog.js";
import { stretch } from "../render/beauty.js";
import { computeTotalEnergy } from "../simulation/diagnostics.js";
import { setObject } from "../simulation/edit.js";
import { getScene } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { createTides, stepTides } from "../simulation/tides.js";
import { createAppState } from "../state.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const start = (id, bodies = getScene(id).bodies) => {
  const state = createAppState();
  Object.assign(state.simulation, { bodies, tides: createTides(getScene(id).tides) });
  return state;
};
const has = (state, id) => state.simulation.bodies.some((body) => body.id === id);

const state = start("feeding");
const { simulation } = state;
const { tides } = simulation;
const first = simulation.bodies;
const eaten = first.filter((body) => !["hole", "safe"].includes(body.id));
let energy = computeTotalEnergy(first);
let drift = 0;
let [hottest, most, finite] = [0, 0, true];
while (simulation.time < 12) {
  const events = tides.events;
  stepSimulation(state);
  if (tides.events !== events) energy = computeTotalEnergy(simulation.bodies);
  drift = Math.max(drift, Math.abs(computeTotalEnergy(simulation.bodies) / energy - 1));
  hottest = Math.max(hottest, tides.heat.get("hole") ?? 0);
  most = Math.max(most, tides.debris.length);
  if (simulation.stepCount % 50 === 0) finite &&= tides.debris.every((piece) => [piece.x, piece.y, piece.vx, piece.vy, piece.heat].every(Number.isFinite));
}
check("the star, the dwarf and the gas giant are torn apart", tides.events === 3 && eaten.every((body) => !has(state, body.id)), tides.events);
check("the planet on the round orbit survives", has(state, "safe"));
check("the hole gains half of what it tore apart", Math.abs(simulation.bodies.find((body) => body.id === "hole").mass - 10 - eaten.reduce((sum, body) => sum + body.mass, 0) / 2) < 1e-6);
check("energy holds between the events", drift <= APP_CONFIG.tolerances.relativeEnergyDrift, drift.toExponential(2));
check("the gas stays finite and limited, and heats the disc", finite && most <= 900 && hottest > 0.1, `${most} pieces, heat ${hottest.toFixed(2)}`);

// Order of events: gas leaves the near side of a body, runs ahead of it to the hole and gets narrower; only then the body is torn.
const flowing = start("feeding");
const [behind, wide, narrow] = [[], [], []];
let [untouched, safe, before] = [true, true, 0];
while (has(flowing, "star") && flowing.simulation.time < 12) {
  stepSimulation(flowing);
  const { bodies, tides: { debris, shed } } = flowing.simulation;
  safe &&= !shed.has("safe");
  const [hole, star] = ["hole", "star"].map((id) => bodies.find((body) => body.id === id));
  if (!star || !shed.get("star")) continue;
  before += 1;
  untouched &&= star.mass === first.find((body) => body.id === "star").mass;
  const [dx, dy] = ["x", "y"].map((axis) => star.position[axis] - hole.position[axis]);
  const distance = Math.hypot(dx, dy);
  for (const piece of debris.filter(({ falling, color }) => falling && color === star.color)) {
    const [x, y] = [piece.x - hole.position.x, piece.y - hole.position.y];
    const along = (x * dx + y * dy) / distance;
    behind.push(along - distance);
    // Thickness: how far a piece is from the middle of the flow at its distance; the flow bends, so only the scatter counts.
    (along > 0.85 * distance ? wide : along < 0.5 * distance ? narrow : []).push([flowing.simulation.stepCount, (x * dy - y * dx) / distance]);
  }
}
const scatter = (list) => {
  const steps = Object.values(Object.groupBy(list, ([step]) => step)).filter((group) => group.length > 4).map((group) => {
    const middle = group.reduce((sum, [, value]) => sum + value, 0) / group.length;
    return Math.sqrt(group.reduce((sum, [, value]) => sum + (value - middle) ** 2, 0) / group.length);
  });
  return steps.reduce((sum, value) => sum + value, 0) / steps.length;
};
check("gas flows to the hole before a body is torn apart, and none of it starts behind the body", before > 50 && behind.length > 0 && Math.max(...behind) < 0, `${before} steps`);
check("the flow gets narrower on its way", scatter(narrow) < 0.8 * scatter(wide), `${scatter(wide).toFixed(4)} at the body, ${scatter(narrow).toFixed(4)} near the hole`);
check("a flowing body keeps its mass until it is torn, and a planet on a safe orbit loses no gas", untouched && safe);

// A visitor pulls the body away again: next time it starts whole.
{
  const saved = start("feeding");
  const { tides } = saved.simulation;
  const { id } = saved.simulation.bodies.find((body) => body.id === "star");
  tides.shed.set(id, 40);
  const away = (bodies) => bodies.map((body) => (body.id === id ? { ...body, position: { x: 30, y: 30 }, velocity: { x: 0, y: 0 } } : body));
  saved.simulation.bodies = away(saved.simulation.bodies);
  stepTides(saved.simulation, 1e-6);
  const far = tides.shed.size;
  tides.shed.set(id, 40);
  saved.simulation.bodies = saved.simulation.bodies.filter((body) => body.id === id);
  stepTides(saved.simulation, 1e-6);
  check("a body that got away, or whose hole is gone, is whole again", far === 0 && tides.shed.size === 0);
}

const disc = start("neutron-disc");
const masses = disc.simulation.bodies.map((body) => body.mass).join();
for (let i = 0; i < 12000; i += 1) stepSimulation(disc);
const circling = disc.simulation.tides.debris.filter((piece) => piece.heat > 0.1).length;
check("a neutron star grows a lasting disc and both stars stay", disc.simulation.bodies.map((body) => body.mass).join() === masses && circling > 50, `${circling} pieces in the disc`);

const heavy = start("neutron-disc", setObject(getScene("neutron-disc").bodies, "neutron", createObject("neutron", { mass: 2.1 }))
  .map((body) => (body.id === "donor" ? { ...body, position: { x: body.position.x * 0.2, y: body.position.y * 0.2 } } : body)));
for (let i = 0; i < 3000 && !heavy.simulation.tides.events; i += 1) stepSimulation(heavy);
check("a neutron star that eats too much becomes a black hole", heavy.simulation.tides.last?.collapsed && heavy.simulation.bodies[0].object.kind === "black-hole", heavy.simulation.bodies[0].mass.toFixed(2));

// Compact bodies that meet, on an ordinary map: what the new body weighs, and what the page says about the rest.
const meet = (one, other, scene = "feeding") => {
  const state = start(scene, [one, other].map((object, i) => ({ ...first[0], id: `b${i}`, name: i ? "Small" : "Large", mass: object.mass, object, position: { x: 0.05 * i, y: 0 }, velocity: { x: 0, y: 0 } })));
  state.simulation.au = getScene(scene).au ?? null;
  const news = createNews(state);
  const marks = news.marks();
  stepTides(state.simulation, 1e-6); // the rule alone, before gravity throws anything around
  news.tell(marks);
  return { waves: state.simulation.tides.last.waves, ripples: state.simulation.tides.ripples, place: state.simulation.bodies[0].position, gain: state.simulation.bodies[0].mass - one.mass, left: state.simulation.bodies.length, hint: state.ui.hint };
};
const [giant, pulsar, hole] = [createObject("supermassive", { mass: 4e6 }), createObject("pulsar", { mass: 1.4 }), createObject("black-hole", { mass: 10 })];
const whole = [pulsar, hole].map((object) => meet(giant, object));
check("a giant hole gains all of a compact body except the waves", whole.every(({ gain, left }, i) => left === 1 && Math.abs(gain / [1.4, 10][i] - Math.sqrt(8 / 9)) < 1e-4), whole.map(({ gain }) => gain.toFixed(3)).join(" and "));
const stars = meet(pulsar, createObject("neutron", { mass: 1.3 }));
check("after two neutron stars merge the page names the gas and the waves", /0\.056 Suns of mass left as gravitational waves \(1\.0 × 10⁵³ erg, .+\), 0\.04 as glowing gas\./.test(stars.hint) && /^Small and Large merged/.test(stars.hint) && /became a black hole/.test(stars.hint) && stars.gain < 1.26 && stars.gain > 1, stars.hint);
const holes = meet(hole, createObject("black-hole", { mass: 8 }));
const [solar, giants, bare] = [meet(hole, hole, "solar-system"), meet(giant, giant, "solar-system"), meet(hole, createObject("star", { mass: 1 }))];
const missing = (state, one, other, thrown = 0) => Math.abs(one.mass + other.mass - (one.mass + state.gain) - state.waves.lost - thrown) < 1e-6 * (one.mass + other.mass);
check("what is told as waves is exactly the mass that is missing", missing(solar, hole, hole) && missing(giants, giant, giant) && missing(stars, pulsar, { mass: 1.3 }, 0.04) && whole.every((item, i) => missing(item, giant, [pulsar, hole][i])));
check("on the map of the Solar System the page says that they join much too early", /once they are within 0\.3 AU\. In nature waves alone would need about 1\.3 trillion years from a round orbit that wide/.test(solar.hint) && /1\.7 × 10⁵⁴ erg, the light of 1,400 Suns over 10 billion years/.test(solar.hint), solar.hint);
check("two giants need no such excuse", /390,000 Suns of mass left/.test(giants.hint) && !/In nature/.test(giants.hint), giants.hint);
check("a hole swallowed whole tells its waves too", whole.every(({ hint }) => /swallowed whole\. 0\.\d+ Suns of mass left as gravitational waves/.test(hint)), whole[0].hint);
check("one ripple starts where they met, and none where a star is torn apart", [solar, giants, stars, ...whole].every(({ ripples, place }) => ripples.length === 1 && Math.hypot(ripples[0].x - place.x, ripples[0].y - place.y) < 1e-9) && !bare.ripples.length && !bare.waves && !/waves|erg/.test(bare.hint), bare.hint);
check("two holes throw out nothing", !/gas/.test(holes.hint) && /gravitational waves/.test(holes.hint), holes.hint);

// Gas is spread out in the picture only near a hole that is drawn too wide.
const drawn = (x, most = 5) => stretch({ x, y: 0, vx: 1, vy: 1 }, most, 0.05);
const places = Array.from({ length: 400 }, (_, i) => 0.005 * (i + 0.7));
check("the picture leaves gas alone where nothing needs to be spread", drawn(0.3, 1).x === 0.3 && drawn(0.4).x === 0.4);
check("spread gas keeps its order", places.every((x, i) => !i || drawn(x).x > drawn(places[i - 1]).x));
check("gas right at the hole is spread by the full amount, and far away hardly", Math.abs(drawn(1e-5).x / 1e-5 - 5) < 0.01 && drawn(20).x / 20 < 1.05, (drawn(20).x / 20).toFixed(3));
check("the drawn speed is the pace of the drawn place", places.every((x) => Math.abs((drawn(x + 1e-6).x - drawn(x - 1e-6).x) / 2e-6 - drawn(x).vx) < 1e-4));

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
