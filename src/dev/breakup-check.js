// Headless check of moons and planets torn apart by a planet or a star. Run: node src/dev/breakup-check.js
import { APP_CONFIG } from "../config.js";
import { createObject } from "../objects/catalog.js";
import { dangerFor, limitOf } from "../simulation/breakup.js";
import { contactOf, radiusOnMap } from "../simulation/contact.js";
import { moveBody, setObject } from "../simulation/edit.js";
import { paceOf } from "../simulation/pace.js";
import { daysPerUnit } from "../simulation/real-systems.js";
import { prepare, rulesOf, tidesFor } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { createAppState } from "../state.js";

let failed = 0;
const check = (name, passed, detail = "") => {
  if (!passed) failed += 1;
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail === "" ? "" : `: ${detail}`}`);
};
const AU_KM = 1.495978707e8;
const named = (list, name) => list.find((body) => body.name === name);
const away = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function open(id, change = (bodies) => bodies) {
  const state = createAppState();
  const scene = getScene(id);
  Object.assign(state.simulation, rulesOf(scene));
  state.simulation.bodies = prepare(change(prepare(scene.bodies, state.simulation)), state.simulation);
  state.simulation.pace = paceOf(state.simulation.bodies, state.simulation.calm, state.simulation.heavy, state.simulation.quick);
  state.simulation.tides = tidesFor(state.simulation, false);
  return state;
}
const run = (state, steps) => { for (let i = 0; i < steps; i += 1) stepSimulation(state); return state.simulation; };
const dtOf = ({ pace }) => APP_CONFIG.physics.timeStep * pace;
// Puts a body at so many times its limit on a circular orbit, as a visitor does by dragging it.
const dragged = (id, name, center, times) => open(id, (bodies) => {
  const [body, heavy] = [named(bodies, name), named(bodies, center)];
  const { au } = rulesOf(getScene(id));
  return moveBody(bodies, body.id, { x: heavy.position.x + times * limitOf(heavy, body, au), y: heavy.position.y });
});

// The distances, against densities published by NASA. Factor 2.46 for a drop: Leinhardt et al. 2012.
{
  const { bodies, au } = open("jupiter-moons").simulation;
  const jupiter = named(bodies, "Jupiter");
  for (const [name, density] of [["Io", 3530], ["Europa", 3010], ["Ganymede", 1940], ["Callisto", 1830]]) {
    const km = limitOf(jupiter, named(bodies, name), au) * au * AU_KM;
    const expected = 2.46 * 69911 * Math.cbrt(1326 / density);
    check(`${name}: the limit follows from the densities`, Math.abs(km / expected - 1) < 0.005, `${Math.round(km)} km, expected ${Math.round(expected)}`);
  }
  const sized = (kind, options) => setObject([named(bodies, "Io")], "Io", createObject(kind, options))[0];
  const rock = (km) => ({ ...sized("asteroid", {}), mass: 1e-15, object: { ...sized("asteroid", {}).object, own: { radius: km / 695700 } } });
  const wide = (km) => 2 * radiusOnMap(rock(km), au) * au * AU_KM;
  check("a rock 120 km wide is torn apart, one 80 km wide holds", Math.abs(wide(60) - 120) < 1 && limitOf(jupiter, rock(60), au) > 0 && limitOf(jupiter, rock(40), au) === 0);
  check("a star does not break like a moon", limitOf(sized("star", { mass: 50 }), sized("star", { mass: 0.2 }), au) === 0);
  check("small bodies, black holes and near equals are left out", limitOf(jupiter, sized("asteroid", {}), au) === 0 && limitOf(jupiter, sized("comet", {}), au) === 0
    && limitOf(sized("black-hole", { mass: 10 }), named(bodies, "Io"), au) === 0 && limitOf(jupiter, { ...jupiter, mass: 0.5 * jupiter.mass }, au) === 0);
  check("a map without a true scale has no limit", limitOf(jupiter, named(bodies, "Io"), null) === 0);
}

// Just outside a moon stays, just inside it is torn apart.
{
  const outside = run(dragged("jupiter-moons", "Io", "Jupiter", 1.05), 4000);
  check("5% outside the limit Io stays whole", Boolean(named(outside.bodies, "Io")) && outside.tides.stones.length === 0);
  const start = dragged("jupiter-moons", "Io", "Jupiter", 0.95);
  const total = (key, list) => ["x", "y"].map((axis) => list.reduce((sum, body) => sum + (key ? body.mass * body[key][axis] : body.mass / 2), 0));
  const [mass, momentum, middle] = [null, "velocity", "position"].map((key) => total(key, start.simulation.bodies));
  const { bodies, tides, au } = run(start, 1);
  const close = (key, before) => total(key, bodies).every((value, i) => Math.abs(value - before[i]) < 1e-12);
  check("5% inside it is torn apart, once", !named(bodies, "Io") && bodies.length === 4 && tides.events === 1 && tides.last.ring === true && Math.abs(tides.last.km - 124000) < 1000, `${Math.round(tides.last.km)} km`);
  check("mass, momentum and center of mass stay", close(null, mass) && close("velocity", momentum) && close("position", middle.map((value, i) => value + momentum[i] * dtOf(start.simulation)))); // the center drifts on

  // The ring: circles outside the planet, closes, stays narrow.
  const jupiter = () => named(start.simulation.bodies, "Jupiter");
  const spread = () => {
    const angles = tides.stones.map((stone) => Math.atan2(stone.y - jupiter().position.y, stone.x - jupiter().position.x)).sort((a, b) => a - b);
    return Math.max(...angles.map((angle, i) => (i ? angle - angles[i - 1] : angle - angles.at(-1) + 2 * Math.PI))) * 180 / Math.PI;
  };
  const first = tides.stones.length;
  const limit = 0.95 * 124000 / AU_KM / au;
  const turn = 2 * Math.PI * Math.sqrt(limit ** 3 / jupiter().mass);
  const begin = spread();
  // One step of one stone against Newton's law.
  const [stone, dt] = [{ ...tides.stones[7] }, dtOf(start.simulation)];
  run(start, 1);
  const [now, center] = [tides.stones.find((item) => Math.abs(item.x - stone.x - item.vx * dt) < 1e-12 && Math.abs(item.y - stone.y - item.vy * dt) < 1e-12), jupiter()];
  const force = now && Math.hypot(now.vx - stone.vx, now.vy - stone.vy) / dt * away(stone, center.position) ** 2 / center.mass;
  check("a stone is pulled as by Newton", Math.abs(force - 1) < 1e-4, force?.toFixed(6));
  run(start, Math.round(20 * turn / dt) - 1);
  const far = tides.stones.map((stone) => away(stone, jupiter().position) / limit);
  check("a moon torn apart on a circle becomes a closed, narrow ring", begin > 340 && spread() < 15 && Math.min(...far) > 0.75 && Math.max(...far) < 1.3,
    `after 20 turns, ${(20 * turn * daysPerUnit(au)).toFixed(1)} days, widest gap ${spread().toFixed(0)} degrees, ${Math.min(...far).toFixed(2)} to ${Math.max(...far).toFixed(2)} of the distance`);
  check("no stone of it is lost", tides.stones.length === first, `${first}`);

  // Without Jupiter the stones go out.
  const { simulation } = start;
  const orphans = simulation.bodies.filter((body) => body.name !== "Jupiter");
  simulation.tides = tidesFor({ ...simulation, bodies: orphans }, false, simulation);
  simulation.bodies = orphans;
  check("an edit keeps the stones", simulation.tides.stones.length === first);
  run(start, 1000);
  check("stones without their planet go out", simulation.tides.stones.length === 0);
  const eaten = run(dragged("jupiter-moons", "Io", "Jupiter", 0.95), 1);
  const alone = { simulation: { ...eaten, bodies: eaten.bodies.filter((body) => body.name !== "Jupiter") } };
  check("also when something swallowed the planet", eaten.tides.stones.length > 0 && run(alone, 1000).tides.stones.length === 0);
}

// All moons torn apart one after the other: the oldest stones make room.
{
  const state = open("trappist-1", (bodies) => { const star = named(bodies, "TRAPPIST-1"); const { au } = rulesOf(getScene("trappist-1")); return bodies.reduce((list, body, i) => (body === star ? list : moveBody(list, body.id, { x: star.position.x + 0.9 * limitOf(star, body, au) * Math.cos(i), y: star.position.y + 0.9 * limitOf(star, body, au) * Math.sin(i) })), bodies); });
  const { tides } = run(state, 12);
  check("many torn bodies leave no more stones than a phone can draw", tides.events > 4 && tides.stones.length <= 1200 && tides.stones.length > 900, `${tides.events} bodies, ${tides.stones.length} stones`);
}

// Straight down: torn apart first, and then the stones fall into the planet.
{
  const state = open("jupiter-moons", (bodies) => bodies.map((body) => (body.name === "Io" ? { ...body, position: { x: 0.4, y: 0 }, velocity: { x: -0.02, y: 0 } } : body)));
  const { tides } = state.simulation;
  let most = 0;
  let hot = 0;
  for (let i = 0; i < 3000; i += 1) { stepSimulation(state); most = Math.max(most, tides.stones.length); hot = Math.max(hot, tides.heat.get("Jupiter") ?? 0); }
  check("a moon that falls straight in is torn apart and its stones hit the planet", tides.last?.ring === true && most > 250 && tides.stones.length < 0.1 * most && hot > 0.5, `${most} stones, ${tides.stones.length} left`);
}

// Not made for one scene: planets of a small star follow the same rule.
{
  const { bodies, tides } = run(dragged("trappist-1", "b", "TRAPPIST-1", 0.95), 5);
  check("a planet of TRAPPIST-1 is torn apart by its star", !named(bodies, "b") && tides.stones.length > 0);
}

// No body of any scene is in danger where it starts, and the circle on the map is there only where the rule works.
{
  const inside = [];
  const circles = [];
  for (const scene of SCENES) {
    const { simulation } = open(scene.id);
    if (!simulation.tides) continue;
    for (const body of simulation.bodies) {
      const danger = dangerFor(simulation, body.id);
      if (!danger) continue;
      if (!circles.includes(scene.id)) circles.push(scene.id);
      if (danger.radius <= contactOf(danger.center, body, dtOf(simulation), simulation.au) || away(danger.center.position, body.position) < 1.5 * danger.radius) inside.push(`${scene.id} ${body.name}`);
    }
  }
  check("no scene starts with a body in danger", inside.length === 0, inside.join(", "));
  check("the circle is offered where the limit lies outside touching", circles.join() === "earth-moon,jupiter-moons,saturn-moons,uranus-moons,neptune-moons,trappist-1", circles.join(", "));
}

process.exitCode = failed ? 1 : 0;
