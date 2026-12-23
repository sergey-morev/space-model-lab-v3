// Headless check of the speed test: known frames in, known numbers out, in every scene. Run: node src/dev/speed-check.js
import { readVersion, versionText } from "../app/page-version.js";
import { CASES, SPEED, createSpeedSeries } from "../app/speed-series.js";
import { createSpeedometer } from "../app/speedometer.js";
import { SOLVERS, solverOf } from "../physics/solvers/index.js";
import { crowdFor, discsFor, clusterFor, prepare, rocksFor, rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";
import { createAppState } from "../state.js";
import { dotsOf, speedText } from "../ui/speed-panel.js";
import { busyShare, cellsOf, noteOf } from "../ui/speed-table.js";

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

// All tests in a row. disturb: called with the number of the frame, may change what "holds" says or hide the tab.
function series({ gap = 20, disturb = () => ({}) } = {}) {
  const log = [];
  const meter = createSpeedometer({ ticksPerSecond: 60 });
  let undisturbed = true;
  const run = createSpeedSeries({ apply: (test) => { log.push(test.name); meter.clear(); }, holds: () => undisturbed, describe: () => "12 bodies", restore: () => log.push("restored"), letGo: (test) => log.push(`let go of ${test.name}`) });
  run.start();
  let now = 0;
  let frames = 0;
  for (; run.state().running && frames < 1e4; frames += 1) {
    const { touched = false, hidden = 0 } = disturb(frames);
    if (touched) undisturbed = false;
    now += gap + hidden;
    // Every case has its own cost, so that a mixed-up row would show.
    run.frame(now, meter.frame(now, { ticks: gap * 0.06, physics: run.state().index + 1, drawing: 1 }));
  }
  return { log, now, run, ...run.state() };
}
{
  const { log, now, rows, stopped } = series();
  check("all cases in order, then the page is brought back", `${log}` === `${[...CASES.map(({ name }) => name), "restored"]}` && !stopped && rows.length === CASES.length);
  check("every row holds the numbers of its own case", rows.every((row, i) => row.name === CASES[i].name && near(row.physics, i + 1) && near(row.rate, 50)));
  check("it takes about half a minute", now > 24000 && now < 36000, `${(now / 1000).toFixed(0)} s`);
  const hidden = series({ disturb: (frame) => (frame === 400 ? { hidden: 60000 } : {}) });
  check("a tab hidden for a minute does not spoil a row", hidden.rows.length === CASES.length && hidden.rows.every(({ longest }) => near(longest, 20)));
  const touched = series({ disturb: (frame) => ({ touched: frame === 400 }) });
  check("a touched page stops the test and keeps what was chosen, but not what the test has set", touched.stopped && touched.log.at(-1) === `let go of ${touched.log.at(-2)}` && !touched.log.includes("restored") && noteOf(touched).startsWith("Stopped"));
  const early = createSpeedSeries({ apply() {}, holds: () => true, describe: () => "", restore: () => log.push("closed") });
  early.start();
  early.close();
  check("closing during a test brings the page back", log.at(-1) === "closed" && !early.state().running);
  check("the note tells power saving from a slow device", noteOf({ rows: rows.map((row) => ({ ...row, rate: 30 })) }).includes("saving power") && !noteOf({ rows }).includes("saving power") && !noteOf({ rows: rows.map((row) => ({ ...row, rate: 30, physics: 30 })) }).includes("saving power"));
}
check("the busy share does not depend on the frames", near(busyShare({ physics: 2, drawing: 2, rate: 30 }), busyShare({ physics: 1, drawing: 1, rate: 60 })) && cellsOf({ rate: 30, longest: 36, physics: 2.3, drawing: 1.3, kept: 1 }).join(" ") === "30 36 2.3 1.3 11% 100%");
check("every case exists, and its scene takes the way to compute that is named", CASES.every(({ scene, solver }) => getScene(scene).id === scene && SOLVERS.some(({ id }) => id === solver) && !getScene(scene).solver && solverOf({ ...rulesOf(getScene(scene)), solver }).id === solver) && SPEED === 10);

// The date of the page. The browser answers from its memory with one date, the site with another.
{
  const answers = (kept, site) => async (_, { cache }) => {
    const date = cache === "no-store" ? site : kept;
    if (date === "offline") throw new TypeError("offline");
    return { headers: new Headers(date ? { "last-modified": date } : {}) };
  };
  const [before, after] = ["Wed, 23 Dec 2026 12:22:11 GMT", "Wed, 23 Dec 2026 14:08:05 GMT"];
  const say = async (kept, site) => versionText(await readVersion(answers(kept, site)), "UTC");
  const [fresh, old, offline, unknown] = [await say(after, after), await say(before, after), await say(before, "offline"), await say(null, null)];
  check("the page tells its date", fresh === "Page of 23 December 2026 at 14:08.", fresh);
  check("an old copy from the memory of the browser says that there is a newer one", old.startsWith("Page of 23 December 2026 at 12:22.") && old.includes("newer"), old);
  check("without the site or without a date it claims nothing", offline === "Page of 23 December 2026 at 12:22." && unknown === "");
}

for (const { name, ok, detail } of results) console.log(`${ok ? "PASS" : "FAIL"}: ${name}${detail ? ` (${detail})` : ""}`);
if (results.some(({ ok }) => !ok)) process.exitCode = 1;
