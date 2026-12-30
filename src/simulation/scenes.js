import { LENS_SCENES } from "./lens-scenes.js";
import { CLUSTER_SCENES } from "./cluster-scenes.js";
import { EVENTS } from "./events.js";
import { EXHIBITS } from "./exhibits.js";
import { GALAXY_SCENES } from "./galaxies.js";
import { NEBULA_SCENES } from "./nebulae.js";
import { PASSING_STAR, REAL_SYSTEMS, RETIRED } from "./real-systems.js";

const body = (id, name, mass, color, visualRadius, x, y, vx, vy) => ({
  id, name, role: "sandbox body", mass, color, visualRadius, position: { x, y }, velocity: { x: vx, y: vy }
});

const NOTE = "Normalized educational units only. A playground scene, not covered by the accepted baseline.";

const PLAYGROUND = [
  PASSING_STAR,
  {
    id: "chaos",
    twin: true,
    hint: "Rings show the same start with one body moved by 0.001. Watch them part ways.",
    about: "Two bodies circle each other forever, and one formula tells where they will be. For three there is no such formula, and a tiny difference at the start grows until nothing can be foretold. The rings and the bodies start almost in the same places. The masses and the start are invented.",
    source: ["Musielak and Quarles 2014, The three-body problem", "https://arxiv.org/abs/1508.02312"],
    note: NOTE,
    bodies: [
      body("a", "A", 1, "#ffd166", 10, 0.33, 0.92, -0.34, 0.34),
      body("b", "B", 1, "#8edbc8", 10, 1.1, 0.25, -0.4, -0.55),
      body("c", "C", 1, "#8fb7ff", 10, -1.43, -1.17, 0.74, 0.21)
    ]
  },
  {
    id: "figure-eight",
    hint: "Three equal masses share one curve. Nudge one of them.",
    about: "One of the rare orderly answers to the three-body problem: three equal masses chase each other along a figure eight. It was proved to exist in 2000. As far as we know, nobody has seen it in the sky. It forgives only the smallest changes: move one mass slider and watch it fall apart.",
    source: ["Chenciner and Montgomery 2000", "https://arxiv.org/abs/math/0011268"],
    note: NOTE,
    bodies: [
      body("a", "A", 1, "#ffd166", 10, 0.97000436, -0.24308753, 0.466203685, 0.43236573),
      body("b", "B", 1, "#8edbc8", 10, -0.97000436, 0.24308753, 0.466203685, 0.43236573),
      body("c", "C", 1, "#8fb7ff", 10, 0, 0, -0.93240737, -0.86473146)
    ]
  },
  { id: "empty", adding: true, hint: "Tap to place a body, drag to throw it.", note: NOTE, bodies: [] }
].map((scene) => Object.freeze({ ...scene, group: "play" }));

// One entry per scene of the list, in its order. Groups go from small to large, after the two places to try things out.
// The two accepted presets of presets.js are not in the list any more (D-v3-059); the headless checks still run them.
export { RETIRED };
export const GROUPS = Object.freeze(["play", "show", "planets", "stars", "events", "core", "light", "sky", "galaxies", "clusters"]);
export const SCENES = Object.freeze([...PLAYGROUND, ...EXHIBITS, ...REAL_SYSTEMS, ...EVENTS, ...LENS_SCENES, ...NEBULA_SCENES, ...GALAXY_SCENES, ...CLUSTER_SCENES]
  .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group)));

export function getScene(id) {
  return [...SCENES, ...RETIRED].find((scene) => scene.id === id) ?? SCENES[0];
}
