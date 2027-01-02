// Headless check of the picture of a black hole with a disc, against integrals of its own and published curves. Run: node src/dev/hole-look-check.js
import { createHoleView } from "../render/hole-view.js";
import { EDGE } from "../simulation/light-path.js";
import { BRIGHTEST, INNER, RIM, createLook, distanceAt, lightOf, lookFrame, namesOf, sidesOf, stretch, tiltText } from "../simulation/hole-look.js";
import { EXCEPTIONS, rulesOf } from "../simulation/rules.js";
import { SCENES, getScene } from "../simulation/scenes.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const near = (value, wanted, share) => Math.abs(value / wanted - 1) <= share;
const simpson = (f, a, b, count = 400) => {
  let sum = f(a) + f(b);
  for (let i = 1; i < count; i += 1) sum += (i % 2 ? 4 : 2) * f(a + (b - a) * i / count);
  return sum * (b - a) / count / 3;
};

// The disc: Page and Thorne, 1974, equation 12 with the energy and the momentum of circling gas, integrated here. M = half a radius of the horizon.
function published(r) {
  const m = 2 * r;
  const root = (at) => Math.sqrt(1 - 3 / at);
  const energy = (at) => (1 - 2 / at) / root(at);
  const momentum = (at) => Math.sqrt(at) / root(at);
  const turns = (at) => at ** -1.5;
  const change = (at) => (momentum(at + 1e-4) - momentum(at - 1e-4)) / 2e-4;
  return 1.5 * m ** -2.5 / (energy(m) - turns(m) * momentum(m)) ** 2 * simpson((at) => (energy(at) - turns(at) * momentum(at)) * change(at), 6, m) / m;
}
let peak = 3.1;
for (let r = 3.1; r < 8; r += 0.002) if (published(r) > published(peak)) peak = r;
const full = published(peak);
check("the brightest gas is at 9.55 M, 4.78 radii of the horizon", near(peak, BRIGHTEST, 1e-3) && near(peak * 2, 9.55, 1e-3), (2 * peak).toFixed(3));
check("the light of the disc follows the published integral at every distance", [3.05, 3.2, 3.5, 4, 5, 6, 7, 7.9].every((r) => near(lightOf(r), published(r) / full, 1e-3)));
check("no light comes from closer than 3 or from beyond the rim, and it fades without a step", [1, 2.9, 3, 10, 11].every((r) => lightOf(r) === 0) && lightOf(3.001) < 1e-3 && lightOf(9.999) < 1e-3 && near(lightOf(7.999), lightOf(8.001), 1e-2));

// The path: by how much light with this aim has gone around the hole when it is at the distance r, as an integral over the path.
// after: on the way out again. This is not how the page computes it.
function around(aim, r, after) {
  if (aim <= EDGE) return simpson((u) => 1 / Math.sqrt(1 / aim ** 2 - u * u + u ** 3), 0, 1 / r, 2000);
  let [low, high] = [1.5, aim];
  for (let i = 0; i < 60; i += 1) {
    const middle = (low + high) / 2;
    if (middle ** 3 / (middle - 1) < aim * aim) low = middle;
    else high = middle;
  }
  const first = 1 / low; // the closest point; with u = first (1 - s²) the integrand is smooth
  const part = (s) => {
    const u = first * (1 - s * s);
    return 2 * first / Math.sqrt(first * (first + u - (first * first + first * u + u * u)));
  };
  const out = simpson(part, 0, Math.sqrt(Math.max(0, 1 - 1 / (r * first))), 2000);
  return simpson(part, 0, 1, 2000) + (after ? out : -out);
}
// The aim with which gas at the distance r is seen after the light went this far around.
function aimFor(r, angle) {
  const widest = r / Math.sqrt(1 - 1 / r);
  const place = (t) => (t < 1 ? [t * widest, r, false] : [widest - (t - 1) * (widest - EDGE - 1e-9), r, true]);
  let [low, high] = [1e-9, 2];
  for (let i = 0; i < 45; i += 1) {
    const middle = (low + high) / 2;
    if (around(...place(middle)) < angle) low = middle;
    else high = middle;
  }
  return place(low)[0];
}
// Where gas of the disc is seen: a point of the disc in space, turned to us, and its light around the hole by hand.
// We are on the axis z, y is up, and the axis of the disc leans by the tilt. second: by light that went around the other way.
function seenAt(tilt, r, turn, second) {
  const lean = tilt * Math.PI / 180;
  const [px, py, pz] = [r * Math.cos(turn), r * Math.sin(turn) * Math.cos(lean), -r * Math.sin(turn) * Math.sin(lean)];
  const angle = Math.acos(pz / r);
  const flat = Math.hypot(px, py);
  const aim = aimFor(r, second ? 2 * Math.PI - angle : angle) * (second ? -1 : 1);
  return { x: aim * px / flat, y: aim * py / flat };
}
const turns = [0.2, 0.9, 1.5, 2.2, 3, 3.9, 4.6, 5.5];
const places = [85, 80, 60, 45, 17].flatMap((tilt) => [3.05, 5, 7.5, 9.95].flatMap((r) => turns.flatMap((turn) => [false, true].map((second) => ({ tilt, r, second, ...seenAt(tilt, r, turn, second) })))));
let [worst, compared, covered] = [0, 0, 0];
for (const { tilt, r, second, x, y } of places) {
  const seen = createLook(tilt).place(x, y);
  if (seen?.picture === Number(second)) {
    worst = Math.max(worst, Math.abs(seen.r / r - 1));
    compared += 1;
  } else if (second && seen?.picture === 0) covered += 1; // the front of the disc hides it
  else worst = Infinity;
}
check("the whole disc and its second picture stand where an integral of the path puts them, within half a percent", worst < 0.005 && compared > 200, `${compared} places, worst ${(100 * worst).toFixed(3)} %, ${covered} more behind the front of the disc`);
const ring = [3.2, 6, 9.5].map((r) => ({ r, aim: aimFor(r, 2.5 * Math.PI) }));
check("the thin ring is the third picture of the disc", ring.every(({ r, aim }) => near(distanceAt(aim, 2.5 * Math.PI), r, 0.005)) && ring.every(({ aim }) => aim > EDGE && aim < 1.02 * EDGE), ring.map(({ aim }) => aim.toFixed(4)).join(", "));
check("the shadow ends at 2.598 radii of the horizon", distanceAt(0.998 * EDGE, 3 * Math.PI) <= 1 && distanceAt(1.002 * EDGE, 3 * Math.PI) === Infinity);

// Motion and gravity: light of gas that circles with the speed of its orbit, in the frame of somebody far away.
const moved = (r, across) => (1 + across / Math.sqrt(2 * r ** 3)) / Math.sqrt(1 - 3 / (2 * r));
check("motion and gravity change the light as published, and the side on the left comes toward us", near(stretch(5, 0), 1 / Math.sqrt(0.7), 1e-12) && near(stretch(5, 4), moved(5, 4), 1e-12) && [80, 45, 10].every((tilt) => {
  const look = createLook(tilt);
  const at = aimFor(BRIGHTEST, Math.PI / 2);
  const sine = Math.sin(tilt * Math.PI / 180);
  return near(look.light(-at, 0), moved(BRIGHTEST, -at * sine) ** -4, 0.005) && near(look.light(at, 0), moved(BRIGHTEST, at * sine) ** -4, 0.005)
    && near(sidesOf(tilt), look.light(-at, 0) / look.light(at, 0), 0.01);
}), sidesOf(80).toFixed(1));

// Curves of equal light in figures 9 and 10 of Luminet, 1979: how far from the middle they cross the horizontal line, read off by eye in pixels.
// The scale of the drawing is not printed, so one number for each figure is fitted.
const figures = [
  { tilt: 60, left: [[0.15, 533], [0.2, 481], [0.3, 414], [0.6, 317], [0.9, 267], [1.2, 237], [1.5, 213], [1.8, 192]], right: [[0.05, 498], [0.1, 345], [0.15, 260]] },
  { tilt: 80, left: [[0.15, 544], [0.2, 492], [0.3, 424], [0.6, 329], [0.9, 283], [1.2, 251], [1.5, 229], [2.1, 193]], right: [[0.05, 485], [0.1, 331], [0.15, 239]] }
];
const rows = [];
for (let r = 24; r > 3.3; r -= 0.03) rows.push({ r, aim: aimFor(r, Math.PI / 2), light: published(r) / full });
const scales = figures.map(({ tilt, left, right }) => {
  const sine = Math.sin(tilt * Math.PI / 180);
  const cross = (wanted, side) => rows.find(({ r, aim, light }) => light / moved(r, side * aim * sine) ** 4 >= wanted).aim;
  return [...left.map(([light, pixels]) => pixels / cross(light, -1)), ...right.map(([light, pixels]) => pixels / cross(light, 1))];
});
const spreads = scales.map((list) => Math.max(...list) / Math.min(...list) - 1);
check("curves of equal light cross where Luminet drew them in 1979", spreads.every((spread) => spread < 0.06) && near(scales[0][3], scales[1][3], 0.03), `spread ${spreads.map((spread) => `${(100 * spread).toFixed(1)} %`).join(", ")}`);

// Without bending the disc is a flat ellipse.
const plain = createLook(80, true);
const flatness = Math.cos(80 * Math.PI / 180);
check("in straight light the disc is a flat ellipse with nothing around the hole", near(plain.place(0, -9 * flatness).r, 9, 1e-9) && near(plain.place(-5, 0).r, 5, 1e-9) && !plain.place(0, 3) && !plain.place(0, -3) && !plain.place(0, 2)
  && !plain.place(0, 4 * flatness) && plain.place(0, 9 * flatness) && plain.place(0, -4 * flatness)); // the hole hides the gas right behind it, not the gas before it
check("from straight above every side looks the same", [1, 2, 3, 4].every((turn) => near(createLook(0).light(5 * Math.cos(turn), 5 * Math.sin(turn)), createLook(0).light(5, 0), 1e-3)) && near(sidesOf(0), 1, 1e-9));
check("the words tell the height, and how unequal the sides are", tiltText(80, false) === "You look from 10° above the disc. Left is 19 times brighter than right" && /^You look straight from above\. All sides are equally bright$/.test(tiltText(0, false)) && /in straight light/.test(tiltText(80, true)));
const spots = namesOf(80);
check("the names stand at the edges of what is seen", near(spots.far, seenAt(80, RIM - 0.01, Math.PI / 2, false).y, 0.01) && near(spots.near, seenAt(80, RIM - 0.01, 3 * Math.PI / 2, false).y, 0.02) && near(spots.under, seenAt(80, RIM - 0.01, Math.PI / 2, true).y, 0.01) && namesOf(80, true).under === null);
check("on any map the whole disc is in view, clear of the words", [[1100, 600], [390, 330], [600, 340], [520, 1100], [1080, 1920]].every(([width, height]) => {
  const { zoom, center } = lookFrame({ width, height });
  const y = (up) => height / 2 - (up - center.y) * zoom;
  return y(RIM + 0.5) > 0.05 * height && y(-RIM - 0.5) < 0.82 * height && width / 2 / zoom > RIM + 1;
}));
check("only this scene shows such a picture, and it holds one hole in the middle", SCENES.filter((scene) => rulesOf(scene).look).map(({ id }) => id).join() === "hole-look" && EXCEPTIONS.beauty(getScene("hole-look"))
  && getScene("hole-look").bodies.length === 1 && getScene("hole-look").bodies.every(({ glyph, position }) => glyph === "black-hole" && position.x === 0 && position.y === 0));

// What is drawn: sheets of points that are kept, and a pen that writes down what it is asked for.
const sheets = [];
globalThis.document = { createElement: () => {
  const sheet = { width: 0, height: 0, shown: 0 };
  sheet.getContext = () => ({ createImageData: (width, height) => ({ data: new Uint8ClampedArray(4 * width * height) }), putImageData(image) { sheet.data = image.data; sheet.shown += 1; } });
  sheets.push(sheet);
  return sheet;
} };
const size = { width: 480, height: 400 };
const camera = { zoom: 20, center: { x: 0, y: 0 } };
function penned(view, look, given = camera) {
  const marks = { images: [], circles: [], words: [] };
  const own = { canvas: size, save() {}, restore() {}, fillRect() {}, beginPath() {}, stroke() {}, moveTo() {}, lineTo() {}, setLineDash() {}, measureText: (text) => ({ width: 6 * text.length }),
    arc(x, y, r) { marks.circles.push({ x, y, r, color: own.strokeStyle }); }, fillText(text, x, y) { marks.words.push({ text, x, y }); }, drawImage(...args) { marks.images.push(args); } };
  view.draw(own, given, { tilt: 80, straight: false, names: false, ratio: 1, ...look });
  return marks;
}
// The brightness of the picture at a place, in radii of the horizon.
function bright([sheet, left, top, width, height], x, y) {
  const [column, row] = [(240 + 20 * x - left) / width * sheet.width, (200 - 20 * y - top) / height * sheet.height].map(Math.floor);
  const at = 4 * (row * sheet.width + column);
  return sheet.data[at] + sheet.data[at + 1] + sheet.data[at + 2];
}
const whole = penned(createHoleView({ whole: true }), {});
const shot = whole.images[0];
const look = createLook(80);
const spotsSeen = [[-5, 0], [5, 0], [0, 5], [0, -3.9], [0, 2], [0, 0], [0, 8], [0, -6], [-8, 0.3], [8, 0.3], [-3, 3.5], [3, 3.5]].map(([x, y]) => ({ light: look.light(x, y), shown: bright(shot, x, y) }));
check("the picture shows at every place the light that was computed for it, the right way up", whole.images.length === 1 && spotsSeen.every(({ light, shown }) => (light === 0) === (shown === 0)) && spotsSeen.every((one) => spotsSeen.every((two) => one.light < 1.05 * two.light || one.shown >= two.shown)), spotsSeen.map(({ shown }) => shown).join(" "));
check("the left is brighter than the right, the arch stands above and the ring is there", bright(shot, -5, 0) > 1.3 * bright(shot, 5, 0) && bright(shot, 0, 5.4) > 200 && Array.from({ length: 20 }, (_, i) => bright(shot, 0, 2.5 + i * 0.01)).some((shown) => shown > 20));

const view = createHoleView();
const first = penned(view, {});
const rough = first.images[0][0];
let frames = 0;
while (penned(view, {}).images[0][0] === rough && frames < 2000) frames += 1;
const fine = penned(view, {}).images[0][0];
check("a coarse picture is there at once, and a fine one follows in later frames", rough.data && frames >= 1 && fine.width > 1.8 * rough.width && sheets.length === 3, `${rough.width}, then ${fine.width} points wide after ${frames + 1} frames`);
const made = sheets.length;
for (let i = 0; i < 5; i += 1) penned(view, {});
check("nothing is computed again while nothing changes", sheets.length === made && fine.shown === 1);
const tilted = penned(view, { tilt: 30 }).images[0];
check("another tilt shows at once", tilted[0] !== fine && bright(tilted, 0, -7) > 100 && bright([fine, ...first.images[0].slice(1)], 0, -7) === 0);
const closer = penned(view, { tilt: 30 }, { ...camera, zoom: 40 }).images[0];
check("closer in, the picture grows with the map", near(closer[3], 2 * tilted[3], 1e-9) && near(closer[1] + closer[3] / 2, 240, 1e-9));

const named = penned(createHoleView({ whole: true }), { names: true });
const said = new Set(named.words.map(({ text }) => text));
const at = (word) => named.words.find(({ text }) => text === word);
check("with names there are two circles, of the horizon and the shadow, and every word once in its place", named.circles.length === 2 && named.circles.every(({ x, y }) => x === 240 && y === 200) && near(named.circles[0].r, 20, 1e-9) && near(named.circles[1].r, 20 * EDGE, 1e-9)
  && said.size === 5 && at("far side of the disc").y < at("near side").y && at("near side").y < at("far side from below, seen around the hole").y && at("edge of the shadow").y > at("far side from below, seen around the hole").y, [...said].join(", "));
check("without names there are none, and straight light has no shadow", !whole.words.length && !whole.circles.length && penned(createHoleView({ whole: true }), { names: true, straight: true }).circles.length === 1);
check("the disc begins where circling gas ends", INNER === 3);

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name}${detail ? ` ${detail}` : ""}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
