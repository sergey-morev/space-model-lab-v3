// The drawn Jupiter and Saturn against published numbers, and turns by the clock of the map (D-v3-112, D-v3-121). Colors and swirls are made up and not tested.
import { readFileSync } from "node:fs";
import { createSpin } from "../render/spin.js";
import { BELTS, heightOf, JUPITER_SHADER, LEAN, SPOT, TALL, WIDE } from "../render/jupiter-look.js";
import { WIDE as SATURN_WIDE } from "../render/rings-look.js";
import { BANDS, DOWN, HEXAGON, SATURN_SHADER, TALL as SATURN_TALL, heightOf as saturnHeight } from "../render/saturn-look.js";
import { GLYPHS } from "../render/glyphs.js";
import { glows } from "../render/bodies-glow.js";
import { describe } from "../objects/catalog.js";
import { getScene, SCENES } from "../simulation/scenes.js";

let failed = false;
function check(name, ok, shown = "") {
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${shown === "" ? "" : ` (${shown})`}`);
}
const near = (value, wanted, off) => Math.abs(value - wanted) <= off;
const rad = Math.PI / 180;

// NASA NSSDCA, Jupiter Fact Sheet: 71,492 and 66,854 km, axis 3.13 degrees, one turn in 9.9250 hours.
check("Jupiter is as flat as measured, and as large as a ball with its volume", near(TALL / WIDE, 66854 / 71492, 1e-9) && near(WIDE * WIDE * TALL, 1, 1e-3), (TALL / WIDE).toFixed(4));
check("its axis leans by 3.13 degrees", near(LEAN / rad, 3.13, 1e-9));

// Where a height of the drawing is on the planet, computed back: kilometers beside the axis and above the equator.
const place = (height) => ({ out: 71492 * Math.sqrt(1 - height * height), up: 66854 * height });
const fromCenter = ({ out, up }) => Math.atan2(up, out) / rad;
const tilt = ({ out, up }) => Math.atan2(up * 71492 ** 2, out * 66854 ** 2) / rad; // of the ground against the equator
const spot = place(heightOf(SPOT.at));
// Harkett et al. 2024: center of the spot 22.5 degrees south, wind south of it at 26.5, both as the tilt of the ground; 14,000 by 11,000 km.
check("the Red Spot sits at 22.5 degrees south by the tilt of the ground, 19.9 from the center", near(tilt(spot), 22.5, 0.01) && near(fromCenter(spot), 19.9, 0.05), `${tilt(spot).toFixed(2)}, ${fromCenter(spot).toFixed(2)}`);
check("it is 14,000 km long and 11,000 km high", near(SPOT.wide * 69911, 14000, 1) && near(SPOT.high * 69911, 11000, 1));
// Fletcher et al. 2021: seen from the center of the planet. North is below 0 here.
const edges = BELTS.map(([from, to, dark]) => [from, to].map((at) => fromCenter(place(heightOf(at)))).concat(dark));
const has = (from, to, dark) => edges.some(([a, b, shade]) => near(a, from, 0.05) && near(b, to, 0.05) && Math.sign(shade) === dark);
check("the two great belts and the bright zones have the measured edges", has(-15.2, -6, 1) && has(6, 17.4, 1) && has(-6, 6, -1) && has(-21.3, -15.2, -1));
check("the bright zone south of them ends at the wind south of the spot", edges.some(([a, b]) => near(a, 17.4, 0.05) && near(tilt(place(heightOf(b))), 26.5, 0.05)));
check("no stripe runs backwards or over a pole", BELTS.every(([from, to]) => from < to && Math.abs(from) < 90 && Math.abs(to) < 90));
check("the shader has the same numbers", BELTS.every(([from, to, dark]) => JUPITER_SHADER.includes(`vec3(${[heightOf(from), heightOf(to), dark].map((value) => value.toFixed(4)).join(", ")})`))
  && [WIDE, TALL, LEAN, SPOT.wide / 2, SPOT.high / 2].every((value) => JUPITER_SHADER.includes(value.toFixed(4))));

// Only the real Jupiter gets this face, wherever it is.
const everyone = SCENES.flatMap(({ id }) => getScene(id).bodies).filter(({ object }) => object);
const jupiters = everyone.filter(({ object }) => object?.named === "jupiter");
check("Jupiter has this face in every scene, and nobody else has it", jupiters.length > 3 && everyone.every((body) => (describe(body.object).glyph === "jupiter") === (body.object?.named === "jupiter")), jupiters.length);
check("it can be drawn with Beauty and without", GLYPHS.includes("jupiter") && jupiters.every((body) => glows(body)));

// Turns by the clock of the map, in days. 60 pictures a second.
function turnsOf(body, { days, seconds, from = 0, spin = createSpin() }) {
  const frames = Math.round(60 * seconds);
  let [turns, before] = [0, spin([body], 0, from)(body)];
  for (let i = 1; i <= frames; i += 1) {
    const angle = spin([body], i / 60, from + days * i / frames)(body);
    turns += (((angle - before) / (2 * Math.PI) + 1.5) % 1) - 0.5;
    before = angle;
  }
  return turns;
}
const world = getScene("jupiter-moons").bodies;
const [jupiter, io] = ["jupiter", "io"].map((named) => world.find(({ object }) => object.named === named));
const [once, moon] = [turnsOf(jupiter, { days: 9.925 / 24, seconds: 20 }), turnsOf(io, { days: 1.769, seconds: 20 })];
check("Jupiter turns once in 9.925 hours of the map", near(once, 1, 1e-6), once.toFixed(4));
check("Io turns once while it goes around once", near(moon, 1, 1e-3), moon.toFixed(4));
check("while the map is paused nothing turns", turnsOf(jupiter, { days: 0, seconds: 5, from: 3 }) === 0);
const fast = turnsOf(jupiter, { days: 400, seconds: 10 });
check("on a fast clock it turns once in 2 seconds and no faster", near(fast, 5, 0.01), fast.toFixed(2));
const spin = createSpin();
spin([jupiter], 0, 5);
const [seen, again] = [spin([jupiter], 1, 5.1)(jupiter), spin([jupiter], 1.1, 0)(jupiter)];
check("after Restart it goes on from where it was", seen !== 0 && again === seen);
spin([jupiter], 2);
check("on entering the world of Jupiter the Red Spot is in front", spin([jupiter], 3, 0)(jupiter) === 0);
const plain = createSpin();
const angles = [0, 1].map((time) => plain([jupiter], time)(jupiter));
check("on other maps it turns as before, compressed", near((angles[1] - angles[0]) / (2 * Math.PI) * 14 * (9.925 / 24) ** 0.2, 1, 1e-6));
const renderer = readFileSync(new URL("../render/renderer.js", import.meta.url), "utf8");
check("the clock is used only on the map of a planet", /const days = state\.simulation\.turns \? \(clockBefore \+ time\) \* state\.simulation\.daysPerUnit : null;/.test(renderer));

// Saturn. NASA NSSDCA, Saturn Fact Sheet: 60,268 and 54,364 km, volume of a ball of 58,232 km, one turn in 10.656 hours.
{
  const [equator, pole] = [60268, 54364];
  // Its outline, found by trying every direction on the planet: how far it reaches beside and above the middle of the drawing.
  const open = 0.31; // the rings: height by width
  let high = 0;
  for (let at = 0; at < 90; at += 0.01) high = Math.max(high, pole * Math.sin(at * rad) * Math.sqrt(1 - open ** 2) + equator * Math.cos(at * rad) * open);
  check("Saturn is as wide and as tall as it looks from a little above its rings", near(SATURN_WIDE, equator / 58232, 1e-9) && near(SATURN_TALL, high / 58232, 1e-6), (SATURN_TALL / SATURN_WIDE).toFixed(4));
  check("on the pressed ball the equator lies in the plane of the rings", near(DOWN * SATURN_TALL, open * SATURN_WIDE, 1e-9));
  // Sánchez-Lavega et al. 2014: corners at 74.7 degrees from the center, sides of 14,500 km, 2.8 degrees wide.
  const seenAt = (out) => Math.atan2(pole * Math.sqrt(1 - out * out), equator * out) / rad;
  check("the hexagon has its corners at 74.7 degrees north", near(seenAt(HEXAGON.corner), 74.7, 0.01) && near(seenAt(HEXAGON.inner) - seenAt(HEXAGON.outer), 2.8, 0.01), seenAt(HEXAGON.corner).toFixed(2));
  const side = HEXAGON.corner * equator; // in a hexagon as long as from the middle to a corner
  check("its sides come out as long as they were measured, 14,500 km", near(side, 14500, 100), side.toFixed(0));
  check("the eye of the storm is 2,000 km wide", near(2 * HEXAGON.eye * equator, 2000, 1));
  check("the bands do not overlap and end before the hexagon", BANDS.every(([from, to], i) => from < to && from === (BANDS[i - 1]?.[1] ?? 0)) && BANDS.at(-1)[1] < seenAt(HEXAGON.outer));
  check("the shader of Saturn has the same numbers", BANDS.every(([from, to, dark]) => SATURN_SHADER.includes(`vec3(${[saturnHeight(from), saturnHeight(to), dark].map((value) => value.toFixed(5)).join(", ")})`))
    && [SATURN_TALL, DOWN, 1 / HEXAGON.corner, 1 / HEXAGON.eye].every((value) => SATURN_SHADER.includes(value.toFixed(5))));
  const saturn = getScene("saturn-moons").bodies.find(({ object }) => object.named === "saturn");
  const hexagon = (10 + 39 / 60 + 23.01 / 3600) / 24;
  const turn = turnsOf(saturn, { days: hexagon, seconds: 20 });
  check("Saturn and its hexagon turn once in 10 h 39 min 23 s of the map", near(turn, 1, 1e-4), turn.toFixed(5));
}

process.exitCode = failed ? 1 : 0;
