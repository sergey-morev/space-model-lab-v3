// Headless check of Compare: the same start by two laws of gravity at once. Run: node src/dev/compare-check.js
import { createNews } from "../app/news.js";
import { createPassing } from "../app/passing.js";
import { readStart, writeStart } from "../app/shared-start.js";
import { createSwitches } from "../app/switches.js";
import { createView } from "../app/view.js";
import { createWorld } from "../app/world.js";
import { createObject } from "../objects/catalog.js";
import { LAW, paleBodies } from "../simulation/compare.js";
import { addBody } from "../simulation/edit.js";
import { rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";
import { createAppState } from "../state.js";
import { initTurnPanel } from "../ui/turn-panel.js";

const results = [];
const check = (name, bad, detail = "") => results.push({ name, bad: bad.filter(Boolean), detail });

const paper = { "turn-panel": {}, "turn-readout": {} };
const readTurn = initTurnPanel({ getElementById: (id) => paper[id] });
globalThis.window = { devicePixelRatio: 1 };
globalThis.performance = { now: () => 0 }; // no step is ever late

function openPage(id, solver = null) {
  const scene = getScene(id);
  const state = createAppState();
  const box = { width: 1000, height: 600 };
  const view = createView({ ...box, getBoundingClientRect: () => box }, state);
  const news = createNews(state);
  const world = createWorld(state, { onBegin() {} });
  const passing = createPassing(state, { world, view, news, setNebulaYears() {} });
  const nothing = () => {};
  const switches = createSwitches(state, { restartDrift: world.restartDrift, lawChosen: world.lawChosen, restring: world.restring, refillRocks: nothing, loadChanged: nothing, zoneSeen: nothing });
  Object.assign(state.simulation, { presetId: id, ...rulesOf(scene), solver: solver ?? scene.solver ?? "newton" });
  Object.assign(state.ui, { speed: 30, paused: false });
  world.begin(scene.bodies, false);
  let now = 0;
  const run = (frames) => { passing.rest(); passing.move(now); for (let i = 0; i < frames; i += 1) { now += 16; passing.move(now); } };
  // Until the orbit has turned that many times on both maps.
  const turns = (count) => { for (let i = 0; i < 400 && !(state.simulation.twinTurning?.passes >= count && state.simulation.turning.passes >= count); i += 1) run(50); };
  const line = () => { readTurn(state.simulation); return paper["turn-readout"].textContent; };
  return { state, world, switches, run, turns, line };
}
const places = (bodies) => JSON.stringify(bodies.map(({ id, position, velocity }) => [id, position, velocity]));
const same = (a, b) => places(a) === places(b);

// What the line under the map has to say on each map. The large numbers are the measured or predicted ones, see docs/SOURCES.md.
const MAPS = {
  mercury: [/Einstein's correction: 43(\.0)?″ per century/, /Newton, precise \(pale\): 0(\.\d+)?″ per century/],
  "hulse-taylor": [/Einstein's correction: 4\.2[23]° per year/, /Newton, precise \(pale\): -?[0-9.]+″ per year/],
  "galactic-center": [/Einstein's correction: 1[12](\.\d)?′ per turn/, /Newton, precise \(pale\): -?[01](\.\d+)?″ per turn/],
  rosette: [/Einstein's correction: 6\.\d+° per turn/, /Newton, precise \(pale\): 0(\.\d+)?″ per turn/]
};
const ids = Object.keys(MAPS);
check("Compare is offered on these maps only", [SCENES.filter((scene) => rulesOf(scene).compared).map(({ id }) => id).sort().join() !== [...ids].sort().join() && SCENES.filter((scene) => rulesOf(scene).compared).map(({ id }) => id).join()], ids.join(", "));

const seen = [];
check("both numbers stand side by side and are the right ones", ids.map((id) => {
  const page = openPage(id);
  page.world.toggleComparison();
  page.turns(2);
  const line = page.line();
  seen.push(line);
  return !MAPS[id].every((wanted) => wanted.test(line)) && `${id}: ${line}`;
}));
for (const line of seen) console.log(`  ${line}`);

check("each of the two moves as it does alone, to the last digit", ids.flatMap((id) => {
  const page = openPage(id);
  page.world.toggleComparison();
  const alone = ["einstein", "precise"].map((law) => { const one = openPage(id, law); one.state.simulation.tides = null; one.run(300); return one.state.simulation; });
  page.run(300);
  const { bodies, twin, time } = page.state.simulation;
  return [!same(bodies, alone[0].bodies) && `${id}: Einstein`, !same(twin, alone[1].bodies) && `${id}: Newton`, alone.some((one) => one.time !== time) && `${id}: the clocks`, same(bodies, twin) && `${id}: no difference`];
}));

check("both begin at the same place, and a map without Compare goes on as before", ids.flatMap((id) => {
  const page = openPage(id);
  const before = page.state.simulation.solver;
  const quiet = openPage(id);
  quiet.world.toggleComparison();
  const { bodies, twin } = quiet.state.simulation;
  const start = same(bodies, twin);
  quiet.world.toggleComparison();
  const { twinLaw, twin: left, solver, lawBefore } = quiet.state.simulation;
  page.run(100);
  quiet.run(100);
  return [!start && `${id}: two starts`, (twinLaw || left || lawBefore) && `${id}: something stays`, solver !== before && `${id}: ${solver} stays instead of ${before}`, !same(page.state.simulation.bodies, quiet.state.simulation.bodies) && `${id}: another way`];
}));

const page = openPage("hulse-taylor");
const { simulation } = page.state;
page.world.toggleComparison();
page.run(100);
const [begun] = [page.world.start()];
page.world.begin(begun.bodies, begun.twin, begun);
check("Restart keeps the comparison and begins both anew", [simulation.twinLaw !== "precise" && simulation.twinLaw, !same(simulation.bodies, simulation.twin) && "two starts", simulation.time !== 0 && "time"]);
page.run(100);
page.world.edit(addBody(simulation.bodies, createObject("rocky"), { x: 30, y: 0 }));
check("a body added comes to both, and both begin together", [simulation.twinLaw !== "precise" && "the comparison ended", simulation.twin?.length !== 3 && "not in the copy", !same(simulation.bodies, simulation.twin) && "two starts"]);
page.run(100);
page.world.select("added-1");
page.run(20);
check("the line follows the selected body on both maps", [simulation.twinTurning?.id !== "added-1" && simulation.twinTurning?.id, !page.line().startsWith(simulation.bodies[2].name) && page.line()]);
page.world.select(null);

page.switches.onSolver("newton");
check("another choice of the law begins both together, and the simple way is called an error of computing", [simulation.twinLaw !== "precise" && simulation.twinLaw, simulation.solver !== "newton" && simulation.solver, !same(simulation.bodies, simulation.twin) && "two starts", !page.state.ui.hint.includes("error of computing") && page.state.ui.hint]);
page.switches.onSolver("precise");
check("beside the precise Newton stands Einstein", [simulation.twinLaw !== "einstein" && simulation.twinLaw, !page.state.ui.hint.includes("pale by Einstein's correction") && page.state.ui.hint]);
page.world.toggleComparison();
check("a law chosen by hand stays when the comparison ends", [simulation.solver !== "precise" && simulation.solver]);

const one = openPage("galactic-center");
one.world.toggleComparison();
one.world.toggleTwin();
const { twinLaw, twin, solver } = one.state.simulation;
check("Twin takes the place of Compare, and the other way round", [twinLaw && "two laws", !twin && "no twin", solver !== "newton" && `${solver} stays`, same(one.state.simulation.bodies, twin ?? []) && "nothing was moved"]);
one.world.toggleComparison();
check("Compare takes the place of Twin with a copy that is not moved", [!one.state.simulation.twinLaw && "no comparison", !same(one.state.simulation.bodies, one.state.simulation.twin) && "moved"]);

check("a copied link opens the comparison", ids.map((id) => {
  const from = openPage(id);
  from.world.toggleComparison();
  const { many, solver: law } = from.state.simulation;
  const opened = readStart(writeStart(id, { solver: law, many, sizes: false, zone: false }, from.world.start()));
  return !(opened?.twin === LAW && opened.solver === "einstein" && opened.scene.id === id) && `${id}: ${opened?.twin} ${opened?.solver}`;
}));

const pale = openPage("rosette");
const none = paleBodies(pale.state.simulation).length;
pale.world.toggleComparison();
const drawn = paleBodies(pale.state.simulation);
check("the copy has names and lines of its own", [none && "a copy without Compare", drawn.some(({ id }) => pale.world.bodyById(id)) && "a name twice", !drawn[1]?.name.endsWith(", Newton, precise") && drawn[1]?.name]);

for (const { name, bad, detail } of results) console.log(`${bad.length ? "FAIL" : "PASS"} ${name}${detail ? `: ${detail}` : ""}${bad.length ? ` | ${bad.slice(0, 5).join("; ")}` : ""}`);
process.exitCode = results.every(({ bad }) => !bad.length) ? 0 : 1;
