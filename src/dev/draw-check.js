// Headless check of what the map draws around bodies that are torn apart, with a pen that only writes down what it is told.
// Run: node src/dev/draw-check.js
import { FAR, reachList } from "../render/bodies-glow.js";
import { COMPACT, COMPACT_REACH } from "../render/compact-glow.js";
import { drawJoined } from "../render/effects.js";
import { createRenderer } from "../render/renderer.js";
import { drawLabels } from "../render/labels.js";
import { PALETTE } from "../objects/catalog.js";
import { M87_JET } from "../objects/jets.js";
import { drawJetName, jetOn } from "../render/jet.js";
import { drawLineup } from "../render/lineup.js";
import { NEPTUNE_MEAN, NEPTUNE_THREADS } from "../render/neptune-look.js";
import { MEAN as SATURN_MEAN } from "../render/rings-look.js";
import { MEAN as URANUS_MEAN, THREADS } from "../render/uranus-look.js";
import { limitOf } from "../simulation/breakup.js";
import { UNIT_LIGHT_YEARS } from "../simulation/discs.js";
import { setObject } from "../simulation/edit.js";
import { radiusOnMap } from "../simulation/contact.js";
import { frameOf, rowOf } from "../simulation/lineup.js";
import { prepare, rulesOf, tidesFor } from "../simulation/rules.js";
import { getScene } from "../simulation/scenes.js";
import { REACH_KM } from "../simulation/rings.js";
import { createAppState } from "../state.js";
import { drawPicture } from "../ui/picture.js";

let failed = 0;
const check = (name, passed, detail = "") => {
  if (!passed) failed += 1;
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail === "" ? "" : `: ${detail}`}`);
};

function paper() {
  const told = [];
  const canvas = { width: 1000, height: 600, clientWidth: 1000 };
  const others = { canvas, measureText: (text) => ({ width: 7 * text.length }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop: (...values) => { told.push(["addColorStop", ...values]); } }) };
  const pen = new Proxy(others, { get: (all, key) => (key in all ? all[key] : (...values) => { told.push([key, ...values]); }), set: (all, key, value) => { all[key] = value; return true; } });
  canvas.getContext = () => pen;
  globalThis.document = { createElement: () => paper().canvas };
  return { canvas, pen, told };
}

function open(id, zoom, change = (bodies) => bodies) {
  const state = createAppState();
  Object.assign(state.simulation, rulesOf(getScene(id)));
  state.simulation.bodies = prepare(change(getScene(id).bodies), state.simulation);
  state.simulation.tides = tidesFor(state.simulation, false);
  Object.assign(state.ui, { beauty: false, moons: "off" });
  const { canvas, told } = paper();
  const renderer = createRenderer(canvas);
  const body = (name) => state.simulation.bodies.find((item) => item.name === name);
  const draw = () => { told.length = 0; renderer.draw(state, { center: { x: 0, y: 0 }, zoom }); return told; };
  return { state, body, draw, widthOf: (name) => { draw(); return renderer.radiusOf(body(name)); } };
}

// The planet reaches at least as far as the place where pieces fall into it, and from afar it stays easy to see.
{
  const jupiter = [3e2, 3e4].map((zoom) => {
    const map = open("jupiter-moons", zoom);
    return [map.widthOf("Jupiter"), radiusOnMap(map.body("Jupiter"), map.state.simulation.au) * zoom];
  });
  check("seen from close by a planet is as wide as it is, and never narrower", Math.abs(jupiter[1][0] / jupiter[1][1] - 1) < 1e-9 && jupiter.every(([drawn, real]) => drawn >= real), jupiter.map((pair) => pair.map((value) => value.toFixed(0)).join(" for ")).join(", "));
}

// The circle inside which the selected moon is torn apart.
{
  const map = open("jupiter-moons", 300);
  const circle = () => map.draw().filter(([what]) => what === "fillText").some(([, text]) => /^torn apart inside 12[34],\d00 km$|^torn apart inside 12[34],000 km$/.test(text));
  const before = circle();
  map.state.ui.selectedBodyId = "Io";
  const shown = circle();
  const radius = 300 * limitOf(map.body("Jupiter"), map.body("Io"), map.state.simulation.au);
  const drawn = map.draw().some(([what, , , r]) => what === "arc" && Math.abs(r - radius) < 1e-6);
  map.state.ui.selectedBodyId = "Jupiter";
  check("the circle belongs to the selected moon and lies where the rule works", !before && shown && drawn && !circle(), `${radius.toFixed(1)} pixels`);
}

// A star whose gas flows to a hole gets smaller, and only that one.
{
  const map = open("feeding", 100);
  const [star, other] = map.state.simulation.bodies.filter((body) => body.object?.kind === "star" || body.object?.kind === "rocky" || body.object?.kind === "gas");
  const [full, same] = [map.widthOf(star.name), map.widthOf(other.name)];
  map.state.simulation.tides.shed.set(star.id, 70);
  check("a body that loses gas is drawn smaller", map.widthOf(star.name) < 0.95 * full && map.widthOf(other.name) === same, `${star.name}: ${full.toFixed(1)} to ${map.widthOf(star.name).toFixed(1)} pixels`);
}

// The line from a body to its name.
{
  const bad = [];
  for (const radius of [5, 60, 250]) {
    const { pen, told } = paper();
    drawLabels(pen, [{ id: "a", name: "Jupiter" }], { ratio: 1, selectedId: null, screenOf: () => ({ x: 400, y: 300 }), radiusOf: () => radius });
    const start = told.find(([what]) => what === "moveTo");
    if (Math.hypot(start[1] - 400, start[2] - 300) < radius - 1e-9) bad.push(radius);
  }
  check("the line to a name does not cross the body", bad.length === 0, bad.join(", "));
}

{
  const refused = (far) => { try { reachList({ a: 0, b: 1 }, far); return false; } catch { return true; } };
  check("every kind of body has a size for the graphics card, and one without is refused at once", reachList({ b: 1, a: 0 }, { a: 2, b: 3 }).join() === "2,3" && refused({ a: 1 }) && refused({ a: 1, b: 0 }) && Object.keys(COMPACT).length === COMPACT_REACH.length);
}

// A square that is too small cuts the outer rings off, one that is too large only costs time.
{
  const edge = (threads, mean) => Math.max(...threads.map(({ at, wide }) => at + wide / 2)) / mean;
  const rings = { saturn: REACH_KM / SATURN_MEAN, uranus: edge(THREADS, URANUS_MEAN), neptune: edge(NEPTUNE_THREADS, NEPTUNE_MEAN) };
  check("with Beauty the drawing of a planet reaches beyond its last ring", Object.entries(rings).every(([name, last]) => FAR[name] > last && FAR[name] < last + 0.5), Object.entries(rings).map(([name, last]) => `${name} ${last.toFixed(2)} of ${FAR[name].toFixed(2)}`).join(", "));
}

// The row of things in one scale: no line may make a hole wider than its horizon, and only a thing one can see has a name.
{
  const row = rowOf(getScene("hole-sizes"));
  const at = row.findIndex(({ name }) => name === "Sagittarius A*");
  const { canvas, pen, told } = paper();
  // What the pen draws with is written down as well, because the width of the line belongs to the width of the hole.
  const lines = [];
  const noting = new Proxy(pen, { get: (all, key) => (key === "stroke" ? () => lines.push([told.findLast(([what]) => what === "arc"), pen.lineWidth]) : all[key]), set: (all, key, value) => { all[key] = value; return true; } });
  const camera = frameOf(row, at, canvas);
  drawLineup(noting, row, camera, { ratio: 1, at });
  const horizon = row[at].radius * camera.zoom;
  const rim = lines.map(([[, , , r], width]) => r + width / 2).filter((far) => Math.abs(far - horizon) < 5);
  check("the rim of a hole does not make it wider than its horizon", rim.length === 1 && Math.abs(rim[0] - horizon) < 1e-9, `${rim.map((far) => far.toFixed(2)).join(", ")} of ${horizon.toFixed(2)} pixels`);
  // From every place of both rows: which things that are drawn have a name.
  const bad = [];
  let dots = 0;
  for (const row of [rowOf(getScene("hole-sizes")), rowOf(getScene("star-sizes"))]) row.forEach((middle, i) => {
    const view = frameOf(row, i, canvas);
    const own = paper();
    drawLineup(own.pen, row, view, { ratio: 1, at: i });
    const names = own.told.filter(([what]) => what === "fillText").map(([, text]) => text);
    const small = row.filter(({ radius }) => radius * view.zoom < 4 && radius * view.zoom > 0.4);
    dots += small.length;
    if (!names.includes(middle.name)) bad.push(`${middle.name} has no name`);
    bad.push(...small.filter(({ name }) => names.includes(name)).map(({ name }) => `${name} is a dot with a name`));
  });
  check("the one in the middle of the row has its name, a dot has none", !bad.length && dots > 0, bad.join(", ") || `${row.length} places, ${dots} dots`);
}

// Whatever has a part on the map is drawn, also when only a corner of the map cuts its edge, and nothing else is.
{
  const wrong = [];
  let edges = 0;
  for (const row of [rowOf(getScene("hole-sizes")), rowOf(getScene("star-sizes"))]) for (let along = 0; along <= row.length - 1; along += 0.1) {
    const { canvas, pen, told } = paper();
    const view = frameOf(row, along, canvas);
    drawLineup(pen, row, view, { ratio: 1, at: Math.round(along) });
    const arcs = told.filter(([what]) => what === "arc");
    for (const { name, x, radius } of row) {
      const [r, sx, sy] = [radius * view.zoom, 500 + (x - view.center.x) * view.zoom, 300 - (radius - view.center.y) * view.zoom];
      const inside = (px, py) => Math.hypot(px - sx, py - sy) < r;
      // Its middle is on the map, or some point of the border of the map lies inside it.
      const middle = sx > 0 && sx < 1000 && sy > 0 && sy < 600;
      const seen = middle || Array.from({ length: 1001 }, (_, i) => i).some((i) => inside(i, 0) || inside(i, 600) || inside(0, 0.6 * i) || inside(1000, 0.6 * i));
      if (r < 0.41) continue; // too small to be drawn
      if (seen && !middle) edges += 1;
      if (arcs.some(([, ax, ay, ar]) => Math.abs(ax - sx) < 1e-3 && Math.abs(ay - sy) < 1e-3 && ar <= r + 1e-3 && ar > 0.7 * r) !== seen) wrong.push(`${name} at ${along.toFixed(1)}`);
    }
  }
  check("in the row everything with a part on the map is drawn, and nothing else", !wrong.length && edges > 50, wrong.slice(0, 5).join(", ") || `${edges} times cut by an edge of the map`);
}

// The saved picture of the row shows what the map shows: the chosen one whole and in the middle.
{
  const state = createAppState();
  const scene = getScene("hole-sizes");
  Object.assign(state.simulation, rulesOf(scene), { bodies: scene.bodies, lineup: scene.lineup });
  Object.assign(state.ui, { beauty: false, along: 6 });
  Object.assign(state.camera, { center: { x: 0, y: 0 }, zoom: 1 });
  const sheet = paper();
  globalThis.document = { createElement: () => sheet.canvas };
  drawPicture(state, { title: "Black holes by size", trails: new Map(), mapSize: { width: 1000, height: 600 }, glyphTime: () => 0 });
  const wanted = 0.46 * 1080 / 2;
  check("the saved picture shows the same one of the row, whole and in the middle", sheet.told.some(([what, x, , r]) => what === "arc" && Math.abs(x - 540) < 1e-3 && Math.abs(r - wanted) < 1e-3) && sheet.told.some(([what, text]) => what === "fillText" && text === "Sun"));
}

// The saved picture of one ray of light: the hole in the middle of the sheet, at the size that shows every aim.
{
  const { state } = open("light-ray", 40);
  const sheet = paper();
  globalThis.document = { createElement: () => sheet.canvas };
  drawPicture(state, { title: "One ray of light", trails: new Map(), mapSize: { width: 1000, height: 600 }, glyphTime: () => 0 });
  const zoom = 1080 / 16; // 8 radii of the horizon to each side
  const discs = sheet.told.filter(([what, , , r]) => what === "arc" && r > 10).map(([, x, , r]) => `${x}:${(r / zoom).toFixed(3)}`);
  check("the saved picture shows the ray of light as the map does", discs.join() === "540:1.000,540:1.000,540:1.500" && sheet.told.some(([what, text]) => what === "fillText" && text === "light can circle here"), discs.join());
}

// The saved picture of a black hole with its disc: fine at once, in the middle of the sheet, with its names.
{
  const { state } = open("hole-look", 40);
  Object.assign(state.ui, { tilt: 60, holeNames: true });
  const sheet = paper();
  const sizes = [];
  const pen = { createImageData: (width, height) => ({ data: new Uint8ClampedArray(4 * width * height), width }), putImageData: (image) => sizes.push(image.width) };
  let first = true;
  globalThis.document = { createElement: () => {
    if (!first) return { width: 0, height: 0, getContext: () => pen };
    first = false;
    return sheet.canvas;
  } };
  drawPicture(state, { title: "How a black hole looks", trails: new Map(), mapSize: { width: 1000, height: 600 }, glyphTime: () => 0 });
  const rings = sheet.told.filter(([what, , , r]) => what === "arc" && r > 10).map(([, x, , r]) => [x, r]);
  const words = sheet.told.filter(([what]) => what === "fillText").map(([, text]) => text);
  check("the saved picture shows the black hole with its disc, fine and with its names", sizes.length === 1 && sizes[0] > 1000 && rings.length === 2 && rings.every(([x]) => x === 540) && Math.abs(rings[0][1] - 1080 / 23) < 1e-6 && Math.abs(rings[1][1] / rings[0][1] - 2.598) < 1e-3 && ["near side", "edge of the shadow"].every((word) => words.includes(word)), `${sizes.join()} points wide`);
}

// The jet of M87: as long as it is seen on a map of galaxies, a drawing that says so beside the hole, and nowhere else.
{
  const known = (id) => PALETTE.find((item) => item.id === id);
  const jet = (scene, id, zoom, object = known(id).object) => {
    const [added] = setObject([{ id: "x", name: known(id).name, mass: 1, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } }], "x", object);
    const map = open(scene, zoom, () => [added]);
    if (getScene(scene).galaxies) map.state.simulation.discs = { stars: [] };
    const told = map.draw();
    const at = told.findIndex(([what]) => what === "rotate");
    const names = told.filter(([what, text]) => what === "fillText" && /^jet/.test(text));
    const lines = told.slice(at).filter(([what]) => what === "lineTo").slice(0, 22);
    const alphas = told.filter(([what]) => what === "addColorStop").slice(0, 3).map(([, , shade]) => Number(shade.match(/([\d.]+)\)$/)[1]));
    const spots = told.slice(at).filter(([what]) => what === "fillRect").slice(0, 9).map(([, x, , width]) => x + width / 2);
    return names.length ? { count: names.length, name: names[0][1], nameAt: names[0].slice(2), turn: told[at][1], length: lines[0][1], edges: lines.filter((_, i) => i % 2).map(([, , edge]) => edge), alphas, spots } : null;
  };
  const [galaxy, hole] = [jet("galaxy-lab", "m87", 2000), jet("empty", "m87-hole", 100)];
  check("on a map of galaxies the jet of M87 is as long as it is seen, and says so", galaxy?.count === 1 && galaxy.name === "jet, 5,000 light-years" && Math.abs(galaxy.length / 2000 * UNIT_LIGHT_YEARS - 5000) < 1e-6, `${galaxy?.length} pixels`);
  // Position angle 288 degrees from north through east, with east on the left: 72 degrees from the top to the right.
  check("it points where it does on the sky", Math.abs(Math.sin(galaxy.turn) + Math.cos(72 * Math.PI / 180)) < 1e-9 && Math.cos(galaxy.turn) > 0);
  // Walker et al.: 6.5 degrees between the places where it is half as bright as in the middle. The layers are equally bright and add up.
  const brightness = (degrees) => galaxy.edges.filter((edge) => edge > galaxy.length * Math.tan(degrees * Math.PI / 360)).length / galaxy.edges.length;
  check("where it is half as bright as in the middle, it has its measured width", galaxy.edges.length === 11 && brightness(0) === 1 && brightness(6.45) > 0.5 && brightness(6.55) < 0.5, [0, 3, 6.45, 6.55, 9, 12].map((degrees) => brightness(degrees).toFixed(2)).join(", "));
  check("its middle is never brighter than the layers can show", galaxy.alphas.length === 3 && Math.max(...galaxy.alphas) * galaxy.edges.length <= 1, galaxy.alphas.join(", "));
  // Kiloparsecs as seen, from Walker et al. (first) and table 1 of Meyer et al.: D, E, F, I, A, B, C.
  const measured = [[0.07, 0.07], [0.224, 0.321], [0.473, 0.502], [0.666, 0.702], [0.89, 0.89], [0.993, 1.019], [1.041, 1.227], [1.041, 1.227], [1.413, 1.447]];
  const kiloparsecs = galaxy.spots.map((at) => at / galaxy.length * 5000 / 3261.56);
  check("its bright knots are where they were measured", kiloparsecs.length === 9 && kiloparsecs.every((at, i) => at > measured[i][0] - 0.005 && at < measured[i][1] + 0.005), kiloparsecs.map((at) => at.toFixed(2)).join(", "));
  check("beside its hole the jet says that it has no scale", hole?.count === 1 && hole.name === "jet, not to scale" && hole.length < 300);
  const light = [0, 0.75, 1].map((progress) => jetOn({ object: known("m87-hole").object, progress }, { x: 0, y: 0 }, { radius: 20, zoom: 1, stars: false, ratio: 1 })?.light);
  check("it goes out with the disc of the hole", light.join() === "1,0.5,", light.join(", "));
  const near = jet("galaxy-lab", "m87", 9000);
  check("its name stays on the map when its end does not", near.length > 600 && near.nameAt[0] > 0 && near.nameAt[0] < 1000 && near.nameAt[1] > 0 && near.nameAt[1] < 600, near.nameAt.join(", "));
  // The name belongs to a part one can see: none beside, above or below the map, and never cut by its edge.
  const nameOf = (x, y, length) => {
    const { pen, told } = paper();
    const turn = -M87_JET.up * Math.PI / 180;
    drawJetName(pen, { ...M87_JET, x, y, length, tip: { x: x + length * Math.cos(turn), y: y + length * Math.sin(turn) }, name: "jet" }, 1);
    return told.filter(([what]) => what === "fillText").map(([, , left, top]) => [left, top]);
  };
  const [left, corner, entering, whole] = [[-500, 300, 400], [100, 164, 400], [-300, 400, 700], [300, 300, 300]].map((place) => nameOf(...place));
  check("a jet that has left the map has no name there", [left, nameOf(1300, 300, 500), nameOf(500, -50, 400), nameOf(100, 1200, 1000), nameOf(-500, 500, 400)].every((names) => !names.length), left.join());
  check("one that is partly or wholly on the map has one, not cut off", [corner, entering, whole].every((names) => names.length === 1 && names[0][0] >= 4 && names[0][0] < 996 && names[0][1] >= 4 && names[0][1] < 586), [corner, entering, whole].join(" and "));
  // The name of a body beside the jet makes room for the name of the jet.
  {
    const at = { x: 0, y: 0 };
    const crowd = (place) => {
      const bodies = [["x", "m87-hole", at], ...(place ? [["y", "black-hole", place]] : [])].map(([id, kind, position]) => setObject([{ id, name: id === "x" ? "M87*" : "Neighbor", mass: 1, position, velocity: at }], id, known(kind).object)[0]);
      return open("empty", 100, () => bodies).draw().filter(([what]) => what === "fillText");
    };
    const [, , left, top] = crowd().find(([, text]) => /^jet/.test(text));
    const width = 7 * "jet, not to scale".length;
    const clash = [];
    let moved = 0;
    for (const dx of [-60, -40, -20]) for (const dy of [0, 6, 12]) {
      const texts = crowd({ x: (left + dx - 500) / 100, y: (300 - top - dy) / 100 });
      const [, , x, y] = texts.find(([, text]) => text === "Neighbor");
      if (x < left + dx) moved += 1; // usually a name stands on the right
      if (x < left + width && x + 56 > left && y < top + 12 && y + 12 > top) clash.push(`${dx}, ${dy}`);
    }
    check("the name of a body beside the jet does not cover the name of the jet", !clash.length && moved > 0, clash.join(" and ") || `${moved} of 9 moved away`);
  }
  const others = ["sagittarius-a", "andromeda-hole", "holm-15a", "black-hole"].map((id) => jet("empty", id, 100));
  check("no other body has it, nor M87 where galaxies are small, nor a body that only bears its name", [...others, jet("galaxy-lab", "elliptical", 2000), jet("cluster-lab", "m87", 2000), jet("empty", "m87-hole", 100, { ...known("black-hole").object, named: "m87-hole" })].every((found) => found === null));
}

// Rings from the place where two compact bodies became one: a drawing with a clock of its own, gone after four seconds.
{
  const { pen, told } = paper();
  const place = { x: 1, y: 1 };
  const rings = (time, zoom = 100) => {
    told.length = 0;
    drawJoined(pen, [place], { center: { x: 0, y: 0 }, zoom }, 1, time);
    return told.filter(([what]) => what === "arc").map(([, x, y, r]) => [x, y, r].map(Math.round).join());
  };
  const seen = [50, 50.4, 51.5, 53.2, 54].map((time) => rings(time));
  check("rings run out from where compact bodies met, and end", seen.map((list) => list.length).join() === "0,1,3,2,0" && seen.flat().every((ring) => ring.startsWith("600,200,")) && seen[2][0] === "600,200,375", seen.join(" | "));
}

if (failed) process.exitCode = 1;
