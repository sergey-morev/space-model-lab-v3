// Headless check of bent light. Run: node src/dev/lens-check.js
import { bendArcseconds, bendersOf, bentPoint, brighter, imagesOf, lensesOf, lightOf, ringAu, seenAt } from "../simulation/lens.js";
import { paceOf } from "../simulation/pace.js";
import { prepare, rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";
import { stepSimulation } from "../simulation/step.js";
import { createAppState } from "../state.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const near = (value, wanted, share) => Math.abs(value / wanted - 1) < share;
const open = (id) => {
  const state = createAppState();
  const scene = getScene(id);
  Object.assign(state.simulation, rulesOf(scene));
  state.simulation.bodies = prepare(scene.bodies, state.simulation);
  state.simulation.pace = paceOf(state.simulation.bodies, state.simulation.calm, state.simulation.heavy);
  return state;
};

check("light at the edge of the Sun bends by 1.75 arcseconds", near(bendArcseconds(1, 695700), 1.75, 0.003), bendArcseconds(1, 695700).toFixed(3));

// Pictures of a point: where the formula puts them, the light of that point must arrive.
const single = [{ x: 0, y: 0, square: 2.25 }];
check("both pictures of a point show that point", [0.05, 0.4, 1, 3, 8].every((away) => {
  const [own, other] = imagesOf(away, 1.5);
  return Math.abs(seenAt(own, 0, single)[0] - away) < 1e-9 && Math.abs(seenAt(-other, 0, single)[0] - away) < 1e-9;
}));
check("a point exactly behind is seen as a ring", Array.from({ length: 12 }, (_, i) => i / 12 * 2 * Math.PI).every((angle) => Math.hypot(...seenAt(1.5 * Math.cos(angle), 1.5 * Math.sin(angle), single)) < 1e-9));

// A lens makes things brighter only by making them larger. Count the area of a small disc seen through it.
function area(lenses, at, radius) {
  const cell = 0.004;
  let count = 0;
  for (let x = -5; x < 5; x += cell) for (let y = -5; y < 5; y += cell) {
    const [skyX, skyY] = seenAt(x, y, lenses);
    if ((skyX - at) ** 2 + skyY ** 2 < radius * radius) count += 1;
  }
  return count * cell * cell / (Math.PI * radius * radius);
}
const counted = [0.6, 1.2].map((u) => [area([{ x: 0, y: 0, square: 1 }], u, 0.08), brighter(u)]);
check("counted on the map, the area grows as much as the formula says", counted.every(([a, b]) => near(a, b, 0.02)), counted.map(([a, b]) => `${a.toFixed(3)} and ${b.toFixed(3)}`).join(", "));
const halves = [{ x: 0, y: 0, square: 0.5 }, { x: 0, y: 0, square: 0.5 }];
check("two masses in one place act as one", Math.abs(seenAt(0.7, 0.3, halves)[0] - seenAt(0.7, 0.3, [{ x: 0, y: 0, square: 1 }])[0]) < 1e-9);

// The lone black hole: mass, distances and speed are published, the length of the flash follows from them.
const lone = open("lone-hole");
const { simulation } = lone;
const ring = simulation.lens.ring * Math.sqrt(simulation.bodies[0].mass);
const days = ring / simulation.bodies[0].velocity.x * simulation.daysPerUnit;
check("lone black hole: crosses its ring in about the published 270 days", near(days, 270, 0.1), `${days.toFixed(0)} days, ring of ${ringAu(7.15, 1520, 7100).toFixed(1)} AU`);
while (simulation.bodies[0].position.x < 4.6) stepSimulation(lone);
const { history } = simulation.lens;
const peak = history.reduce((most, item) => (item.light > most.light ? item : most));
check("the star flares and calms down again", near(peak.light, brighter(0.17 / ring), 0.01) && history[0].light < 1.03 && history.at(-1).light < 1.03, `${peak.light.toFixed(1)} times at the peak`);
check("the flash is even in time", near(peak.time, history.at(-1).time / 2, 0.01));
check("the record of the light stays short", history.length <= 8000, history.length);

const far = open("einstein-ring").simulation;
const [lens] = lensesOf(far.bodies, far.lens);
check("Einstein ring: 10 billion Suns, 1 and 2 billion light-years: 1,760 light-years", near(1000 * Math.sqrt(lens.square), 1760, 0.01), (1000 * Math.sqrt(lens.square)).toFixed(0));
check("four times the mass doubles the ring", near(ringAu(4, 1000, 8000), 2 * ringAu(1, 1000, 8000), 1e-9));
check("without masses nothing changes", lightOf([], simulation.lens) === 1 && seenAt(1, 2, []).join() === "1,2");

// The backdrop of all other maps.
const hole = { x: 100, y: 100, ring: 40 };
const [close, away] = [bentPoint({ x: 110, y: 100 }, [hole]), bentPoint({ x: 900, y: 100 }, [hole])];
check("backdrop: stars move out of the ring, far ones hardly move", close.x > 140 && close.y === 100 && Math.abs(away.x - 900) < 2.1);
const expected = SCENES.filter((scene) => scene.bodies.some((body) => ["black-hole", "supermassive", "quasar"].includes(body.object?.kind)) && !scene.still);
check("every scene with a black hole bends its sky", expected.length > 5 && expected.every((scene) => bendersOf(prepare(scene.bodies, rulesOf(scene))).length && (rulesOf(scene).bending || rulesOf(scene).lens)), expected.map((scene) => scene.id).join(", "));

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some((item) => !item.pass)) process.exitCode = 1;
