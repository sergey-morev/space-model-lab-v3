import { circularOrbitVelocity } from "./edit.js";
import { BASELINE_PRESET_ID, HIERARCHY_PRESET_ID, getPreset } from "./presets.js";
import { LENS_SCENES } from "./lens-scenes.js";
import { CLUSTER_SCENES } from "./cluster-scenes.js";
import { EVENTS } from "./events.js";
import { EXHIBITS } from "./exhibits.js";
import { GALAXY_SCENES } from "./galaxies.js";
import { NEBULA_SCENES } from "./nebulae.js";
import { REAL_SYSTEMS, inRestFrame } from "./real-systems.js";

const body = (id, name, mass, color, visualRadius, x, y, vx, vy) => ({
  id, name, role: "sandbox body", mass, color, visualRadius, position: { x, y }, velocity: { x: vx, y: vy }
});

function starWithPlanets(orbits) {
  const star = body("star", "Star", 1, "#ffd166", 12, 0, 0, 0, 0);
  return [star, ...orbits.map(([color, radius, angle], index) => {
    const position = { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
    const velocity = circularOrbitVelocity(star, position, 0.0005);
    return body(`planet-${index + 1}`, `Planet ${index + 1}`, 0.0005, color, 5, position.x, position.y, velocity.x, velocity.y);
  })];
}

const NOTE = "Normalized educational units only. A playground scene, not covered by the accepted baseline.";

const PLAYGROUND = [
  { id: BASELINE_PRESET_ID, hint: "Drag any body to a new place.", bodies: getPreset(BASELINE_PRESET_ID).bodies, note: getPreset(BASELINE_PRESET_ID).note },
  { id: HIERARCHY_PRESET_ID, hint: "Drag the Moon away from its planet and see who keeps it.", bodies: getPreset(HIERARCHY_PRESET_ID).bodies, note: getPreset(HIERARCHY_PRESET_ID).note },
  {
    id: "figure-eight",
    hint: "Three equal masses share one curve. Nudge one of them.",
    note: NOTE,
    bodies: [
      body("a", "A", 1, "#ffd166", 10, 0.97000436, -0.24308753, 0.466203685, 0.43236573),
      body("b", "B", 1, "#8edbc8", 10, -0.97000436, 0.24308753, 0.466203685, 0.43236573),
      body("c", "C", 1, "#8fb7ff", 10, 0, 0, -0.93240737, -0.86473146)
    ]
  },
  {
    id: "two-suns",
    hint: "The planet circles both suns. Drag it closer in.",
    note: NOTE,
    bodies: inRestFrame([
      body("sun-a", "Sun A", 0.5, "#ffd166", 11, 0.25, 0, 0, Math.SQRT1_2),
      body("sun-b", "Sun B", 0.5, "#ff9d8a", 11, -0.25, 0, 0, -Math.SQRT1_2),
      body("planet", "Planet", 0.0005, "#6fb7ff", 5, 1.6, 0, 0, 0.8)
    ])
  },
  {
    id: "intruder",
    hint: "A second star flies through a quiet planetary system.",
    note: NOTE,
    view: { x: 2.6, y: 1.6 },
    bodies: inRestFrame([
      ...starWithPlanets([["#b8b2a6", 0.4, 0.5], ["#d8b26e", 0.7, 2.4], ["#6fb7ff", 1, 4.4], ["#d3a6ff", 1.3, 5.6]]),
      body("intruder", "Intruder", 0.6, "#ff7b6b", 10, -3, 1.3, 1.1, -0.15)
    ])
  },
  {
    id: "chaos",
    twin: true,
    hint: "Rings show the same start with one body moved by 0.001. Watch them part ways.",
    note: NOTE,
    bodies: [
      body("a", "A", 1, "#ffd166", 10, 0.33, 0.92, -0.34, 0.34),
      body("b", "B", 1, "#8edbc8", 10, 1.1, 0.25, -0.4, -0.55),
      body("c", "C", 1, "#8fb7ff", 10, -1.43, -1.17, 0.74, 0.21)
    ]
  },
  { id: "empty", adding: true, hint: "Tap to place a body, drag to throw it.", note: NOTE, bodies: [] }
].map((scene) => Object.freeze({ ...scene, group: "play" }));

// One entry per tab, in tab order. The first two are the accepted presets, unchanged.
// Groups go from small to large, after the two places to try things out.
export const GROUPS = Object.freeze(["play", "show", "planets", "stars", "events", "core", "light", "sky", "galaxies", "clusters"]);
export const SCENES = Object.freeze([...PLAYGROUND, ...EXHIBITS, ...REAL_SYSTEMS, ...EVENTS, ...LENS_SCENES, ...NEBULA_SCENES, ...GALAXY_SCENES, ...CLUSTER_SCENES]
  .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group)));

export function getScene(id) {
  return SCENES.find((scene) => scene.id === id) ?? SCENES[0];
}
