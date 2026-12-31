// Headless check of the rows of black holes and of stars in one scale, and of the limit of Einstein's formula of 1915. Run: node src/dev/lineup-check.js
import { BLACK_HOLES } from "../objects/black-holes.js";
import { STARS } from "../objects/stars.js";
import { asPublished, createObject, setSlider } from "../objects/catalog.js";
import { setObject } from "../simulation/edit.js";
import { ORBITS, frameOf, lineupText, rowOf, zoomLimits } from "../simulation/lineup.js";
import { rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";
import { createTurning, stepTurning } from "../simulation/turning.js";
import { worldToScreen } from "../render/camera.js";
import { lineupThingAt } from "../render/lineup.js";
import { createLineupRide } from "../app/lineup-ride.js";
import { initTurnPanel } from "../ui/turn-panel.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const scene = getScene("hole-sizes");
const row = rowOf(scene);
const kmOf = (name) => row.find((item) => item.name === name).km;
const near = (value, wanted, share) => Math.abs(value / wanted - 1) < share;

check("every famous hole stands in the row, and every place is a body or an orbit", Object.values(BLACK_HOLES).every(({ name }) => row.some((item) => item.name === name)) && row.length === scene.lineup.length && row.every(({ body, id }) => body || id in ORBITS), row.length);
const starScene = getScene("star-sizes");
const stars = rowOf(starScene);
const rows = [row, stars];
check("every famous star stands in the other row", Object.values(STARS).every(({ name }) => stars.some((item) => item.name === name)) && stars.length === starScene.lineup.length && stars.every(({ body, id }) => body || id in ORBITS), stars.length);
check("no other scene is a row", SCENES.filter((item) => rulesOf(item).lineup).map(({ id }) => id).sort().join() === "hole-sizes,star-sizes");
check("from the smallest to the largest", rows.every((list) => list.every((item, i) => !i || item.km > list[i - 1].km)));
// The horizon of a hole that does not spin: 4 G M / c^2 across, from constants written here and not taken from the sandbox.
const PER_SUN = 4 * 1.32712440018e11 / 299792.458 ** 2;
check("a hole is as wide as 4 G M / c^2", Object.values(BLACK_HOLES).every(({ name, suns }) => near(kmOf(name), suns * PER_SUN, 1e-3)), PER_SUN.toFixed(4));
check("the measures beside them are right", near(kmOf("Moon"), 3474.8, 1e-3) && near(kmOf("Earth"), 12742, 1e-3) && near(kmOf("Sun"), 1391400, 1e-3) && near(kmOf("Earth's orbit"), 2.992e8, 1e-3) && near(kmOf("Neptune's orbit"), 9.0e9, 5e-3));
check("neighbors never touch, and all stand on one floor", rows.every((list) => list.every((item, i) => !i || item.x - item.radius > list[i - 1].x + list[i - 1].radius)));

const sizes = [{ width: 1100, height: 600 }, { width: 390, height: 520 }, { width: 510, height: 340 }, { width: 1080, height: 1920 }];
check("the one the row stands at is whole on every map, and just as large as any other", sizes.every((size) => rows.every((list) => list.every((item, i) => {
  const camera = frameOf(list, i, size);
  const at = worldToScreen({ x: item.x, y: item.radius }, camera, size);
  const r = item.radius * camera.zoom;
  return Math.abs(at.x - size.width / 2) < 1e-3 && Math.abs(2 * r - 0.46 * Math.min(size.width, size.height)) < 1e-3 && at.y - r > 40 && at.y + r < size.height - 60;
}))));
let jump = 0;
for (const list of rows) for (let along = 0.01; along <= list.length - 1; along += 0.01) {
  const [a, b] = [frameOf(list, along - 0.01, sizes[0]), frameOf(list, along, sizes[0])];
  // A point of the row beside the middle must not leap across the screen.
  const point = list[Math.floor(along)];
  const at = [a, b].map((camera) => worldToScreen({ x: point.x, y: 0 }, camera, sizes[0]).x);
  jump = Math.max(jump, Math.abs(at[1] - at[0]));
}
check("between two places the view glides without a leap", jump < 40, `${jump.toFixed(1)} pixels at most in a hundredth of the way`);
const [least, most] = zoomLimits(row, sizes[0]);
check("a hand can zoom beyond both ends of the row", least < frameOf(row, row.length - 1, sizes[0]).zoom && most > frameOf(row, 0, sizes[0]).zoom);
const camera = frameOf(row, 6, sizes[0]);
const middle = worldToScreen({ x: row[6].x, y: row[6].radius }, camera, sizes[0]);
check("a tap finds what it hits, an orbit is no body, and empty space is empty", lineupThingAt(row, camera, middle, sizes[0], 1)?.name === "Sun" && lineupThingAt(row, frameOf(row, 8, sizes[0]), middle, sizes[0], 1) === null && lineupThingAt(row, camera, { x: 5, y: 5 }, sizes[0], 1) === null);

check("the words compare with the smaller neighbor", lineupText(row, 0) === "Gaia BH1: about 55 km wide" && /25 million km wide, 18 times wider than the Sun$/.test(lineupText(row, 7)) && /about as wide as Holm 15A$/.test(lineupText(row, row.length - 1)), lineupText(row, 7));
// Sliders may change what stands there: another mass, or the Sun of the row before its birth.
const changed = (id, object) => rowOf({ ...scene, bodies: setObject(scene.bodies, id, object) });
const sun = row.find(({ name }) => name === "Sun");
const hole = row[0];
const heavy = changed(hole.id, setSlider(hole.body.object, "mass", 1));
check("a heavier hole gets wider at once, and the row makes room", heavy[0].km > 1.5 * hole.km && heavy[1].x - heavy[1].radius > heavy[0].x + heavy[0].radius && /narrower than/.test(lineupText(heavy, 1)), lineupText(heavy, 1));
check("a famous hole with another mass is told as ours, also by its neighbor", lineupText(heavy, 0).startsWith("Gaia BH1, our model: about ") && lineupText(heavy, 1).endsWith("than our model of Gaia BH1"), lineupText(heavy, 1));
const cloud = changed(sun.id, createObject("star", { ...sun.body.object, life: 0 }));
check("a cloud has no edge, and the page says so", /without an edge/.test(lineupText(cloud, 6)) && cloud.every(({ x, radius }) => x >= 0 && radius > 0) && !/NaN|times/.test(lineupText(cloud, 7)), lineupText(cloud, 6));

// The row of stars. Widths by hand: published size times 1,391,400 km.
{
  const wide = { "Proxima Centauri": 225407, Vega: 3.79296e6, Aldebaran: 6.14999e7, Deneb: 2.82454e8, Antares: 9.46152e8, "VY Canis Majoris": 1.97579e9, "UY Scuti": 1.37749e9, Jupiter: 139822, "Jupiter's orbit": 1.55672e9 };
  const place = (name) => stars.findIndex((item) => item.name === name);
  check("stars are as wide as published, UY Scuti as calculated, and Jupiter as measured", Object.entries(wide).every(([name, km]) => near(stars[place(name)].km, km, 1e-3)));
  const told = (name, list = stars) => lineupText(list, place(name));
  check("a well-known width is told in three digits, an uncertain one in two and with about", /^Vega: 3.79 million km wide, 1.6 times/.test(told("Vega")) && /^Deneb: about 280 million km wide/.test(told("Deneb")) && ["Rigel", "Antares", "Betelgeuse", "VY Canis Majoris"].every((name) => told(name).startsWith(`${name}: about `)) && ["Sun", "Polaris", "Arcturus", "Jupiter's orbit"].every((name) => !told(name).includes(": about ")), told("Deneb"));
  check("UY Scuti stands before the orbit of Jupiter, and VY Canis Majoris is the last", place("UY Scuti") + 1 === place("Jupiter's orbit") && place("VY Canis Majoris") === stars.length - 1);
  check("UY Scuti is never told without its doubt", told("UY Scuti").startsWith("UY Scuti: about 1.4 billion km wide by our calculation from its newest distance, ") && !/UY Scuti[^.]*largest|largest known/i.test(`${starScene.about} ${starScene.hint}`), told("UY Scuti"));
  const old = stars[place("Betelgeuse")];
  const put = (object) => rowOf({ ...starScene, bodies: setObject(starScene.bodies, old.id, object) });
  const young = setSlider(old.body.object, "life", 0.3);
  check("a star with another age is told as one of our model, and the row closes up", /^Betelgeuse, our model: [\d.]+ million km wide/.test(told("Betelgeuse", put(young))) && put(young).at(-1).x < stars.at(-1).x, told("Betelgeuse", put(young)));
  // Its whole life: before its birth, young, and what is left. The next in the row never compares itself with the real star then.
  const lives = [[0, /^Betelgeuse, our model: a cloud/, null], [0.3, /^Betelgeuse, our model: /, "our model of Betelgeuse"], [1, /^Betelgeuse after its death, our model: about 52 km/, "our model of Betelgeuse after its death"]].map(([life, own, called]) => {
    const list = put(setSlider(old.body.object, "life", life));
    const next = told("UY Scuti", list);
    return own.test(told("Betelgeuse", list)) && (called ? next.endsWith(` than ${called}`) : !next.includes("Betelgeuse"));
  });
  check("at every age but its own the star and its neighbor say whose width it is", lives.every(Boolean), lives.join(", "));
  const [jupiter, home] = ["Jupiter", "Sun"].map((name) => stars[place(name)]);
  const resized = [[jupiter, setSlider(jupiter.body.object, "size", 0.9)], [home, setSlider(home.body.object, "life", 0.97)]].map(([item, object]) => told(item.name, rowOf({ ...starScene, bodies: setObject(starScene.bodies, item.id, object) })));
  check("a planet or the Sun with another size is told as ours too, and nobody is at the start", resized.every((text) => /, our model: /.test(text)) && [...row, ...stars].every((item, i, all) => !/our model/.test(lineupText(i < row.length ? row : stars, i < row.length ? i : i - row.length))), resized.join(" | "));
  check("As published brings its width and its words back", told("Betelgeuse", put(asPublished(young))) === told("Betelgeuse") && put(asPublished(young)).at(-1).x === stars.at(-1).x);
}

// The ride from one to the next, as the page plays it.
const state = { simulation: { ...scene }, ui: { along: 0, selectedBodyId: null } };
let byHand = false;
const ride = createLineupRide(state, { view: { fit: () => { byHand = false; }, isAdjusted: () => byHand }, select: (id) => { state.ui.selectedBodyId = id; }, reducedMotion: false });
const play = (from, until) => { for (let now = from; now <= until; now += 16) ride.play(now); };
ride.next();
play(0, 800);
const half = state.ui.along;
play(816, 3000);
check("Next goes to the next one, and the panel tells about it", half > 0.2 && half < 0.8 && state.ui.along === 1 && state.ui.selectedBodyId === row[1].id);
ride.next();
ride.next();
play(4000, 8000);
check("a quick second press goes two places on", state.ui.along === 3, state.ui.along);
ride.next();
play(9000, 9400);
byHand = true;
play(9416, 12000);
check("a hand on the map stops the ride", state.ui.along > 3 && state.ui.along < 4, state.ui.along.toFixed(2));
// The panel tells about the nearest one, so the button has to go on from there.
const goes = (along) => { ride.slide(along); const { end } = ride.look(); ride.next(); play(13000, 16000); return [end, state.ui.along]; };
check("between two places the button does what it says", goes(3.6).join() === "false,5" && goes(3.4).join() === "false,4" && goes(row.length - 1.4).join() === "true,0", row.length);
ride.slide(row.length - 2);
ride.next();
play(17000, 17200);
const before = ride.look().end;
ride.next();
play(17216, 20000);
check("a quick second press on the way to the last one still arrives there", !before && state.ui.along === row.length - 1, state.ui.along);
ride.slide(0);
ride.next();
play(20016, 20200);
const begun = state.ui.along;
ride.restart(); // that the button Restart calls it, the page check tells
play(20216, 23000);
check("Restart ends a ride that has just begun", begun > 0 && begun < 0.5 && state.ui.along === 0 && state.ui.selectedBodyId === row[0].id, `${begun.toFixed(2)}, then ${state.ui.along}`);
ride.next();
ride.restart();
play(23016, 25000);
const still = state.ui.along;
ride.slide(5);
ride.restart();
check("Restart also ends one that has not moved yet, and goes back from any place", still === 0 && state.ui.along === 0 && state.ui.selectedBodyId === row[0].id);
state.ui.selectedBodyId = row[2].id; // tapped while the row stands at its first place
ride.restart();
check("after Restart the panel tells about the first one again", state.ui.selectedBodyId === row[0].id);
ride.slide(row.length - 1);
check("at the end the button starts again", ride.look().end && (ride.next(), state.ui.along === 0));
ride.next();
play(26000, 26300);
Object.assign(state, { simulation: { lineup: null }, ui: { along: 0 } });
ride.play(26316);
ride.play(26332);
check("another map ends the ride", state.ui.along === 0 && ride.look() === null);

// Einstein's formula of 1915 is a first approximation. The exact turn of a light body around a mass M, with x = G M / (c^2 p), is
// 4 K(m) / sqrt(1 - 6x + 2ex) - 2 pi, m = 4ex / (1 - 6x + 2ex). K by the arithmetic-geometric mean.
const complete = (m) => { let [a, b] = [1, Math.sqrt(1 - m)]; for (let i = 0; i < 30; i += 1) [a, b] = [(a + b) / 2, Math.sqrt(a * b)]; return Math.PI / 2 / a; };
const exact = (x, e) => { const d = 1 - 6 * x + 2 * e * x; return 4 * complete(4 * e * x / d) / Math.sqrt(d) - 2 * Math.PI; };
function told(x, e, lightSpeed = 100) {
  const mass = x * lightSpeed ** 2; // p = 1
  const far = 1 / (1 - e);
  const turning = createTurning("star");
  stepTurning({ turning, time: 0, lightSpeed, bodies: [
    { id: "hole", mass, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } },
    { id: "star", mass: 0, position: { x: far, y: 0 }, velocity: { x: 0, y: Math.sqrt(mass) / far } }
  ] });
  return turning;
}
check("where the formula is told, it is right to 5%", [0.1, 0.5, 0.9].every((e) => [1e-8, 1e-4, 0.005, 0.0099].every((x) => near(told(x, e).expected, exact(x, e), 0.05))), (told(0.0099, 0.5).expected / exact(0.0099, 0.5)).toFixed(3));
check("where gravity is stronger, no number is told", [0.0101, 0.1, 5, 1e6].every((x) => { const { expected, strong } = told(x, 0.5); return expected === null && strong; }));
const paper = { "turn-panel": {}, "turn-readout": {} };
const readTurn = initTurnPanel({ getElementById: (id) => paper[id] });
const wordsAt = (x) => { readTurn({ solver: "einstein", watch: "star", daysPerUnit: 1, turning: told(x, 0.5), bodies: [{ id: "star", name: "S", mass: 0, position: { x: 1, y: 0 }, velocity: { x: 0, y: 1 } }] }, "einstein"); return paper["turn-readout"].textContent; };
check("and the page says why", /too strong here for Einstein's formula of 1915$/.test(wordsAt(0.1)) && /Einstein's part should be/.test(wordsAt(0.005)) && !/too strong/.test(wordsAt(0.005)), wordsAt(0.1));

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name}${detail === "" ? "" : ` ${detail}`}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
