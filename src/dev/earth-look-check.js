// The drawn Earth and the phases of the Moon against NASA (D-v3-117). Colors, deserts and clouds are made up and not tested.
// Run: node src/dev/earth-look-check.js
import { createObject, describe } from "../objects/catalog.js";
import { glows } from "../render/bodies-glow.js";
import { onScreen } from "../render/camera.js";
import { EARTH_SHADER, TILT, placeAt, pointOf, turnedAt } from "../render/earth-look.js";
import { GLYPHS } from "../render/glyphs.js";
import { ICE, LAND } from "../render/land.js";
import { edgeOf } from "../render/phase.js";
import { createSpin } from "../render/spin.js";
import { sunAt } from "../simulation/far-sun.js";
import { moonPhase } from "../simulation/moon-phase.js";
import { tideOn } from "../simulation/ocean-tides.js";
import { prepare, rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";

let failed = false;
const check = (name, passed, detail = "") => {
  if (!passed) failed = true;
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail === "" ? "" : `: ${detail}`}`);
};
const rad = Math.PI / 180;
const apart = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180); // degrees
const map = { ...rulesOf(getScene("earth-moon")), clockBefore: 0, time: 0 };
const viewAt = (days) => ({ above: true, turned: 2 * Math.PI * turnedAt(days) });

// NASA JPL, Horizons: where the Sun stands overhead, longitude and latitude, as light arriving at the Sun shows it. The
// light left the Earth 499 seconds per AU earlier, and the ground turned under it; that part is taken off here.
const OVERHEAD = [[0, 3.137211, -23.1714], [78.816, 70.440858, -0.0003], [171.575, 155.816276, 23.5786], [365.5, 183.171299, -23.1515], [730, 3.081341, -23.2106]];
const off = OVERHEAD.map(([days, longitude, latitude]) => {
  const { x, y } = sunAt(map.sun, days / map.daysPerUnit);
  const far = Math.hypot(x, y);
  const place = placeAt({ ...onScreen({ x: x / far, y: y / far }), z: 0 }, viewAt(days));
  return [apart(place.longitude / rad, longitude - 499 * far * map.au / 240), Math.abs(place.latitude / rad - latitude)];
});
check("the Sun stands over the right place of the drawn Earth, on five days of two years", off.every(([east, north]) => east < 0.6 && north < 0.35), off.map((pair) => pair.map((value) => value.toFixed(2)).join(" and ")).join("; "));

// The two ways of counting undo each other, from both sides.
const views = [viewAt(0.3), { above: false, turned: 1.1 }];
const places = [[0, 0], [0.4, -1.3], [2.5, 0.9], [-1.7, -0.2], [3, 1.2]];
check("a place drawn at a point is found again at that point", views.every((view) => places.every(([longitude, latitude]) => {
  const point = pointOf(longitude, latitude, view);
  const back = placeAt(point, view);
  return Math.abs(Math.hypot(point.x, point.y, point.z) - 1) < 1e-12 && apart(back.longitude / rad, longitude / rad) < 1e-6 && Math.abs(back.latitude - latitude) < 1e-9;
})));
const [south, north] = [-1, 1].map((sign) => pointOf(0, sign * Math.PI / 2, viewAt(0)));
check("the map shows the northern half of the Earth", north.z > 0.9 && south.z < -0.9);
// Seen from the north the ground runs counterclockwise, like the Moon on its orbit.
const [first, later] = [0, 0.01].map((days) => pointOf(0.5, 0.8, viewAt(days)));
const pole = pointOf(0, Math.PI / 2, viewAt(0));
const moon = prepare(getScene("earth-moon").bodies, map);
// a and b are points of the screen, where y runs down.
const counterclockwise = (a, b, c) => (a.x - c.x) * (b.y - c.y) - (a.y - c.y) * (b.x - c.x) < 0;
const relative = { x: moon[1].position.x - moon[0].position.x, y: moon[1].position.y - moon[0].position.y };
const moving = { x: relative.x + moon[1].velocity.x - moon[0].velocity.x, y: relative.y + moon[1].velocity.y - moon[0].velocity.y };
check("the Earth turns the same way as the Moon circles", counterclockwise(first, later, pole) && counterclockwise(onScreen(relative), onScreen(moving), { x: 0, y: 0 }));
const [west, east] = [0, 0.2].map((turned) => pointOf(0, 0, { above: false, turned }));
const up = pointOf(0, Math.PI / 2, views[1]);
check("from the side north is up and the ground runs to the right, from west to east", east.x > west.x && up.y < -0.9 && Math.abs(Math.atan2(up.x, -up.y)) - TILT < 1e-9);
check("the shader has the same tilt", [Math.cos(TILT), Math.sin(TILT)].every((value) => EARTH_SHADER.includes(value.toFixed(5))));

// Land and sea where they are.
const inside = (x, y) => (coast) => {
  let odd = false;
  for (let i = 0, j = coast.length - 2; i < coast.length; j = i, i += 2) {
    const [a, b, c, d] = [coast[i], coast[i + 1], coast[j], coast[j + 1]].map((value) => value / 10);
    if ((b > y) !== (d > y) && x < a + (y - b) / (d - b) * (c - a)) odd = !odd;
  }
  return odd;
};
const groundAt = (x, y) => (ICE.some(inside(x, y)) ? "ice" : LAND.some(inside(x, y)) ? "land" : "sea");
const KNOWN = [["Moscow", 37.6, 55.8, "land"], ["Denver", -105, 39.7, "land"], ["Nairobi", 36.8, -1.3, "land"], ["Brasilia", -47.9, -15.8, "land"], ["Alice Springs", 133.9, -23.7, "land"], ["Madagascar", 47, -19, "land"],
  ["South Pole", 0, -89, "ice"], ["middle of Greenland", -42, 72, "ice"], ["Gulf of Guinea", 0, 0, "sea"], ["Hawaii's waters", -155, 25, "sea"], ["North Pole", 0, 89, "sea"], ["Indian Ocean", 80, -20, "sea"]];
const wrong = KNOWN.filter(([, x, y, ground]) => groundAt(x, y) !== ground).map(([name]) => name);
check("known places lie on land, on ice or in the sea", !wrong.length, wrong.join(", "));
let [dry, all] = [0, 0];
for (let y = -89.5; y < 90; y += 1) for (let x = -179.5; x < 180; x += 2) { all += Math.cos(y * rad); if (groundAt(x, y) !== "sea") dry += Math.cos(y * rad); }
check("land covers 29 percent of the Earth", Math.abs(dry / all - 0.29) < 0.01, (100 * dry / all).toFixed(1));

const everyone = SCENES.flatMap(({ id }) => getScene(id).bodies).filter(({ object }) => object);
const earths = everyone.filter(({ object }) => object.named === "earth");
check("the Earth has this face in every scene, and nobody else has it", earths.length > 3 && everyone.every(({ object }) => (describe(object).glyph === "earth") === (object.named === "earth")), earths.length);
const faceAt = (temperature) => describe(createObject("rocky", { ...earths[0].object, temperature })).glyph;
check("frozen or boiling it is any rocky planet", faceAt(288) === "earth" && faceAt(200) === "rocky" && faceAt(900) === "rocky");
check("it can be drawn with Beauty and without", GLYPHS.includes("earth") && earths.every((body) => glows(body)));

// Turning on the screen, 60 pictures a second.
const [earth] = moon;
const behind = (share, days) => apart(share / rad, 360 * turnedAt(days));
const spin = createSpin();
let [days, angle, frame, before, most, least] = [0, spin([earth], 0, 0)(earth), 0, 0, 0, Infinity];
const run = (seconds, pace) => { for (let i = 0; i < 60 * seconds; i += 1) { frame += 1; days += pace / 60; before = angle; angle = spin([earth], frame / 60, days)(earth); const now = (((angle - before) / 2 / Math.PI) % 1 + 1) % 1 * 60; [most, least] = [Math.max(most, now), Math.min(least, now)]; } };
run(5, 1.16);
check("at the usual speed it stands where it really was", behind(angle, days) < 0.01 && most < 1.2, `${most.toFixed(2)} turns a second`);
[most, least] = [0, Infinity]; run(3.21, 20);
const fast = most;
check("on a fast clock it turns evenly, without jerks", least > 1.32, `${least.toFixed(2)} to ${fast.toFixed(2)} turns a second`);
run(1, 0);
check("on a fast clock it turns at most 1.34 times a second, and in a pause it comes to the right place and stays", fast < 1.34 && most < 1.34 && behind(angle, days) < 0.01 && before === angle);
days = 0; run(1, 0);
check("after Restart too", behind(angle, 0) < 0.01);

// The phase. NASA JPL, Horizons: 23.0 percent lit on 1 January 2000 at noon; new and full Moon 5.26 and 19.70 days later.
const start = moonPhase({ ...map, bodies: moon });
check("the Moon starts as a waning crescent, 23 percent lit", start.name === "Waning crescent" && !start.waxing && Math.abs(start.lit - 0.23006) < 0.01, (100 * start.lit).toFixed(1));
const seen = [];
for (let day = 0; day <= 30; day += 0.1) {
  const time = day / map.daysPerUnit;
  // On a circle at the mean distance is enough for the order of names; the days of new and full Moon are tested in tide-check.js.
  const turn = Math.atan2(relative.y, relative.x) + 2 * Math.PI * day / 27.3217;
  const far = Math.hypot(relative.x, relative.y);
  const bodies = [{ ...moon[0], position: { x: 0, y: 0 } }, { ...moon[1], position: { x: far * Math.cos(turn), y: far * Math.sin(turn) } }];
  const now = moonPhase({ ...map, bodies, time });
  const tide = tideOn({ ...map, bodies, time });
  seen.push({ ...now, tide: tide.phase.moon });
}
const names = seen.map(({ name }) => name).filter((name, i, list) => name !== list[i - 1]);
check("in a month the eight phases follow in their order", names.join() === "Waning crescent,New Moon,Waxing crescent,First quarter,Waxing gibbous,Full Moon,Waning gibbous,Third quarter,Waning crescent", names.length);
const pairs = { "New Moon": "new Moon", "Full Moon": "full Moon", "First quarter": "half Moon", "Third quarter": "half Moon" };
check("the line about the tide names the same phase", seen.every(({ name, tide }) => (pairs[name] ?? null) === tide));
check("the waxing Moon grows and the waning Moon shrinks", seen.every((now, i) => !i || now.waxing !== seen[i - 1].waxing || (now.lit > seen[i - 1].lit) === now.waxing || Math.abs(now.lit - seen[i - 1].lit) < 1e-4));
check("the edge of the night crosses the middle at half Moon", edgeOf(0.5) === 0 && edgeOf(0) === -1 && edgeOf(1) === 1);
check("without the Moon or the Sun there is no phase", moonPhase({ ...map, bodies: [moon[0]] }) === null && moonPhase({ ...map, sun: null, bodies: moon }) === null);

process.exitCode = failed ? 1 : 0;
