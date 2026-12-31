// Headless check of the object catalogue and star lives. Run: node src/dev/object-check.js
import { readFileSync } from "node:fs";
import { integrateStep } from "../physics/integrator.js";
import { AGING } from "../objects/aging.js";
import { FACTS } from "../objects/facts.js";
import { BLACK_HOLES } from "../objects/black-holes.js";
import { GALAXIES } from "../objects/galaxies.js";
import { SOLAR_SYSTEM } from "../objects/solar-system.js";
import { STARS } from "../objects/stars.js";
import { KINDS, PALETTE, asPublished, createObject, describe, inferObject, link, separate, setSlider, sliders, withMass } from "../objects/catalog.js";
import { LIFE, mainSequenceYears, starAt, whiteDwarfRadius } from "../objects/stellar.js";
import { glowColor } from "../objects/color.js";
import { isHole } from "../render/beauty.js";
import { glows } from "../render/bodies-glow.js";
import { isCloud } from "../render/clouds-glow.js";
import { GLYPHS } from "../render/glyphs.js";
import { createSpin, secondsPerTurn } from "../render/spin.js";
import { computeTotalEnergy } from "../simulation/diagnostics.js";
import { paceOf } from "../simulation/pace.js";
import { getPreset } from "../simulation/presets.js";
import { APP_CONFIG } from "../config.js";
import { canRound, roundOrbits } from "../simulation/round.js";
import { addBody, copyBody, decodeBodies, encodeBodies, moveBody, placeBody, setObject } from "../simulation/edit.js";
import { getScene, SCENES } from "../simulation/scenes.js";

const results = [];
const check = (name, pass, detail = "") => results.push({ name, pass: Boolean(pass), detail });
const near = (value, expected, part) => Math.abs(value / expected - 1) <= part;
const star = (mass, life) => createObject("star", { mass, life });
const row = PALETTE.find((item) => item.id === "sun").object;

// Reference values: the Sun today and well-known textbook numbers.
const sun = describe(row);
check("Sun: temperature, radius and life span", near(sun.temperature, 5772, 0.02) && near(sun.radius, 1, 0.03) && near(mainSequenceYears(1), 1e10, 0.01), sun.temperature.toFixed(0));
check("white dwarf of 0.6 Suns is about Earth-sized", near(whiteDwarfRadius(0.6), 0.0125, 0.05), whiteDwarfRadius(0.6).toFixed(4));
check("heavier white dwarfs are smaller", whiteDwarfRadius(1.2) < whiteDwarfRadius(0.6));
check("black hole horizon is about 3 km per Sun", near(describe(createObject("black-hole", { mass: 10 })).radius * 695700, 29.5, 0.01));
const masses = Array.from({ length: 40 }, (_, i) => 0.08 * 750 ** (i / 39));
const prime = masses.map((mass) => starAt(mass, 0.4));
check("in their prime, heavier stars are bigger, hotter and shorter-lived", prime.every((item, i) => i === 0
  || (item.radius > prime[i - 1].radius && item.temperature > prime[i - 1].temperature && mainSequenceYears(masses[i]) < mainSequenceYears(masses[i - 1]))));

// Published numbers: Eker et al. 2018 (light, size, heat), Ekstrom et al. 2012 (years). Averages hold at the Sun's part of life, or at the Sun's age.
const middle = (mass) => { const { radius, temperature } = starAt(mass, LIFE.protostar + Math.min(0.46, 4.6e9 / mainSequenceYears(mass)) * (LIFE.main - LIFE.protostar)); return { radius, temperature, light: radius ** 2 * (temperature / 5772) ** 4 }; };
check("light of stars follows the published relation", [[0.3, 0.0092], [0.6, 0.0765], [1, 0.984], [1.5, 5.92], [4, 303], [15, 29800]].every(([mass, light]) => near(middle(mass).light, light, 0.1)));
check("size and heat of stars follow the published relation", [[0.3, 0.258], [0.7, 0.625], [1, 0.992]].every(([mass, radius]) => near(middle(mass).radius, radius, 0.02))
  && [[3, 11376], [10, 24491], [30, 40904]].every(([mass, kelvin]) => near(middle(mass).temperature, kelvin, 0.02)));
check("lives of stars follow the published table", [[0.8, 2.155e10], [2, 1.009e9], [5, 8.82e7], [15, 1.1e7], [60, 3.53e6]].every(([mass, years]) => near(mainSequenceYears(mass), years, 0.01)));
const swollen = starAt(1, 0.8499);
check("the Sun swells to 256 times its size and cools to 2,602 K", near(swollen.radius, 256, 0.01) && near(swollen.temperature, 2602, 0.01));

// The color of a glowing body, computed from the start. The eye: the fits of Wyman, Sloan and Shirley 2013 to CIE 1931.
const bell = (x, center, left, right) => Math.exp(-0.5 * ((x - center) / (x < center ? left : right)) ** 2);
function planckColor(kelvin) {
  const eye = [0, 0, 0];
  for (let nm = 380; nm <= 780; nm += 2) {
    const power = nm ** -5 / Math.expm1(1.438777e7 / (nm * kelvin));
    eye[0] += power * (1.056 * bell(nm, 599.8, 37.9, 31) + 0.362 * bell(nm, 442, 16, 26.7) - 0.065 * bell(nm, 501.1, 20.4, 26.2));
    eye[1] += power * (0.821 * bell(nm, 568.8, 46.9, 40.5) + 0.286 * bell(nm, 530.9, 16.3, 31.1));
    eye[2] += power * (1.217 * bell(nm, 437, 11.8, 36) + 0.681 * bell(nm, 459, 26, 13.8));
  }
  const screen = [[3.2406, -1.5372, -0.4986], [-0.9689, 1.8758, 0.0415], [0.0557, -0.204, 1.057]].map((row) => Math.max(0, row.reduce((sum, part, i) => sum + part * eye[i], 0)));
  return screen.map((value) => value / Math.max(...screen)).map((value) => 255 * (value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055));
}
const rgb = (color) => [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16));
const off = Math.max(...Array.from({ length: 80 }, (_, i) => 1000 * 40 ** (i / 79)).flatMap((kelvin) => planckColor(kelvin).map((value, i) => Math.abs(value - rgb(glowColor(kelvin))[i]))));
check("the color of a glowing body follows Planck's law", off < 4, off.toFixed(1));

// Turning, and the drawings of the graphics card.
const inPalette = (id) => describe(PALETTE.find((item) => item.id === id).object);
const turnFor = (id) => inPalette(id).turn;
const rowsFor = (view, name) => view.details.filter(([title]) => title === name).length;
const measured = Object.keys(SOLAR_SYSTEM).filter((id) => id !== "halley");
check("known bodies turn in their published time", measured.every((id) => rowsFor(inPalette(id), "One turn") === 1)
  && turnFor("jupiter") === 9.925 && turnFor("venus") === -5832.5 && near(turnFor("io"), 42.5, 0.01), measured.filter((id) => !turnFor(id)).join(" "));
// NASA fact sheets, read on 25 December 2026: mass in 1e24 kg, mean radius in km, days for one orbit, eccentricity. Typed in here once more on
// purpose, in other units than the page uses, so that a slip in one place is noticed.
const SHEETS = {
  mercury: [0.3301, 2439.7, 87.969, 0.2056], venus: [4.8673, 6051.8, 224.701, 0.0068], earth: [5.9722, 6371, 365.256, 0.0167], moon: [0.07346, 1737.4], mars: [0.64169, 3389.5, 686.98, 0.0935],
  jupiter: [1898.13, 69911, 4332.589, 0.0487], saturn: [568.32, 58232, 10755.699, 0.052], uranus: [86.811, 25362, 30685.4, 0.0469], neptune: [102.409, 24622, 60189.018, 0.0097], pluto: [0.01303, 1188, 90560, 0.2444],
  io: [0.08932, 1821.5], europa: [0.048, 1560.8], ganymede: [0.14819, 2631.2], callisto: [0.10759, 2410.3]
};
const strange = Object.entries(SHEETS).filter(([id, [mass, km, days, e]]) => {
  const body = SOLAR_SYSTEM[id];
  return !(near(body.earths, mass / 5.9722, 0.002) && near(body.km, km, 0.001) && (!days || near(body.days, days, 1e-5))) || (e !== undefined && body.e !== e);
}).map(([id]) => id);
check("masses, radii and orbits agree with the fact sheets of NASA", strange.length === 0, strange.join(", ") || `${Object.keys(SHEETS).length} bodies`);
const leaves = (mass) => describe(createObject("star", { mass, life: 0.4 })).details.find(([title]) => title === "Will leave")[1];
check("from 15 Suns the panel is not sure what a star leaves", [1, 10, 15, 30].map(leaves).join() === "a white dwarf,a neutron star,probably a neutron star,probably a black hole");
check("a time taken from another body is called an example", ["rocky", "halley", "pulsar", "red-giant", "white-dwarf"].every((id) => rowsFor(inPalette(id), "One turn, for example") === 1));
check("what a star leaves behind has one row for its turn", rowsFor(describe(star(12, 0.95)), "One turn, for example") === 1);
// The Moon has no time for its orbit in the catalogue: 27.3217 days, Moon fact sheet of NASA.
const locked = ["moon", "phobos", "deimos", "io", "europa", "ganymede", "callisto", "mimas", "enceladus", "tethys", "dione", "rhea", "titan"];
const loose = locked.filter((id) => !near(turnFor(id), 24 * (SOLAR_SYSTEM[id].days ?? 27.3217), 1e-3));
check("large and close moons turn once while they go around once", loose.length === 0, loose.join(", "));
const order = measured.toSorted((a, b) => Math.abs(turnFor(a)) - Math.abs(turnFor(b))).map((id) => [turnFor(id), secondsPerTurn(turnFor(id))]);
check("on the screen the order from fast to slow and the direction stay", order.every(([hours, seconds], i) => Math.sign(hours) === Math.sign(seconds) && (!i || Math.abs(seconds) >= Math.abs(order[i - 1][1]))));
const pulsars = ["crab", "pulsar-planets", "hulse-taylor"].map((id) => describe(getScene(id).bodies[0].object));
check("real pulsars show their own turn", pulsars.map(({ details }) => details.find(([title]) => title === "One turn today")?.[1]).join() === "33 milliseconds,6.2 milliseconds,59 milliseconds" && pulsars.every(({ fact }) => fact));
const flashes = 2 / Math.min(...[turnFor("pulsar"), ...pulsars.map(({ turn }) => turn)].map(secondsPerTurn));
check("the two beams of a pulsar pass less than twice a second", flashes < 2, flashes.toFixed(2));
const exhibits = ["all-objects", "solar-objects", "endings"].flatMap((id) => getScene(id).bodies);
const ages = [1, 12, 40].flatMap((mass) => Array.from({ length: 101 }, (_, i) => ({ glyph: describe(star(mass, i / 100)).glyph })));
const plain = [...exhibits, ...ages].filter((body) => !glows(body) && !isHole(body));
check("every object of the Objects tab, at any age, is drawn by the graphics card", exhibits.length > 40 && !plain.length, plain.map(({ glyph }) => glyph).join(" "));
const spun = SCENES.flatMap(({ id }) => {
  const bodies = getScene(id).bodies.filter((body) => glows(body) && !isCloud(body) && !isHole(body));
  const spin = createSpin();
  const [first, later] = [0, 0.4].map((time) => bodies.map(spin(bodies, time)));
  return bodies.map((body, i) => ({ name: `${id} ${body.name}`, still: first[i] === later[i] }));
});
check("every body that glows turns, in every scene", spun.length > 100 && spun.every(({ still }) => !still), spun.filter(({ still }) => still).map(({ name }) => name).join(", "));
// A life played in 40 seconds on a page that has been open for half an hour: from frame to frame never faster than its own pace.
const hurry = [1, 12, 40].flatMap((mass) => {
  const spin = createSpin();
  let before = null;
  return Array.from({ length: 2400 }, (_, i) => {
    const { turn } = describe(star(mass, i / 2400));
    if (!turn) { // a cloud or an explosion: no body that turns
      before = null;
      spin([], 1800 + i / 60);
      return 1;
    }
    const angle = spin([{ id: "a", mass, turn }], 1800 + i / 60)({ id: "a" });
    const step = before === null ? 0 : (angle - before + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
    before = angle;
    return step ? step / (2 * Math.PI / 60 / secondsPerTurn(turn)) : 1;
  });
});
check("a star that grows or shrinks turns at its own pace, however long the page is open", hurry.every((ratio) => near(ratio, 1, 0.01)), `${Math.min(...hurry).toFixed(3)} to ${Math.max(...hurry).toFixed(3)}`);
check("everything there turns, or is gas or a disc that moves", exhibits.every((body) => body.turn || isCloud(body) || isHole(body)));

for (const [mass, stage, end] of [[1, "nebula", "white-dwarf"], [12, "supernova", "pulsar"], [40, "supernova", "black-hole"]]) {
  check(`${mass} Suns ends as ${stage}, then ${end}`, describe(star(mass, 0.88)).about === stage && describe(star(mass, 1)).about === end);
}
let smooth = true;
for (const mass of masses) {
  let years = 0;
  for (let life = 0; life <= 1; life += 0.002) {
    const view = describe(star(mass, life));
    const now = starAt(mass, life);
    smooth &&= view.mass > 0 && view.mass <= mass * (1 + 1e-9) && (now.years ?? 0) >= years * (1 - 1e-9) && view.drawn > 0 && /^#[0-9a-f]{6}$/.test(view.color);
    years = now.years ?? 0;
  }
}
check("age never runs backwards and mass never grows, at any mass", smooth);

const samples = [...PALETTE.map((item) => item.object), ...masses.flatMap((mass) => [0.05, 0.15, 0.3, 0.7, 0.88, 0.97].map((life) => star(mass, life)))];
check("every look has a drawing and a fact", samples.every((object) => GLYPHS.includes(describe(object).glyph) && FACTS[describe(object).about] && describe(object).label));
const markup = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const objectList = /<select id="object-kind"[^]*?<\/select>/.exec(markup)[0]; // other lists on the page are switches
const options = [...objectList.matchAll(/<option value="([^"]+)"[^>]*>([^<]+)</g)].map(([, id, name]) => `${id}:${name}`);
check("the page lists the whole palette, in order", options.join() === PALETTE.map((item) => `${item.id}:${item.name}`).join(), options.length);
check("sliders round trip", samples.every((object) => Object.entries(sliders(object)).every(([name, { enabled, fraction }]) =>
  !enabled || Math.abs(sliders(setSlider(object, name, fraction))[name].fraction - fraction) < 1e-6)));
check("on the main sequence a hotter star is a heavier one", setSlider(row, "temperature", 0.6).mass > 2 * row.mass);
check("a guessed object keeps the mass of its body", [1e-6, 3e-5, 1.6e-4, 5e-4, 0.03, 0.078, 0.3, 1, 90].every((mass) => near(describe(inferObject(mass)).mass, mass, 1e-9)));

const at = (id, years) => {
  const { object } = PALETTE.find((item) => item.id === id);
  const [low, high] = AGING[object.kind].years;
  return describe(setSlider(object, "life", Math.log(years / low) / Math.log(high / low)));
};
for (const [id, years, kelvin, part] of [["rocky", 4.5e9, 288, 0.01], ["gas", 4.5e9, 125, 0.03], ["ice", 4.5e9, 59, 0.05],
  ["pulsar", 1.1e4, 1e6, 0.01], ["white-dwarf", 1e9, 8000, 0.1], ["brown", 1e9, 1240, 0.03]]) {
  const { temperature } = at(id, years);
  check(`${id} at ${years.toExponential(1)} years is about ${kelvin} K`, near(temperature, kelvin, part), temperature.toFixed(0));
}
check("everything that ages by cooling never grows and keeps its mass", PALETTE.filter(({ object }) => AGING[object.kind]?.heat).every(({ object }) =>
  Array.from({ length: 101 }, (_, i) => describe(setSlider(object, "life", i / 100))).every((view, i, all) => view.mass === object.mass
    && (i === 0 || (view.temperature <= all[i - 1].temperature * (1 + 1e-9) && view.radius <= all[i - 1].radius * (1 + 1e-9))))));
const lossy = [1, 12, 40].map((mass) => [0.59, 0.84].map((life) => describe(star(mass, life)).mass / mass));
check("heavy stars lose mass in their prime, light ones only as giants", lossy[0][0] === 1 && lossy[0][1] < 0.85 && lossy[1][0] < 1 && lossy[2][0] < 0.9 && lossy[2][1] < 0.6,
  lossy.map((pair) => pair.map((part) => part.toFixed(2)).join(">")).join(" "));
const steps = masses.flatMap((mass) => Array.from({ length: 1001 }, (_, i) => starAt(mass, i / 1000).mass / mass));
check("a star's mass never grows with age", steps.every((part, i) => i % 1001 === 0 || part <= steps[i - 1] + 1e-9));
check("old links without an age still open", decodeBodies("1e-6,0,0,0,0,rocky,1e-6,0.007,288,;0.6,1,0,0,0,white-dwarf,0.6,,12000,")?.every((body, i) => near(describe(body.object).temperature, [288, 12000][i], 0.01)));

const pair = addBody(addBody([], star(12, 0.5), { x: 0, y: 0 }), PALETTE[0].object, { x: 1, y: 0 });
const boom = setObject(pair, "added-1", star(12, 0.9));
check("changing an object keeps position and velocity", boom[0].position === pair[0].position && boom[0].velocity === pair[0].velocity && boom[1] === pair[1]);
const reach = (bodies) => {
  let current = bodies;
  for (let step = 0; step < 4000; step += 1) current = integrateStep(current).bodies;
  return Math.hypot(current[1].position.x - current[0].position.x, current[1].position.y - current[0].position.y);
};
check("a planet orbits the star and flies off after the supernova", near(reach(pair), 1, 0.01) && reach(boom) > 5, `${reach(pair).toFixed(3)} -> ${reach(boom).toFixed(1)}`);

const { bodies: hole } = roundOrbits(addBody([{ id: "s", mass: 1, position: { x: 0, y: 0 }, velocity: { x: 0.2, y: 0 } }], createObject("black-hole", { mass: 10 }), { x: 1, y: 0 }));
check("a star and a heavier black hole circle each other", near(reach(hole), 1, 0.01), reach(hole).toFixed(4));

const all = PALETTE.map((item, i) => addBody([], item.object, { x: i, y: 1 }, { x: 0, y: 0 })[0]);
const opened = all.map((body) => decodeBodies(encodeBodies([body]))?.[0]);
check("known bodies keep their name, on the map and in links", Object.entries(SOLAR_SYSTEM).every(([id, { name }]) => opened[PALETTE.findIndex((item) => item.id === id)].name === name));
// Published masses, written once more by hand: papers in docs/SOURCES.md. Horizon: 2 G M / c^2, 2.953 km for each Sun.
const WEIGHED = { "gaia-bh1": [9.27, "stellar"], "cygnus-x1": [21.2, "stellar"], "gaia-bh3": [32.7, "stellar"], "omega-centauri": [8200, "intermediate"], "sagittarius-a": [4.3e6, "supermassive"],
  "andromeda-hole": [1.4e8, "supermassive"], "3c-273": [2.6e8, "supermassive"], "m87-hole": [6.5e9, "supermassive"], "holm-15a": [4e10, "ultramassive"], "ton-618": [4.07e10, "ultramassive"] };
const holes = Object.keys(BLACK_HOLES).map((id) => [id, PALETTE.findIndex((item) => item.id === id)]);
const wrong = holes.filter(([id, i]) => {
  const [view, body, [suns, kind]] = [describe(PALETTE[i].object), opened[i], WEIGHED[id] ?? [0, "none"]];
  return !(near(view.mass, suns, 1e-6) && near(view.radius * 695700, 2.953 * suns, 0.002) && view.details[0][1].startsWith(kind) && body.name === BLACK_HOLES[id].name
    && view.fact === BLACK_HOLES[id].fact && view.source === BLACK_HOLES[id].source && (BLACK_HOLES[id].kind !== "quasar" || view.label === "Quasar"));
}).map(([id]) => id);
check("ten famous black holes have their published mass, class, horizon, story and sources, and keep their name in links", holes.length === 10 && Object.keys(WEIGHED).length === 10 && wrong.length === 0, wrong.join(", ") || "10");
// UY Scuti: its angle and temperature are published, its size is 1,708 Suns times 5,500 by 9,500 light-years.
// Famous stars. Published values, written once more by hand: mass and size in Suns, temperature in K. Papers in docs/SOURCES.md. UY Scuti was never weighed.
const PUBLISHED = { "proxima-centauri": [0.1221, 0.162, 2833], "alpha-centauri-b": [0.9092, 0.8591, 5231], "alpha-centauri-a": [1.0788, 1.2175, 5792], "sirius-a": [2.063, 1.7144, 9845], vega: [2.15, 2.726, 9660],
  arcturus: [1.08, 25.4, 4286], aldebaran: [1.16, 44.2, 3927], polaris: [5.13, 46.27, 6017], rigel: [23, 78.9, 12100], deneb: [19, 203, 8525], antares: [12.7, 680, 3660], betelgeuse: [17.75, 764, 3600],
  "uy-scuti": [null, 990, 3365], "vy-canis-majoris": [17, 1420, 3490] };
// Which papers a card names, written once more by hand from the reviewed list in tools/sources.json, because a card with a wrong link still agrees with itself.
const PAPERS = { "proxima-centauri": "2610.33373 0906.0602", "alpha-centauri-b": "2104.10086 1506.06095", "alpha-centauri-a": "2104.10086 1506.06095", "sirius-a": "1703.10625", vega: "1211.6055", arcturus: "1109.4425",
  aldebaran: "astro-ph/0502181 1506.06095 1802.09812", polaris: "2407.09641 1610.03813", rigel: "1201.0843 1712.08109", deneb: "0712.0040", antares: "1304.4800", betelgeuse: "2006.09837 1711.07983", "vy-canis-majoris": "1203.5194", "uy-scuti": "1305.6179 2612.06191",
  "gaia-bh1": "2209.06833 2312.05313", "cygnus-x1": "2102.09091", "gaia-bh3": "2404.10486", "omega-centauri": "2405.06015 2408.00939", "sagittarius-a": "2112.07478", "andromeda-hole": "astro-ph/0509839 1212.5640", "3c-273": "1811.11195",
  "m87-hole": "1906.11238 1906.11243 2611.05486", "holm-15a": "1907.10608", "ton-618": "1903.08830 astro-ph/0406559" };
const ready = (id) => PALETTE.find((item) => item.id === id).object;
const famous = Object.keys(STARS);
const papersOf = (id) => describe(ready(id)).source.join(" ").match(/(?<=arxiv\.org\/abs\/)\S+/g)?.join(" ");
const astray = Object.keys({ ...STARS, ...BLACK_HOLES }).filter((id) => papersOf(id) !== PAPERS[id]);
check("every card of a famous star or black hole names its own papers", Object.keys(PAPERS).length === 24 && !astray.length, astray.join(", ") || "24 cards");
check("where the mass is the middle of a published range, the range is known", famous.filter((id) => STARS[id].between).join() === "antares,betelgeuse" && famous.every((id) => !STARS[id].between || near(STARS[id].between.split(" to ").reduce((sum, end) => sum + Number(end) / 2, 0), STARS[id].suns, 0.005)));
// A hole is known by its mass. One step of its slider, and it is another hole; with age only a quasar goes out.
const otherHoles = Object.keys(BLACK_HOLES).filter((id) => {
  const today = ready(id);
  const at = sliders(today).mass.fraction;
  const others = [setSlider(today, "mass", at + 0.001), setSlider(today, "mass", at - 0.001), setSlider(separate(today), "mass", 0.5), ...(today.kind === "quasar" ? [setSlider(today, "life", 1)] : [])];
  return describe(today).strayed || asPublished(today) || others.some((object) => {
    const view = describe(object);
    return !view.strayed || !view.label.endsWith(", our model") || view.source.length || view.fact === BLACK_HOLES[id].fact || asPublished(object) !== today;
  });
});
check("a famous black hole with another mass loses its story and papers, and As published brings it back", !otherHoles.length, otherHoles.join(", ") || "10");
check("no scene starts with a star or hole that is not as published", SCENES.every((scene) => scene.bodies.every(({ object }) => !object || !describe(object).strayed)));
const isToday = (id, object) => {
  const [view, [suns, radius, kelvin]] = [describe(object), PUBLISHED[id] ?? [0, 0, 0]];
  return view.published && !view.strayed && (suns === null || near(view.mass, suns, 1e-3)) && near(view.radius, radius, 1e-9) && near(view.temperature, kelvin, 1e-9)
    && view.name === STARS[id].name && view.label === STARS[id].label && view.fact === STARS[id].fact && view.source === STARS[id].source;
};
const misses = (test) => famous.filter((id) => !test(id)).join(", ");
const everyStar = (name, test) => check(name, famous.length === 14 && Object.keys(PUBLISHED).length === 14 && !misses(test), misses(test) || "14");
everyStar("fourteen famous stars have their published mass, size, temperature, story and sources", (id) => isToday(id, ready(id)));
everyStar("their brightness is told as calculated, and what comes from our model says so", (id) => {
  const [view, [, radius, kelvin]] = [describe(ready(id)), PUBLISHED[id]];
  const [light] = view.details;
  const said = Number(light[1].replace(/[^0-9.]/g, "")) * (light[1].includes("million") ? 1e6 : 1);
  return light[0] === "Brightness, calculated" && near(said, radius ** 2 * (kelvin / 5772) ** 4, 0.06) && view.details.filter(([title]) => title.startsWith("In our model")).length === 2 && view.ageText === "today";
});
check("only UY Scuti has a mass that is our estimate, and nobody is called the largest star without doubt", famous.filter((id) => sliders(ready(id)).mass.text.includes("our estimate")).join() === "uy-scuti"
  && STARS["uy-scuti"].fact.includes("nobody can be sure") && !famous.some((id) => /\bis the largest\b/i.test(STARS[id].fact)));
everyStar("a link keeps them as they are", (id) => {
  const [body] = decodeBodies(encodeBodies([{ ...addBody([], ready(id), { x: 0, y: 0 }, { x: 0, y: 0 })[0] }]));
  return isToday(id, body.object) && body.name === STARS[id].name;
});
// One step of the age slider, one of the mass slider, and an age far away: from then on it is a star of our model, and says so.
const moves = (object) => [setSlider(object, "life", object.life + 0.001), setSlider(object, "life", 0.4), setSlider(object, "life", 0.97), setSlider(object, "mass", sliders(object).mass.fraction - 0.001)];
everyStar("with another age or mass they are stars of our model and say so, without the papers", (id) => moves(ready(id)).every((object) => {
  const [view, model] = [describe(object), describe(createObject("star", { mass: object.mass, life: object.life }))];
  return view.strayed && !view.published && view.label === `${model.label}, our model` && view.radius === model.radius && view.temperature === model.temperature && view.mass === model.mass && view.fact === model.fact && !view.source.length && view.ageText === model.ageText;
}));
everyStar("As published brings all of it back, from our model and from separate sliders", (id) => asPublished(ready(id)) === null && [...moves(ready(id)).slice(0, 3), setSlider(separate(ready(id)), "temperature", 0.9)].every((object) => isToday(id, asPublished(object))));
everyStar("a value set by hand ends the published star, whichever it is", (id) => ["mass", "size", "temperature"].every((name) => {
  const view = describe(setSlider(separate(ready(id)), name, 0.5));
  return view.strayed && !view.published && !view.source.length;
}));
everyStar("separating the sliders alone changes nothing", (id) => isToday(id, separate(ready(id))) && isToday(id, link(separate(ready(id)))));
check("other objects have nothing to bring back", ["sun", "the-sun", "earth", "ton-618"].every((id) => asPublished(ready(id)) === null) && asPublished(star(17, 0.846)) === null);
const [meal] = setObject([{ id: "a", mass: 1, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } }], "a", withMass(ready("vega"), ready("vega").mass * (1 + 1e-6)));
check("a swallowed comet leaves a star as published, and its mass is counted", describe(meal.object).published && near(meal.mass, 2.15 * (1 + 1e-6), 1e-9));
check("Sirius A in its own scene is as published", isToday("sirius-a", getScene("sirius").bodies[0].object));
check("Vega and Betelgeuse turn in their published time", describe(ready("vega")).details.some(([title, value]) => title === "One turn" && value === "17 hours") && describe(ready("betelgeuse")).details.some(([title, value]) => title === "One turn" && value === "36 years"));
const lists = [SOLAR_SYSTEM, STARS, BLACK_HOLES, GALAXIES].flatMap(Object.keys);
check("no two known objects share an id", new Set(lists).size === lists.length, lists.length);
check("a known body with another name or kind is refused", ["rocky,1e-6,,288,,constructor", "star,1,,,0.4,earth"].every((tail) => decodeBodies(`1,0,0,0,0,${tail}`) === null));
check("links keep objects", opened.every((body) => body) && opened.every((body, i) => near(body.mass, all[i].mass, 1e-9) && body.name === all[i].name && body.color === all[i].color));
for (const tail of ["constructor,1,,,", "star,x,,,", "star,,,,", "star,1,,", "star,1,,,1e999"]) {
  check(`rejects bad object "${tail}"`, decodeBodies(`1,0,0,0,0,${tail}`) === null);
}
check("values out of range are clamped", decodeBodies("1,0,0,0,0,star,1e30,,,7")[0].object.mass === KINDS.star.mass[1]);

// Every slider that can be moved must change the drawing: its size, color, shape or brightness.
// Neutron stars keep their size at any mass; it acts through gravity only.
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const looksDifferent = (a, b) => Math.abs(a.drawn / b.drawn - 1) > 0.08 || a.glyph !== b.glyph || Math.abs(a.progress - b.progress) > 0.2
  || Math.hypot(...channels(a.color).map((value, i) => value - channels(b.color)[i])) > 40;
const unseen = PALETTE.flatMap(({ id, object }) => Object.entries(sliders(object)).filter(([, item]) => item.enabled).map(([name]) => [id, name]))
  .filter(([id, name]) => {
    const { object } = PALETTE.find((item) => item.id === id);
    return !looksDifferent(describe(setSlider(object, name, 0.02)), describe(setSlider(object, name, 0.98)));
  }).map((item) => item.join(" "));
check("every slider changes the drawing", unseen.join() === "neutron mass,pulsar mass,magnetar mass", unseen.join(", "));
check("everything in the palette has an age, except dark matter", PALETTE.every(({ object }) => object.kind === "halo" || sliders(object).life.enabled));
const quasarAt = (years) => describe(setSlider(createObject("quasar", { mass: 1e9 }), "life", Math.log(years / 1e6) / Math.log(1.38e10 / 1e6)));
check("a quasar grows 2.7 times in 45 million years, then fades to a quiet hole", near(quasarAt(9e7).mass / quasarAt(4.5e7).mass, Math.E, 0.01)
  && quasarAt(1.2e8).label === "Fading quasar" && quasarAt(1e9).glyph === "black-hole" && near(quasarAt(1e9).mass, 1e9, 1e-9));
check("bigger objects are drawn bigger", ["comet", "rocky", "ice", "gas", "sun"].map((id) => describe(PALETTE.find((item) => item.id === id).object).drawn).every((size, i, list) => i === 0 || size > list[i - 1]));

// Giants: the slower clock must not change a path, and a system must stay stable around one.
const giant = (mass) => createObject("supermassive", { mass });
const turn = (mass) => {
  const pace = paceOf([{ mass }], 1);
  let bodies = [{ id: "g", mass, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } }, { id: "p", mass: 1e-6, position: { x: 1, y: 0 }, velocity: { x: 0, y: 0.8 * Math.sqrt(mass) } }];
  const steps = Math.round(2 / (0.001 * pace * Math.sqrt(mass)));
  for (let i = 0; i < steps; i += 1) bodies = integrateStep(bodies, { dt: 2 / Math.sqrt(mass) / steps }).bodies;
  return bodies[1].position;
};
const [light, heavy] = [turn(1), turn(4e9)];
check("a slower clock keeps the path around a giant", Math.hypot(light.x - heavy.x, light.y - heavy.y) < 1e-3, Math.hypot(light.x - heavy.x, light.y - heavy.y).toExponential(1));
for (const mass of [1e5, 1e9, 5e10]) {
  let { bodies } = roundOrbits(addBody(getPreset("normalized-educational-nbody").bodies, giant(mass), { x: 1.4, y: 0.6 }));
  const dt = 0.001 * paceOf(bodies);
  const energy = computeTotalEnergy(bodies);
  let drift = 0;
  let [near0, far0] = [Infinity, 0];
  for (let i = 0; i < 12000; i += 1) {
    bodies = integrateStep(bodies, { dt }).bodies;
    if (i % 20) continue;
    drift = Math.max(drift, Math.abs(computeTotalEnergy(bodies) / energy - 1));
    const hole = bodies.at(-1).position;
    for (const { position } of bodies.slice(0, -1)) {
      const away = Math.hypot(position.x - hole.x, position.y - hole.y);
      [near0, far0] = [Math.min(near0, away), Math.max(far0, away)];
    }
  }
  check(`${mass.toExponential(0)} Suns among the planets: all circle it, energy holds`, near0 > 0.3 && far0 < 6 && drift < 1e-3, `${near0.toFixed(2)} to ${far0.toFixed(2)}, drift ${drift.toExponential(1)}`);
}

// A heavy newcomer: nothing flies off with it, and planets keep going around something.
const sunny = getScene("solar-system");
const speedOf = (bodies) => ["x", "y"].map((axis) => bodies.reduce((sum, body) => sum + body.mass * body.velocity[axis], 0) / bodies.reduce((sum, body) => sum + body.mass, 0));
const pickObject = (id) => PALETTE.find((item) => item.id === id).object;
for (const [id, place] of [["black-hole", { x: 5, y: 3 }], ["blue-star", { x: 5, y: 3 }], ["supermassive", { x: 5, y: 3 }], ["black-hole", { x: 2, y: 1 }], ["blue-star", { x: 2, y: 1 }]]) { // before D-v3-058: 7 and 5 for the last two
  const joined = addBody(sunny.bodies, pickObject(id), place);
  check(`${id} at ${place.x}, ${place.y}: a tap changes no speed of the others`, joined.slice(0, -1).every((body, i) => body === sunny.bodies[i]));
  let { bodies } = roundOrbits(joined);
  const [now, before] = [speedOf(bodies), speedOf(sunny.bodies)];
  check(`${id} at ${place.x}, ${place.y}: the system stays where it is`, Math.hypot(now[0] - before[0], now[1] - before[1]) < 1e-9);
  const dt = APP_CONFIG.physics.timeStep * paceOf(bodies, 50);
  for (let i = 0; i < 12000; i += 1) bodies = integrateStep(bodies, { dt }).bodies;
  const heavy = bodies.at(-1);
  const kept = bodies.slice(0, -1).filter((body) => Math.hypot(body.position.x - heavy.position.x, body.position.y - heavy.position.y) < 14).length;
  check(`${id} at ${place.x}, ${place.y}: at least nine of twelve stay with it`, kept >= 9, `${kept}`);
}
check("a light newcomer changes nothing for the others", addBody(sunny.bodies, pickObject("gas"), { x: 3, y: 0 }).slice(0, -1).every((body, i) => body === sunny.bodies[i]));
check("a thrown black hole changes no speeds", addBody(sunny.bodies, pickObject("black-hole"), { x: 3, y: 0 }, { x: 1, y: 0 }).slice(0, -1).every((body, i) => body === sunny.bodies[i]));

// A system that lost its star: planets fly apart, and a new body must not fly along (before D-v3-073 it did, at 0.5 on average).
const against = (body, bodies) => { const [x, y] = speedOf(bodies); return Math.hypot(body.velocity.x - x, body.velocity.y - y); };
for (const id of ["solar-system", "inner-planets"]) {
  let orphans = getScene(id).bodies.filter((body) => body.mass < 0.01);
  for (let i = 0; i < 3000; i += 1) orphans = integrateStep(orphans).bodies;
  const places = orphans.flatMap(({ position: { x, y } }) => [{ x: x + 0.3, y }, { x, y: y - 1 }]);
  const put = places.map((place) => placeBody({ bodies: orphans }, pickObject("mars"), place));
  const fastest = Math.max(...put.map(({ bodies }) => against(bodies.at(-1), orphans)));
  const flying = orphans.reduce((sum, body) => sum + against(body, orphans), 0) / orphans.length;
  check(`${id} without its star: a new body does not fly along`, fastest < 0.1 * flying && put.every(({ adrift }) => adrift), `${fastest.toFixed(3)} at most, the old ones ${flying.toFixed(2)}`);
  const moved = moveBody(orphans, orphans[0].id, places[1]).find((body) => body.id === orphans[0].id);
  check(`${id} without its star: a planet put elsewhere stops flying`, against(moved, orphans) < 0.1 * flying);
  const { bodies: mixed, adrift } = placeBody({ bodies: orphans }, pickObject("the-sun"), { x: 0, y: 0 });
  const { bodies: held } = roundOrbits(mixed);
  const total = held.at(-1);
  check(`${id} without its star: a new Sun and Round orbits hold every planet again`, !adrift && held.slice(0, -1).every((body) => 0.5 * ((body.velocity.x - total.velocity.x) ** 2 + (body.velocity.y - total.velocity.y) ** 2) < total.mass / Math.hypot(body.position.x - total.position.x, body.position.y - total.position.y)));
}
const pull = (body, host) => 0.5 * ((body.velocity.x - host.velocity.x) ** 2 + (body.velocity.y - host.velocity.y) ** 2) * Math.hypot(body.position.x - host.position.x, body.position.y - host.position.y) / host.mass;
const [sunHere, jupiterHere] = ["Sun", "Jupiter"].map((name) => sunny.bodies.find((body) => body.name === name));
const around = (host, far) => addBody(sunny.bodies, pickObject("moon"), { x: host.position.x + far, y: host.position.y }).at(-1);
check("in a whole system a new body circles the Sun, or a planet right next to it", near(pull(around(sunHere, 2), sunHere), 0.5, 0.01) && near(pull(around(jupiterHere, 0.02), jupiterHere), 0.5, 0.01));
const hill = Math.hypot(jupiterHere.position.x - sunHere.position.x, jupiterHere.position.y - sunHere.position.y) * Math.cbrt(jupiterHere.mass / (3 * sunHere.mass));
const kept = [0, 1, 2, 3].every((turn) => {
  const [dx, dy] = [Math.cos(turn * Math.PI / 2), Math.sin(turn * Math.PI / 2)].map((share) => 0.34 * hill * share);
  let trio = addBody([sunHere, jupiterHere], pickObject("moon"), { x: jupiterHere.position.x + dx, y: jupiterHere.position.y + dy });
  for (let i = 0; i < 70000; i += 1) trio = integrateStep(trio, APP_CONFIG.physics).bodies;
  return Math.hypot(trio[2].position.x - trio[1].position.x, trio[2].position.y - trio[1].position.y) < hill;
});
check("Jupiter keeps a new moon for years, and a body too far from it circles the Sun", kept && near(pull(around(sunHere, 2), sunHere), 0.5, 0.01) && near(pull(around(jupiterHere, 0.4 * hill), sunHere), 0.5, 0.01));
const fleeing = [{ id: "s", mass: 1, position: { x: 0, y: 0 }, velocity: { x: 3, y: 0 } }, { id: "t", mass: 1, position: { x: 40, y: 0 }, velocity: { x: -3, y: 0 } }];
check("a star on its way out still takes a planet that is close", near(pull(addBody(fleeing, pickObject("mars"), { x: 0, y: 1 }).at(-1), fleeing[0]), 0.5, 0.01));
const pairOfSuns = [-0.5, 0.5].map((x) => ({ id: `p${x}`, mass: 1, position: { x, y: 0 }, velocity: { x: 0, y: Math.sign(x) * Math.sqrt(0.5) } }));
const both = { mass: 2, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } };
check("far from a pair of stars a planet circles both", near(pull(addBody(pairOfSuns, pickObject("mars"), { x: 4, y: 0 }).at(-1), both), 0.5, 0.01));
const third = placeBody({ bodies: pairOfSuns }, pickObject("the-sun"), { x: 4, y: 0 });
check("a third star brings a warning, a second one does not", third.crowded && !placeBody({ bodies: sunny.bodies }, pickObject("the-sun"), { x: 4, y: 0 }).crowded);

// Round orbits, from inside out.
const wander = (bodies, center, id, steps) => {
  const of = (list, name) => list.find((body) => body.id === name).position;
  const start = Math.hypot(of(bodies, id).x - of(bodies, center).x, of(bodies, id).y - of(bodies, center).y);
  let [now, worst] = [bodies, 0];
  for (let i = 0; i < steps; i += 1) {
    now = integrateStep(now).bodies;
    worst = Math.max(worst, Math.abs(Math.hypot(of(now, id).x - of(now, center).x, of(now, id).y - of(now, center).y) / start - 1));
  }
  return worst;
};
const still = (id, mass, x, y = 0) => ({ id, mass, position: { x, y }, velocity: { x: 0.2, y: 0.1 } });
const twoSuns = roundOrbits([still("a", 1, 0), still("b", 1, 1)]).bodies;
check("two suns at rest circle each other, and their middle moves on as before", wander(twoSuns, "a", "b", 9000) < 1e-3 && near(speedOf(twoSuns)[0], 0.2, 1e-9) && near(speedOf(twoSuns)[1], 0.1, 1e-9), wander(twoSuns, "a", "b", 9000).toExponential(1));
const nested = roundOrbits([still("a", 1, 0), still("p", 1e-6, 0.3), still("b", 0.3, 4), still("q", 1e-6, 4.2), still("far", 1e-6, -14)]).bodies;
check("planets keep to their own star of a wide pair, and a far one circles both", ["p", "q"].every((id, i) => wander(nested, ["a", "b"][i], id, 12000) < 0.05) && wander(nested, "a", "far", 60000) < 0.25, [["a", "p"], ["b", "q"], ["a", "far"]].map(([a, b]) => wander(nested, a, b, 12000).toFixed(3)).join(", "));
const again = roundOrbits(sunny.bodies).bodies;
check("Round orbits moves nothing, and a second press changes nothing", again.every((body, i) => body.position === sunny.bodies[i].position) && roundOrbits(again).bodies.every((body, i) => Math.hypot(body.velocity.x - again[i].velocity.x, body.velocity.y - again[i].velocity.y) < 1e-9));
const mirrored = sunny.bodies.map((body) => ({ ...body, velocity: { x: -body.velocity.x, y: -body.velocity.y } }));
const spins = (bodies) => bodies.slice(1).map(({ position, velocity }) => Math.sign((position.x - bodies[0].position.x) * (velocity.y - bodies[0].velocity.y) - (position.y - bodies[0].position.y) * (velocity.x - bodies[0].velocity.x)));
check("everything goes on turning the way it did", new Set(spins(again)).size === 1 && spins(roundOrbits(mirrored).bodies).every((spin) => spin === -spins(again)[0]));
check("a lone body and galaxies get no round orbits", !canRound([sunHere]) && !canRound(getScene("andromeda-meets").bodies) && roundOrbits([sunHere]) === null);
const dust = roundOrbits([sunHere, jupiterHere]).settle({ points: [{ x: sunHere.position.x + 0.5, y: sunHere.position.y, vx: 9, vy: 9 }] }).points[0];
check("dust circles too", near(pull({ position: dust, velocity: { x: dust.vx, y: dust.vy } }, roundOrbits([sunHere, jupiterHere]).bodies[0]), 0.5, 0.01));
const outside = roundOrbits([still("a", 1, 0), still("b", 0.3, 1)]).settle({ points: [{ x: 5, y: 0, vx: 0, vy: 0 }] }).points[0];
const middleOfTwo = { mass: 1.3, position: { x: 0.3 / 1.3, y: 0 }, velocity: { x: 0.2, y: 0.1 } };
check("dust outside a planet circles the star and the planet together", near(pull({ position: outside, velocity: { x: outside.vx, y: outside.vy } }, middleOfTwo), 0.5, 0.001));
const newcomers = [0.09, 0.1].map((mass) => placeBody({ bodies: [still("a", 1, 0)] }, mass, { x: 2, y: 0 }));
check("from a tenth of the mass of its host a new body starts at rest, a lighter one circles", !newcomers[0].heavy && newcomers[1].heavy
  && near(pull(newcomers[0].bodies[1], newcomers[0].bodies[0]), 0.5 * 1.09, 0.001) && near(newcomers[1].bodies[1].velocity.x, 0.2, 1e-9) && near(newcomers[1].bodies[1].velocity.y, 0.1, 1e-9), newcomers.map(({ bodies }) => pull(bodies[1], bodies[0]).toFixed(3)).join(", "));
const besideTwo = placeBody({ bodies: pairOfSuns }, 0.15, { x: 10, y: 0 });
check("far from two stars both are the host, for the weight and for the orbit", !besideTwo.heavy && placeBody({ bodies: pairOfSuns }, 0.2, { x: 10, y: 0 }).heavy && near(pull(besideTwo.bodies[2], both), 0.5 * 2.15 / 2, 0.001));
const doubled = copyBody({ bodies: sunny.bodies }, sunHere.id, 0.3);
check("a copy of the Sun circles the Sun and leaves the planets their speeds", doubled.pair && sunny.bodies.every((body, i) => body === sunHere || body === doubled.bodies[i]) && near(speedOf(doubled.bodies.filter(({ mass }) => mass > 0.5))[0], sunHere.velocity.x, 1e-9));

// Gas thrown off by a dying star.
const shellAt = (mass, life) => describe(createObject("star", { mass, life })).shell ?? null;
for (const [mass, glyph] of [[1, "nebula"], [12, "supernova"], [40, "supernova"]]) {
  const [first, later] = [shellAt(mass, LIFE.death + 0.001), shellAt(mass, LIFE.death + 0.008)];
  check(`the gas a star of ${mass} Suns threw off fades slowly`, first?.glyph === glyph && first.left > 0.9 && later.left < first.left && later.left > 0);
  check(`long after the death of a star of ${mass} Suns its gas is gone`, shellAt(mass, 0.98) === null);
}
check("a star too light to throw off gas leaves none, and a pulsar added by hand has none", !shellAt(0.2, LIFE.death + 0.001) && !describe(createObject("pulsar", { life: 0 })).shell);
const dying = setObject([{ id: "a", mass: 12, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } }], "a", createObject("star", { mass: 12, life: LIFE.death + 0.001 }));
check("gas on the map goes away when the star is made young again", dying[0].shell && !setObject(dying, "a", createObject("star", { mass: 12, life: 0.5 }))[0].shell);

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
