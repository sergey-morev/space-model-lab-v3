// Headless check of the speed test: known frames in, known numbers out, in every scene. Run: node src/dev/speed-check.js
import { createSpeedometer } from "../app/speedometer.js";
import { crowdFor, discsFor, clusterFor, prepare, rocksFor, rulesOf } from "../simulation/rules.js";
import { SCENES } from "../simulation/scenes.js";
import { createAppState } from "../state.js";
import { dotsOf, speedText } from "../ui/speed-panel.js";

const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok, detail });
// gaps: milliseconds between frames; lost: the share of the ticks that was left out.
function run(gaps, { lost = 0, paused = false, meter = createSpeedometer({ ticksPerSecond: 60 }), from = 0 } = {}) {
  let [now, reading] = [from, meter.frame(from, { ticks: 0, physics: 0, drawing: 0 })];
  for (const gap of gaps) {
    now += gap;
    reading = meter.frame(now, { ticks: paused ? null : gap * 0.06 * (1 - lost), physics: 2, drawing: 5 });
  }
  return { reading, meter, now };
}
const steady = (gap, seconds) => Array(Math.round(1000 * seconds / gap)).fill(gap);
const near = (a, b) => Math.abs(a / b - 1) < 0.01;

const smooth = run(steady(1000 / 60, 5)).reading;
check("a smooth screen: 60 frames, nothing lost", near(smooth.rate, 60) && near(smooth.longest, 1000 / 60) && near(smooth.kept, 1) && near(smooth.physics, 2) && near(smooth.drawing, 5));
check("half the frames are seen as 30", near(run(steady(1000 / 30, 5)).reading.rate, 30));
check("one hiccup shows as the longest wait", near(run([...steady(20, 4), 180, ...steady(20, 1)]).reading.longest, 180));
check("it is forgotten after a few seconds", near(run([...steady(20, 1), 180, ...steady(20, 6)]).reading.longest, 20));
check("steps left out show as slower time", near(run(steady(20, 5), { lost: 0.25 }).reading.kept, 0.75));
check("a pause is not a slow device", run(steady(20, 5), { paused: true }).reading.kept === null);
check("nothing is claimed in the first second", run(steady(20, 0.8)).reading === null);
{
  const { meter, now } = run(steady(20, 5));
  check("a hidden tab starts the test again", meter.frame(now + 5000, { ticks: 0, physics: 0, drawing: 0 }) === null && near(run(steady(20, 5), { meter, from: now + 5020 }).reading.rate, 50));
}
const texts = SCENES.map((scene) => {
  const state = createAppState();
  const { simulation } = state;
  Object.assign(simulation, rulesOf(scene));
  simulation.bodies = prepare(scene.bodies, simulation);
  Object.assign(simulation, { rocks: rocksFor(simulation), crowd: crowdFor(simulation), discs: discsFor(simulation), cluster: clusterFor(simulation) });
  return { id: scene.id, bodies: scene.bodies.length, dots: dotsOf(simulation), text: speedText(state, smooth, scene.id) };
});
const wrong = texts.filter(({ id, bodies, dots, text }) => !text.startsWith("60 frames per second") || !text.includes(`${bodies} bod`) || !text.includes(`${dots} dots`) || !text.includes(` · ${id}\n`) || /NaN|undefined|null/.test(text));
check("the text names the bodies and dots of every scene", wrong.length === 0, `${texts.length} scenes, up to ${Math.max(...texts.map(({ dots }) => dots))} dots ${wrong.map(({ id }) => id).join(", ")}`);
check("asteroids, faint stars, galaxies and clusters count as dots", ["solar-system", "star-crowd", "antennae", "coma"].every((id) => texts.find((item) => item.id === id).dots > 100), ["solar-system", "star-crowd", "antennae", "coma"].map((id) => `${id} ${texts.find((item) => item.id === id)?.dots}`).join(", "));

for (const { name, ok, detail } of results) console.log(`${ok ? "PASS" : "FAIL"}: ${name}${detail ? ` (${detail})` : ""}`);
if (results.some(({ ok }) => !ok)) process.exitCode = 1;
