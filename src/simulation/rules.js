import { NEBULAE } from "./nebulae.js";
import { calmMassOf } from "./pace.js";
import { daysPerUnit } from "./real-systems.js";
import { dressAll } from "./edit.js";
import { warmPlanets } from "./starlight.js";
import { NEAR_TIDES, createTides } from "./tides.js";
import { createWaves } from "./waves.js";

// One rule book for all scenes. What a body looks like and what happens to it is the same everywhere.
// A scene may be left out of a rule only with a reason here; parity-check.js tries every rule in every scene.
export const EXCEPTIONS = Object.freeze({
  // Planets take their temperature from the stars around them.
  light: (scene) => (scene?.still ? "objects side by side have no distances" : scene?.nebula ? "one star and a cloud, no planets" : null),
  // Bodies are torn apart near black holes and neutron stars, and compact ones merge when they touch.
  tearing: (scene) => (scene?.still ? "nothing moves" : scene?.nebula ? "nothing moves" : scene?.waves ? "a map of a few hundred kilometers has its own rule for mergers" : null)
});

// Special rules of a scene, for the simulation state. Works without a scene, for shared links.
export function rulesOf(scene) {
  return {
    nebula: scene?.nebula ?? null,
    daysPerUnit: scene?.nebula ? NEBULAE[scene.nebula].yearsPerUnit * 365.25 : scene?.au ? daysPerUnit(scene.au) : null,
    waves: scene?.waves ? createWaves(scene.waves) : null,
    lightAu: EXCEPTIONS.light(scene) ? null : scene?.au ?? 1, // in invented scenes one unit counts as 1 AU
    nearTides: EXCEPTIONS.tearing(scene) ? null : scene?.tides ?? NEAR_TIDES,
    calm: calmMassOf(scene?.bodies), still: Boolean(scene?.still),
    rules: scene?.waves || scene?.tides || scene?.au ? scene.id : null
  };
}

// Any list of bodies as it enters the simulation: known objects, warmed by their stars.
export const prepare = (bodies, { lightAu }) => warmPlanets(dressAll(bodies), lightAu);

// The twin compares two runs body by body, so nothing may disappear from it.
export const tidesFor = ({ nearTides }, twin) => (nearTides && !twin ? createTides(nearTides) : null);
