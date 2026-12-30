// Headless check of Compare: the same start by two laws of gravity at once. Run: node src/dev/compare-check.js
import { createNews } from "../app/news.js";
import { createPassing } from "../app/passing.js";
import { readStart, writeStart } from "../app/shared-start.js";
import { createSwitches } from "../app/switches.js";
import { createView } from "../app/view.js";
import { createWorld } from "../app/world.js";
import { createObject } from "../objects/catalog.js";
import { comparable, farthestApart, measureApart } from "../simulation/apart.js";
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
  Object.assign(state.simulation, { presetId: id, ...rulesOf(scene), ...(solver && { solver }) });
  Object.assign(state.ui, { speed: 30, paused: false });
  world.begin(scene.bodies, false);
  let now = 0;
  const run = (frames) => { passing.rest(); passing.move(now); for (let i = 0; i < frames; i += 1) { now += 16; passing.move(now); } };
  // Until the orbit has turned that many times on both maps.
  const turns = (count) => { for (let i = 0; i < 400 && !(state.simulation.twinTurning?.passes >= count && state.simulation.turning.passes >= count); i += 1) run(50); };
  const line = () => { readTurn(state.simulation, state.ui.solver, state.ui.selectedBodyId); return paper["turn-readout"].textContent; };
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
check("Twin takes the place of Compare, and the other way round", [twinLaw && "two laws", !twin && "no twin", solver !== "precise" && `${solver} stays`, same(one.state.simulation.bodies, twin ?? []) && "nothing was moved"]);
one.world.toggleComparison();
check("Compare takes the place of Twin with a copy that is not moved", [!one.state.simulation.twinLaw && "no comparison", !same(one.state.simulation.bodies, one.state.simulation.twin) && "moved"]);

check("a copied link opens the comparison", ids.map((id) => {
  const from = openPage(id);
  from.world.toggleComparison();
  const { many, solver: law } = from.state.simulation;
  const opened = readStart(writeStart(id, { solver: law, many, sizes: false, zone: false }, from.world.start()));
  return !(opened?.twin === LAW && opened.solver === "einstein" && opened.scene.id === id) && `${id}: ${opened?.twin} ${opened?.solver}`;
}));

// Is energy enough? The simple way beside the precise one, on every map with real distances.
const chosen = (id) => { const own = openPage(id, "newton"); own.state.ui.solver = "newton"; own.world.toggleComparison(); return own; };
const real = SCENES.filter((scene) => rulesOf(scene).measurable).map(({ id }) => id);
check("whoever chooses the simple way can compare it with the precise one on every map with real distances", real.map((id) => {
  const own = chosen(id);
  own.run(20);
  const { solver: law, twinLaw: other } = own.state.simulation;
  return !(comparable(own.state.simulation) && law === "newton" && other === "precise" && /^.+ is .+ pale copy · the energy |where it belongs · the energy /.test(own.line())) && `${id}: ${law} ${other} ${own.line()}`;
}), `${real.length} maps`);
check("elsewhere, and with another way, it is not offered", SCENES.flatMap((scene) => {
  const rules = rulesOf(scene);
  return [!rules.measurable && comparable({ ...rules, solver: "newton" }) && `${scene.id}: invented`, !rules.compared && ["precise", "einstein"].some((law) => comparable({ ...rules, solver: law })) && `${scene.id}: precise`];
}));

const lesson = chosen("solar-system");
const [simple, exact] = ["newton", "precise"].map((law) => { const own = openPage("solar-system", law); own.state.simulation.tides = null; return own; });
while (lesson.state.simulation.stepCount < 6000) for (const own of [lesson, simple, exact]) own.run(25);
const direction = ({ state: { simulation: { bodies } } }, name) => { const [sun, body] = ["Sun", name].map((wanted) => bodies.find((item) => item.name === wanted)); return Math.atan2(body.position.y - sun.position.y, body.position.x - sun.position.x); };
const behind = (name) => { const turn = direction(exact, name) - direction(simple, name); return Math.atan2(Math.sin(turn), Math.cos(turn)) * 180 / Math.PI; };
const told = lesson.line();
const degrees = Number(told.match(/^Mercury is ([0-9.]+)° behind/)?.[1]);
const share = lesson.state.simulation.apart.energy;
check("in the Solar System Mercury is far behind, by as much as two maps of their own say, and energy tells nothing", [!(Math.abs(degrees - behind("Mercury")) < 0.06) && `${degrees} instead of ${behind("Mercury")}`, !(degrees > 16 && degrees < 18) && "not the number of the guide", !(share > 0 && share < 1 / 8e5) && `energy ${share}`], told);
lesson.world.select(lesson.state.simulation.bodies.find(({ name }) => name === "Earth").id);
check("the line follows the chosen body", [!lesson.line().startsWith("Earth is ") && lesson.line()]);
lesson.world.select(lesson.state.simulation.bodies.find(({ name }) => name === "Sun").id);
check("and tells of the farthest one when the chosen body circles nothing", [!lesson.line().startsWith("Mercury is ") && lesson.line()]);

// Bodies led by hand: the angle goes on past a full turn, on both ways around.
const led = (way) => {
  const at = (angle) => ({ position: { x: Math.cos(angle), y: Math.sin(angle) }, velocity: { x: -way * Math.sin(angle), y: way * Math.cos(angle) } });
  const sun = { id: "sun", name: "Sun", mass: 1, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } };
  const map = { solver: "newton", twinLaw: "precise", apart: null };
  for (let i = 0; i <= 50; i += 1) {
    const [late, right] = [way * i * 0.8, way * i].map((angle) => [sun, { id: "p", name: "P", mass: 1e-6, ...at(angle) }]);
    Object.assign(map, { bodies: late, twin: right });
    measureApart(map, i === 10 ? 1e-3 : 1e-9);
  }
  return map;
};
check("the angle counts on past a full turn, on both ways around, and the largest error of the energy is kept", [1, -1].flatMap((way) => { const map = led(way); const { angle } = farthestApart(map); return [Math.abs(angle + 10) > 1e-9 && `${way}: ${angle}`, map.apart.energy !== 1e-3 && `energy ${map.apart.energy}`]; }));
// The energies of the two orbits differ by a share of the pull that is known here: 8% is only late, 12% is another way.
const parting = (share) => {
  const sun = { id: "sun", name: "Sun", mass: 1, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } };
  const [own, right] = [share, 0].map((more) => [sun, { id: "p", name: "P", mass: 0, position: { x: 1, y: 0 }, velocity: { x: 0, y: Math.sqrt(1 + 2 * more) } }]);
  const map = { solver: "newton", twinLaw: "precise", apart: null, bodies: own, twin: right };
  measureApart(map, 0);
  return farthestApart(map).parted;
};
check("two orbits part when their energies differ by a tenth of the pull", [parting(0.08) && "8%", !parting(0.12) && "12%", parting(-0.08) && "-8%", !parting(-0.12) && "-12%"]);
const long = led(1);
Object.assign(paper["turn-readout"], { textContent: "" });
readTurn(long, "newton", null);
check("past a full turn the line counts turns, and the error of the energy is told", [!paper["turn-readout"].textContent.startsWith("P is 1.6 turns behind its pale copy · the energy was never wrong by more than 1 part in 1,000") && paper["turn-readout"].textContent]);
const wild = chosen("solar-system");
wild.world.edit(addBody(wild.state.simulation.bodies, createObject("star", { mass: 20 }), { x: 3, y: 3 }));
for (let i = 0; i < 40 && !wild.line().includes("goes another way"); i += 1) wild.run(50);
check("after a close encounter no angle is told", [!/^.+ goes another way than its pale copy/.test(wild.line()) && wild.line()]);
const two = { bodies: [{ id: "p", name: "P" }, { id: "q", name: "Q" }], apart: { angles: new Map([["p", { angle: 3, parted: false }], ["q", { angle: 0.1, parted: true }]]) } };
check("a body that goes another way is told before one that is only late", [farthestApart(two).name !== "Q" && "P", !farthestApart(two).parted && "as late"]);
check("on no real map does a body part from its copy by itself", real.map((id) => { const own = chosen(id); own.run(200); return own.line().includes("another way") && `${id}: ${own.line()}`; }));
const alone = led(1);
alone.twin = alone.twin.slice(0, 1);
measureApart(alone, 0);
check("a body that is gone on one of the two maps is not compared", [farthestApart(alone)]);

lesson.world.edit(addBody(lesson.state.simulation.bodies, createObject("rocky"), { x: 90, y: 0 }));
check("an edit begins the count anew", [lesson.state.simulation.apart && "goes on", lesson.state.simulation.twinLaw !== "precise" && "ended"]);
lesson.switches.onSolver("precise");
const guide = openPage("solar-system", "precise");
guide.switches.onSolver("newton");
const [hinted, plain] = [guide.state.ui.hint, (() => { const own = openPage("chaos", "precise"); own.switches.onSolver("newton"); return own.state.ui.hint; })()];
check("whoever chooses the simple way hears of Compare where it is offered", [!hinted.includes("Compare shows") && hinted, plain.includes("Compare shows") && plain]);
check("where Einstein beside Newton shows nothing, the precise way ends the comparison", [lesson.state.simulation.twinLaw, lesson.state.simulation.solver !== "precise" && lesson.state.simulation.solver]);
const sent = chosen("solar-system");
const link = writeStart("solar-system", { solver: "newton", many: sent.state.simulation.many, sizes: false, zone: false }, sent.world.start());
const opened = readStart(link);
check("a link opens it, and one that asks for it with the precise way is refused", [!(opened?.twin === LAW && opened.solver === "newton") && "not opened", !link.includes("/newton/") && "no way named", readStart(link.replace("/newton/", "/precise/")) && "opened"]);

const pale = openPage("rosette");
const none = paleBodies(pale.state.simulation).length;
pale.world.toggleComparison();
const drawn = paleBodies(pale.state.simulation);
check("the copy has names and lines of its own", [none && "a copy without Compare", drawn.some(({ id }) => pale.world.bodyById(id)) && "a name twice", !drawn[1]?.name.endsWith(", Newton, precise") && drawn[1]?.name]);

for (const { name, bad, detail } of results) console.log(`${bad.length ? "FAIL" : "PASS"} ${name}${detail ? `: ${detail}` : ""}${bad.length ? ` | ${bad.slice(0, 5).join("; ")}` : ""}`);
process.exitCode = results.every(({ bad }) => !bad.length) ? 0 : 1;
