import { FACTS } from "../objects/facts.js";
import { BLACK_HOLES } from "../objects/black-holes.js";
import { GALAXIES } from "../objects/galaxies.js";
import { SOLAR_SYSTEM } from "../objects/solar-system.js";
import { STARS } from "../objects/stars.js";
import { AGING } from "../objects/aging.js";
import { SCIENCE, SOURCES } from "../objects/science.js";
import { PALETTE, asPublished, describe, sliders } from "../objects/catalog.js";
import { isLit, placeOf } from "../simulation/starlight.js";
import { drawGlyph } from "../render/glyphs.js";
import { showSources } from "./source-links.js";

const SLIDERS = ["mass", "size", "temperature", "life"];
const RESOLUTION = 1000;
const GUIDE = [
  ["Small bodies", ["asteroid", "comet"]],
  ["Planets", ["rocky", "ice", "gas"]],
  ["Between planets and stars", ["brown"]],
  ["Life of a star", ["cloud", "protostar", "main", "red-giant", "red-supergiant", "blue-supergiant", "blue-dwarf", "nebula", "fading", "supernova"]],
  ["What stars leave behind", ["white-dwarf", "neutron", "pulsar", "magnetar", "black-hole"]],
  ["Galaxy cores", ["supermassive", "quasar", "galaxy", "halo"]]
];
const GUIDE_NAMES = {
  asteroid: "Asteroid", comet: "Comet", rocky: "Rocky planet", ice: "Ice giant", gas: "Gas giant", brown: "Brown dwarf", cloud: "Gas cloud", protostar: "Protostar",
  main: "Star in its prime", "red-giant": "Red giant", "red-supergiant": "Red supergiant", "blue-supergiant": "Blue supergiant",
  "blue-dwarf": "Blue dwarf (predicted)", nebula: "Planetary nebula", fading: "Fading small star", supernova: "Supernova",
  "white-dwarf": "White dwarf", neutron: "Neutron star", pulsar: "Pulsar", magnetar: "Magnetar", "black-hole": "Black hole", supermassive: "Giant black hole", quasar: "Quasar", galaxy: "Galaxy", halo: "Invisible mass of a cluster"
};

const VERDICTS = {
  dark: "No star nearby: only its own heat is left.",
  harsh: "It is lit mostly by X-rays or ultraviolet light, which is no place for life.",
  hot: "Too close for liquid water: oceans would boil away.",
  cold: "Too far for liquid water: everything freezes."
};

function cometNote(object, light) {
  const share = Number(light.flux.toPrecision(2)).toLocaleString("en-US");
  const { progress } = describe(object);
  return `Starlight: ${share} times what Earth gets. ${progress === 0 ? "Deep frozen: no tail so far from a star." : progress < 0.35 ? "Its ice is waking up." : "Ice turns into gas and feeds the tails."} Age only darkens the surface.`;
}

function lightNote(object, light) {
  if (object.kind === "comet") return cometNote(object, light);
  if (object.kind === "asteroid") return `Starlight: ${Number(light.flux.toPrecision(2)).toLocaleString("en-US")} times what Earth gets. It has no air and no ice to lose, so light alone sets its temperature. Age only darkens the surface.`;
  const place = placeOf(light);
  const verdict = VERDICTS[place] ?? (object.kind !== "rocky" ? "In the habitable zone: a large moon here could have liquid water."
    : describe(object).temperature > 400 ? "In the habitable zone, but the young planet is still hot from its birth."
      : "In the habitable zone: with the right air, water could be liquid.");
  const share = place === "dark" ? "" : `Starlight: ${Number(light.flux.toPrecision(2)).toLocaleString("en-US")} times what Earth gets. `;
  return `${share}${verdict} Move the planet to change its temperature.${object.kind === "rocky" ? " Air like Earth's is assumed." : ""}`;
}

function noteFor(object, rows, light, waiting) {
  if (object.own) return "Each slider moves on its own, so this object may not exist in nature. Press Linked to tie them together again: mass and age stay, and physics sets the rest.";
  const { published, strayed, name } = describe(object);
  const { born, between } = published ? STARS[object.named] : {};
  if (published) return `Published: ${born ? "temperature and the angle it fills on the sky. The size is our calculation from this angle and the newest distance, and the mass is our estimate" : between ? `size, temperature and a mass of ${between} Suns. We use the middle of that range` : "mass, size and temperature"}, see the papers below. We calculated the brightness from size and temperature. Where it says our model, this page computed it. Move age or mass, and the whole star becomes one of our model.`;
  if (strayed && object.kind !== "star") return `Not ${name} as published any more: its mass or its brightness was changed, and its size follows from its mass. Press As published to bring back the real one.`;
  if (strayed) return `Not ${name} as published any more: size, temperature and brightness now come from our model, for this mass and age. Press As published to bring back the star of today.`;
  if (isLit(object) && waiting) return "Once placed, it takes the temperature that the stars around it give.";
  if (isLit(object) && light) return lightNote(object, light);
  if (object.kind === "galaxy") return "Only the visible part: with dark matter it weighs several times more. A new mass or size sets its stars up again. Age is that of most of its stars: young ones are blue, old ones yellow. ly: light-years.";
  if (object.kind === "halo") return "Dark matter and hot gas together. Galaxies pull it back, but hardly move it. As far as we know, dark matter does not age.";
  if (object.kind === "comet") return "Temperature decides how much ice turns into gas, and so how long the tails are. Age only darkens the surface.";
  if (object.kind === "black-hole" || object.kind === "supermassive") return "Mass alone sets the size. The hole itself does not age, but its disc fades when no new gas arrives. How fast depends on the surroundings; the pace here is made up, and so is its age.";
  if (object.kind === "quasar") return "Mass sets the size and the temperature of the disc. With age it first grows, then runs out of gas and fades. Around giants the clock of the sandbox runs slower, or everything would move too fast to see.";
  if (AGING[object.kind]?.lit) return "Born hot, it cools with age until starlight sets the temperature. Its mass hardly changes.";
  if (AGING[object.kind]) return "It only cools, so age and temperature move together. Its mass stays the same.";
  if (!rows.mass.enabled) return "The star has lost most of its mass. Move the age back to change it.";
  return rows.size.enabled
    ? "In its prime, a star's mass sets its size and temperature, so these three sliders move together. Heavy stars slowly lose mass to their own wind."
    : "At this stage mass and age decide the size and temperature. Giants blow away much of their gas.";
}

// Shows the selected body, or the object about to be added, and its sliders and facts.
export function initObjectPanel({ document, onPick, onSlide, onLink, onPublished, onPlayLife }) {
  const element = (id) => document.getElementById(id);
  const text = (id, value) => {
    if (element(id).textContent !== value) element(id).textContent = value;
  };
  const scales = Object.fromEntries(SLIDERS.map((name) => {
    const scale = document.createElement("span");
    scale.className = "slider-ends";
    scale.append(document.createElement("span"), document.createElement("span"));
    element(`object-${name}-row`).append(scale);
    return [name, scale];
  }));
  let sliding = null;
  let shown = null;
  let lockedBefore = false;

  const picker = element("object-kind");
  picker.addEventListener("change", () => onPick(PALETTE.find((item) => item.id === picker.value)));
  for (const name of SLIDERS) {
    const input = element(`object-${name}`);
    input.addEventListener("input", () => {
      sliding = name;
      onSlide(name, Number(input.value) / RESOLUTION);
    });
    input.addEventListener("change", () => {
      sliding = null;
      shown = null;
    });
  }
  element("play-life").addEventListener("click", onPlayLife);
  element("link-sliders").addEventListener("click", onLink);
  element("as-published").addEventListener("click", onPublished);

  const objects = GUIDE.map(([heading, names]) => [heading, names.map((name) => [GUIDE_NAMES[name], FACTS[name], SOURCES[name]])]);
  const known = (heading, list) => [heading, Object.values(list).map(({ name, fact, source }) => [name, fact, source])];
  for (const [heading, entries] of [known("Solar System", SOLAR_SYSTEM), ...objects, known("Famous stars", STARS), known("Famous black holes", BLACK_HOLES), known("Kinds of galaxies and famous ones", GALAXIES), ...SCIENCE]) {
    const title = document.createElement("h3");
    title.textContent = heading;
    element("field-guide").append(title);
    for (const [name, about, source] of entries) {
      const entry = document.createElement("details");
      const summary = document.createElement("summary");
      const fact = document.createElement("p");
      summary.textContent = name;
      fact.textContent = about;
      entry.append(summary, fact);
      if (source) {
        const more = document.createElement("p");
        more.className = "scene-source";
        showSources(more, source);
        entry.append(more);
      }
      element("field-guide").append(entry);
    }
  }

  // The list offers only what fits the map: invisible mass and galaxies in clusters, galaxies among galaxies, the rest elsewhere.
  const lists = [...picker.children];
  let offered = null;
  function offer({ galaxies, clusters }) {
    const now = clusters ? "halo" : galaxies ? "milky-way" : "rocky";
    if (now === offered) return;
    offered = now;
    picker.replaceChildren(...lists.filter(({ label }) => (label === "Clusters" ? clusters : (label === "Galaxies") === galaxies)));
    picker.value = now;
    onPick(PALETTE.find((item) => item.id === picker.value), true);
  }

  function drawPreview(view, time) {
    const canvas = element("object-preview");
    const ratio = window.devicePixelRatio || 1;
    const size = Math.round((canvas.clientWidth || 96) * ratio);
    if (canvas.width !== size) canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, size, size);
    const scale = { supernova: 0.45, nebula: 0.6, protostar: 1.3, comet: 0.5, "black-hole": 0.85, quasar: 0.85, ringed: 0.95 }[view.glyph] ?? 1.25;
    drawGlyph(context, view.glyph, {
      x: size / 2, y: size / 2, r: view.drawn * scale * ratio, ratio: scale * ratio, color: view.color, progress: view.progress, time
    });
  }

  function update({ object, light, waiting, title, placed, playing, time }) {
    const view = describe(object);
    drawPreview(view, time);
    text("object-title", title);
    text("object-state", placed ? "selected" : "next to add");
    text("play-life", playing ? "Stop" : "Play its life");
    element("play-life").setAttribute("aria-pressed", String(playing));
    // Where stars shine, they set the temperature of a planet, not the slider.
    const locked = Boolean(light || waiting) && isLit(object) && !object.own;
    element("link-sliders").setAttribute("aria-pressed", String(!object.own));
    element("link-sliders").title = object.own ? "Each slider moves on its own. Press to link them" : "Sliders move together, as physics ties them. Press to separate them";
    if (shown === object && lockedBefore === locked) return;
    shown = object;
    lockedBefore = locked;

    const rows = sliders(object);
    for (const name of SLIDERS) {
      const row = rows[name];
      const input = element(`object-${name}`);
      input.disabled = !row.enabled || (locked && name === "temperature");
      input.hidden = !row.enabled && row.fraction === 0;
      if (sliding !== name) input.value = String(Math.round(row.fraction * RESOLUTION));
      input.setAttribute("aria-valuetext", row.text);
      text(`object-${name}-value`, row.text);
      scales[name].hidden = input.hidden;
      [...scales[name].children].forEach((end, i) => { end.textContent = row.ends[i] ?? ""; });
    }
    element("object-life-row").hidden = element("play-life").hidden = !rows.life.enabled;
    element("object-temperature-row").hidden = rows.temperature.text === "n/a" && !rows.temperature.ends.length;
    element("as-published").hidden = !asPublished(object);
    text("object-label", view.label);
    text("object-note", noteFor(object, rows, light, waiting));
    text("object-details", view.details.map(([name, value]) => `${name}: ${value}`).join(" · "));
    text("object-fact", view.fact);
    element("object-source").hidden = !view.source.length;
    showSources(element("object-source"), view.source);
  }

  return { offer, update };
}
