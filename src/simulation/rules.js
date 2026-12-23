import { createRocks } from "./rocks.js";
import { createCrowd } from "./crowd.js";
import { createCluster } from "./clusters.js";
import { createLens } from "./lens.js";
import { NEBULAE } from "./nebulae.js";
import { calmMassOf } from "./pace.js";
import { daysPerUnit } from "./real-systems.js";
import { createDiscs } from "./discs.js";
import { dressAll } from "./edit.js";
import { warmPlanets } from "./starlight.js";
import { NEAR_TIDES, createTides } from "./tides.js";
import { createWaves } from "./waves.js";

// One rule book for all scenes. What a body looks like and what happens to it is the same everywhere.
// A scene may be left out of a rule only with a reason here; parity-check.js tries every rule in every scene.
export const EXCEPTIONS = Object.freeze({
  // Planets take their temperature from the stars around them.
  light: (scene) => (scene?.galaxies || scene?.clusters ? "one planet is far too small for this map" : scene?.still ? "objects side by side have no distances" : scene?.nebula ? "one star and a cloud, no planets" : scene?.sunlit ? "the Sun that lights it is far outside the map" : null),
  // Bodies are torn apart near black holes and neutron stars, and compact ones merge when they touch.
  tearing: (scene) => (scene?.lens?.sky === "galaxy" ? "a map thousands of light-years wide" : scene?.clusters ? "a map of whole galaxies" : scene?.galaxies ? "galaxies have their own rule: tides on their stars, and mergers" : scene?.still ? "nothing moves" : scene?.nebula ? "nothing moves" : scene?.waves ? "a map of a few hundred kilometers has its own rule for mergers" : null),
  // Galaxies can be added. The other way round, everything smaller than a galaxy is left out where galaxies are.
  galaxies: (scene) => (scene?.galaxies || scene?.clusters ? null : "a galaxy is millions of times larger than this map"),
  // Galaxies show their stars, slow each other down and merge.
  merging: (scene) => (scene?.clusters ? "galaxies in a cluster rush past each other too fast to merge, and their stars are too small to see" : scene?.still ? "nothing moves" : scene?.galaxies ? null : "no galaxies here"),
  // Invisible mass, hot gas and small galaxies.
  clusters: (scene) => (scene?.clusters ? null : "a cluster is far larger than this map"),
  // A swarm of faint old stars.
  crowd: (scene) => (scene?.crowd ? null : "the swarm belongs to the middle of our Galaxy, and the other scene there takes a close look at three stars"),
  // Asteroids, or the grains of a meteor stream.
  rocks: (scene) => (scene?.rocks ? null : scene?.id === "comets" || scene?.id === "inner-planets" ? "the belt would hide what this scene is about" : "no map of our Solar System"),
  // The stars of the backdrop bend around black holes.
  bending: (scene) => (scene?.lens ? "it has a sky of its own, bent by the formula in lens.js" : scene?.still ? "objects side by side, each in a frame" : scene?.nebula ? "no black holes, and the cloud fills the map" : scene?.galaxies || scene?.clusters ? "no black holes on this map" : null),
  // A far picture seen through a lens.
  lens: (scene) => (scene?.lens ? null : "a ring of true size needs something far behind the map")
});

// Special rules of a scene, for the simulation state. Works without a scene, for shared links.
export function rulesOf(scene) {
  return {
    nebula: scene?.nebula ?? null,
    daysPerUnit: scene?.nebula ? NEBULAE[scene.nebula].yearsPerUnit * 365.25 : scene?.au ? daysPerUnit(scene.au) : null,
    waves: scene?.waves ? createWaves(scene.waves) : null,
    lightAu: EXCEPTIONS.light(scene) ? null : scene?.au ?? 1, // in invented scenes one unit counts as 1 AU
    nearTides: EXCEPTIONS.tearing(scene) ? null : scene?.tides ?? NEAR_TIDES,
    galaxies: !EXCEPTIONS.galaxies(scene),
    clusters: !EXCEPTIONS.clusters(scene), merging: !EXCEPTIONS.merging(scene),
    heavy: scene?.clusters ? 1.4e15 : scene?.heavy ?? 0, // so a map runs at one speed, with its heavy center and without
    calm: scene?.galaxies || scene?.clusters ? 1 : scene?.calm ?? calmMassOf(scene?.bodies), still: Boolean(scene?.still),
    bending: !EXCEPTIONS.bending(scene), lens: EXCEPTIONS.lens(scene) ? null : createLens(scene.lens, scene.au),
    crowded: EXCEPTIONS.crowd(scene) ? null : scene.crowd, rocky: EXCEPTIONS.rocks(scene) ? null : { ...scene.rocks, au: scene.au }, quick: scene?.quick ?? 1, names: scene?.names ?? null,
    rules: scene?.waves || scene?.tides || scene?.au ? scene.id : null
  };
}

// Any list of bodies as it enters the simulation: known objects, warmed by their stars.
export const prepare = (bodies, { lightAu }) => warmPlanets(dressAll(bodies), lightAu);

// Whether an object belongs on the map of a scene.
export const fits = (object, { galaxies, clusters }) => (object.kind === "halo" ? Boolean(clusters) : (object.kind === "galaxy") === Boolean(galaxies));

export const discsFor = ({ merging, bodies }) => (merging ? createDiscs(bodies) : null);

export const clusterFor = ({ clusters, bodies }, before) => (clusters ? createCluster(bodies, before) : null);

export const crowdFor = ({ crowded, bodies }, before) => (crowded ? createCrowd(bodies, crowded, before) : null);

export const rocksFor = ({ rocky, bodies }, before) => (rocky ? createRocks(bodies, rocky, rocky.au, before) : null);

// The twin compares two runs body by body, so nothing may disappear from it.
export const tidesFor = ({ nearTides }, twin) => (nearTides && !twin ? createTides(nearTides) : null);
