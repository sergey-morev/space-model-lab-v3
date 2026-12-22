// Headless check of the object catalogue and star lives. Run: node src/dev/object-check.js
import { readFileSync } from "node:fs";
import { integrateStep } from "../physics/integrator.js";
import { AGING } from "../objects/aging.js";
import { FACTS } from "../objects/facts.js";
import { KINDS, PALETTE, createObject, describe, inferObject, setSlider, sliders } from "../objects/catalog.js";
import { mainSequenceYears, starAt, whiteDwarfRadius } from "../objects/stellar.js";
import { GLYPHS } from "../render/glyphs.js";
import { addBody, decodeBodies, encodeBodies, setObject } from "../simulation/edit.js";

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
const options = [...markup.matchAll(/<option value="([^"]+)">([^<]+)</g)].map(([, id, name]) => `${id}:${name}`);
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
check("everything that ages cools, never grows and keeps its mass", PALETTE.filter(({ object }) => AGING[object.kind]).every(({ object }) =>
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

const hole = addBody([{ id: "s", mass: 1, position: { x: 0, y: 0 }, velocity: { x: 0.2, y: 0 } }], createObject("black-hole", { mass: 10 }), { x: 1, y: 0 });
check("a star and a heavier black hole circle each other", near(reach(hole), 1, 0.01), reach(hole).toFixed(4));

const all = PALETTE.reduce((bodies, item, i) => addBody(bodies, item.object, { x: i, y: 1 }, { x: 0, y: 0 }), []);
const opened = decodeBodies(encodeBodies(all));
check("links keep objects", opened?.every((body, i) => near(body.mass, all[i].mass, 1e-9) && body.name === all[i].name && body.color === all[i].color));
for (const tail of ["constructor,1,,,", "star,x,,,", "star,,,,", "star,1,,", "star,1,,,1e999"]) {
  check(`rejects bad object "${tail}"`, decodeBodies(`1,0,0,0,0,${tail}`) === null);
}
check("values out of range are clamped", decodeBodies("1,0,0,0,0,star,1e30,,,7")[0].object.mass === KINDS.star.mass[1]);

for (const { name, pass, detail } of results) console.log(`${pass ? "PASS" : "FAIL"}: ${name} ${detail}`);
if (results.some(({ pass }) => !pass)) process.exitCode = 1;
