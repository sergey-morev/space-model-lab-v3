// What the checks of the worlds of planets have in common. Not a check by itself: the checks in the folder above use it.
import { APP_CONFIG, AU_KM } from "../../config.js";
import { createRenderer } from "../../render/renderer.js";
import { moveBodies } from "../../simulation/mover.js";
import { paceOf } from "../../simulation/pace.js";
import { daysPerUnit } from "../../simulation/real-systems.js";
import { prepare, rulesOf, tidesFor } from "../../simulation/rules.js";
import { getScene } from "../../simulation/scenes.js";
import { createSpin } from "../../render/spin.js";
import { createAppState } from "../../state.js";

export const DEGREES = 180 / Math.PI;
// An angle between -180 and 180.
export const turn = (angle) => ((angle % 360) + 540) % 360 - 180;

// One failure is enough for the whole file to end as failed.
export function check(name, passed, detail = "") {
  if (!passed) process.exitCode = 1;
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail === "" ? "" : `: ${detail}`}`);
}

// A world as the page opens it. usual: its step; days: in one unit of its time; KM: in one unit of its length.
export function worldOf(id, own = {}) {
  const scene = getScene(id);
  const map = { ...rulesOf(scene), solver: "newton", ...own };
  const start = prepare(scene.bodies, map);
  return { map, start, usual: APP_CONFIG.physics.timeStep * paceOf(start, map.calm, map.heavy, map.quick), days: daysPerUnit(map.au), KM: AU_KM * map.au };
}

export const named = (bodies, name) => bodies.find((body) => body.object?.named === name.toLowerCase());

// Where a body is, seen from a center: direction in degrees, distance in km, and the way it goes around.
export function from(center, body, KM) {
  const [x, y, vx, vy] = ["position", "velocity"].flatMap((key) => ["x", "y"].map((axis) => body[key][axis] - center[key][axis]));
  return { angle: Math.atan2(y, x) * DEGREES, km: Math.hypot(x, y) * KM, sense: Math.sign(x * vy - y * vx) };
}

// How far each moon is from its real place, at worst, up to the given day. nasa: rows of [day, [[angle, km] of each moon]].
// The simple way takes steps as on the page; the two exact ones take steps so many times longer, which saves a minute.
export const comparing = ({ start, usual, days }, names, nasa, seen, longer = 8) => (rules, until) => {
  let [bodies, day] = [start, 0];
  const worst = names.map(() => ({ angle: 0, km: 0 }));
  for (const [next, places] of nasa.filter(([at]) => at <= until)) {
    const count = Math.ceil((next - day) / days / usual / (rules.solver === "newton" ? 1 : longer));
    const dt = (next - day) / days / count;
    for (let i = 0; i < count; i += 1) bodies = moveBodies(bodies, dt, rules, { time: day / days + i * dt });
    day = next;
    places.forEach(([angle, km], i) => {
      const now = seen(bodies, names[i]);
      worst[i] = { angle: Math.max(worst[i].angle, Math.abs(turn(now.angle - angle))), km: Math.max(worst[i].km, Math.abs(now.km / km - 1)) };
    });
  }
  return { worst, bodies };
};
export const told = (names, worst, digits = 2) => worst.map(({ angle, km }, i) => `${names[i]} ${angle.toFixed(2)} (${(100 * km).toFixed(digits)}%)`).join(", ");

// How often a drawn body turns around itself in so many days, by the clock of the map.
export function turnsOf(body, length) {
  const spin = createSpin();
  let [sum, before] = [0, spin([body], 0, 0)(body)];
  for (let i = 1; i <= 1200; i += 1) {
    const now = spin([body], i / 60, length * i / 1200)(body);
    sum += (((now - before) / (2 * Math.PI) + 1.5) % 1 + 1) % 1 - 0.5;
    before = now;
  }
  return sum;
}

// What the plain drawing puts on a map of 1000 by 600, with a pen that writes down what it is told.
// dots: of the screen in one pixel; middle: the common center of mass.
export function drawnOn(map, bodies, zoom, { dots = 1, selected = null, middle = null } = {}) {
  const [arcs, words] = [[], []];
  let wide = 0;
  globalThis.window = { devicePixelRatio: dots };
  const canvas = { width: 1000 * dots, height: 600 * dots, clientWidth: 1000 };
  const soft = () => ({ addColorStop() {} });
  const own = { canvas, measureText: (text) => ({ width: 7 * text.length }), createRadialGradient: soft, createLinearGradient: soft, arc: (x, y, r) => arcs.push({ x, y, r }), stroke: () => { if (arcs.length) Object.assign(arcs.at(-1), { wide, seen: own.globalAlpha }); }, fillText: (text, x, y) => words.push([text, x, y]) };
  const pen = new Proxy(own, { get: (all, key) => (key in all ? all[key] : () => {}), set: (all, key, value) => { if (key === "lineWidth") wide = value; else if (key !== "canvas") all[key] = value; return true; } });
  canvas.getContext = () => pen;
  globalThis.document = { createElement: () => ({ ...canvas, getContext: () => pen }) };
  const state = createAppState();
  Object.assign(state.simulation, map, { bodies });
  state.simulation.tides = tidesFor(state.simulation, false);
  if (middle) state.diagnostics = { current: { barycenter: { ...middle, finite: true } } };
  Object.assign(state.ui, { beauty: false, moons: "off", selectedBodyId: selected });
  createRenderer(canvas).draw(state, { center: { x: 0, y: 0 }, zoom });
  return { arcs, words };
}
