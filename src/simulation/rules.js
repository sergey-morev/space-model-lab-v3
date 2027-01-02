import { APP_CONFIG } from "../config.js";
import { createRocks } from "./rocks.js";
import { createCrowd } from "./crowd.js";
import { createCluster } from "./clusters.js";
import { createLens } from "./lens.js";
import { NEBULAE } from "./nebulae.js";
import { calmMassOf } from "./pace.js";
import { daysPerUnit, lightSpeed } from "./real-systems.js";
import { createDiscs } from "./discs.js";
import { dressAll } from "./edit.js";
import { warmPlanets } from "./starlight.js";
import { sunOn } from "./far-sun.js";
import { flatOn } from "./flattening.js";
import { NEAR_TIDES, createTides } from "./tides.js";
import { createWaves } from "./waves.js";

// One rule book for all scenes. What a body looks like and what happens to it is the same everywhere.
// A scene may be left out of a rule only with a reason here; parity-check.js tries every rule in every scene.
export const EXCEPTIONS = Object.freeze({
  // Planets take their temperature from the stars around them.
  light: (scene) => (scene?.galaxies || scene?.clusters ? "one planet is far too small for this map" : scene?.still ? "objects side by side have no distances" : scene?.nebula ? "one star and a cloud, no planets" : scene?.sunlit ? "the Sun that lights it is far outside the map" : null),
  // Bodies are torn apart near black holes and neutron stars, and compact ones merge when they touch.
  // Ordinary bodies that touch become one, see contact.js. Moons and planets are torn apart by a planet or a star, see breakup.js.
  tearing: (scene) => (scene?.lens?.sky === "galaxy" ? "a map thousands of light-years wide" : scene?.clusters ? "a map of whole galaxies" : scene?.galaxies ? "galaxies have their own rule: tides on their stars, and mergers" : scene?.still ? "nothing moves" : scene?.nebula ? "nothing moves" : scene?.waves ? "a map of a few hundred kilometers has its own rule for mergers" : null),
  // Galaxies can be added. The other way round, everything smaller than a galaxy is left out where galaxies are.
  galaxies: (scene) => (scene?.galaxies || scene?.clusters ? null : "a galaxy is millions of times larger than this map"),
  // Galaxies show their stars, slow each other down and merge.
  merging: (scene) => (scene?.clusters ? "galaxies in a cluster rush past each other too fast to merge, and their stars are too small to see" : scene?.still ? "nothing moves" : scene?.galaxies ? null : "no galaxies here"),
  // Galaxies come from above, through the plane of the map.
  through: (scene) => (scene?.through ? null : scene?.galaxies ? "these galaxies meet in the plane of the map" : "nothing on this map leaves its plane"),
  // Invisible mass, hot gas and small galaxies.
  clusters: (scene) => (scene?.clusters ? null : "a cluster is far larger than this map"),
  // A swarm of faint old stars.
  crowd: (scene) => (scene?.crowd ? null : "the swarm belongs to the middle of our Galaxy, and the older scene there takes a close look at three stars"),
  // Asteroids, or the grains of a meteor stream.
  rocks: (scene) => (scene?.rocks ? null : scene?.id === "comets" || scene?.id === "inner-planets" ? "the belt would hide what this scene is about" : "no map of our Solar System"),
  // Moons drawn around the planets of the Sun.
  moons: (scene) => (scene?.galaxies || scene?.clusters || scene?.nebula ? "no planets on this map" : scene?.still ? "nothing moves" : scene?.sunlit ? "its moons are real bodies and move by gravity" : scene?.waves || scene?.lens?.sky === "galaxy" ? "a planet does not fit the size of this map" : null),
  // Sizes in proportion to each other.
  sizes: (scene) => (scene?.still ? "each drawing fills its frame" : scene?.nebula ? "one star and a cloud" : scene?.galaxies || scene?.clusters ? "galaxies have a scale of their own" : null),
  // Other ways to compute gravity than the simple one, see physics/solvers.
  solvers: (scene) => (scene?.still || scene?.nebula ? "nothing moves" : scene?.galaxies || scene?.clusters ? "galaxies are soft clouds with a force of their own" : null),
  // Einstein's correction, which needs a true scale and slow motion compared with light.
  einstein: (scene) => EXCEPTIONS.solvers(scene) ?? (scene?.waves ? "bodies about to merge are too close for a first correction, and the scene has its own rule for the waves" : null),
  // The extra pull of a planet that is wider at its middle.
  flattening: (scene) => (scene?.flat ? null : "bodies are so far from the planets that it would change nothing one could see, or no flattened planet belongs here"),
  // The pull of a Sun outside the map.
  sun: (scene) => (scene?.sun ? null : scene?.sunlit ? "so close to a planet the Sun changes nothing one could see" : "the stars that count here are on the map"),
  // Tides of the sea on the Earth, in meters.
  sea: (scene) => (scene?.sea ? null : scene?.bodies?.some(({ object }) => object?.named === "earth") ? "the Moon, which makes most of the tide, has no mass of its own on this map" : "no Earth with its Moon on this map"),
  // Measuring a body by hand, in AU and days. It needs a true scale and something that goes around something.
  measuring: (scene) => EXCEPTIONS.solvers(scene) ?? (scene?.waves ? "two bodies in their last second, with a line of their own for the distance" : scene?.lens ? "bodies pass in front of a far picture and circle nothing" : !scene?.au ? "an invented scene without a true scale" : null),
  // The same start by two laws of gravity at once.
  comparing: (scene) => EXCEPTIONS.einstein(scene) ?? (scene?.compare ? null : "no orbit on this map has a known turn that both laws could be compared with"),
  // The stars of the backdrop bend around black holes.
  bending: (scene) => (scene?.lens ? "it has a sky of its own, bent by the formula in lens.js" : scene?.still ? "objects side by side, each in a frame" : scene?.nebula ? "no black holes, and the cloud fills the map" : scene?.galaxies || scene?.clusters ? "no black holes on this map" : null),
  // Stars, planets, all other bodies and torn-off gas drawn by the graphics card, with light from the stars of the map.
  beauty: (scene) => (scene?.lens ? "the glow of a star would cover the bent picture behind it" : scene?.galaxies || scene?.clusters ? "no single stars or planets on this map" : scene?.waves ? "a map of a few hundred kilometers, far too small for a star or a planet, and glowing discs would cover the waves" : scene?.rays ? "only lines and a black disc, with nothing that glows" : scene?.look ? "the picture is computed point by point, with and without a graphics card" : null),
  // What is already on the map stays there after an edit and goes out by itself: gas, stars, waves, trails.
  // The light curve of a lens and the stopwatch start anew everywhere: they are measurements of one experiment.
  staying: (scene) => (scene?.still ? "nothing moves, so nothing is left behind" : scene?.nebula ? "the cloud follows from its age alone, and no bodies are added" : null),
  // A far picture seen through a lens.
  lens: (scene) => (scene?.lens ? null : "a ring of true size needs something far behind the map")
});

// The way to compute gravity a map opens with. With real distances the simple way would let planets arrive at a wrong place after some turns.
const lawOf = (scene) => scene?.solver ?? (EXCEPTIONS.measuring(scene) ? "newton" : "precise");

// Special rules of a scene, for the simulation state. Works without a scene, for shared links.
export function rulesOf(scene) {
  return {
    nebula: scene?.nebula ?? null,
    daysPerUnit: scene?.nebula ? NEBULAE[scene.nebula].yearsPerUnit * 365.25 : scene?.au ? daysPerUnit(scene.au) : null,
    waves: scene?.waves ? createWaves(scene.waves) : null,
    lightAu: EXCEPTIONS.light(scene) ? null : scene?.au ?? 1, // in invented scenes one unit counts as 1 AU
    nearTides: EXCEPTIONS.tearing(scene) ? null : scene?.tides ?? NEAR_TIDES,
    galaxies: !EXCEPTIONS.galaxies(scene),
    clusters: !EXCEPTIONS.clusters(scene), merging: !EXCEPTIONS.merging(scene), through: !EXCEPTIONS.through(scene),
    heavy: scene?.clusters ? 1.4e15 : scene?.heavy ?? 0, // so a map runs at one speed, with its heavy center and without
    calm: scene?.galaxies || scene?.clusters ? 1 : scene?.calm ?? calmMassOf(scene?.bodies), still: Boolean(scene?.still), lineup: scene?.lineup ?? null, rays: Boolean(scene?.rays), look: Boolean(scene?.look),
    bending: !EXCEPTIONS.bending(scene), lens: EXCEPTIONS.lens(scene) ? null : createLens(scene.lens, scene.au),
    crowded: EXCEPTIONS.crowd(scene) ? null : scene.crowd, rocky: EXCEPTIONS.rocks(scene) ? null : { ...scene.rocks, au: scene.au }, quick: scene?.quick ?? 1, moony: !EXCEPTIONS.moons(scene), sizable: !EXCEPTIONS.sizes(scene), beautiful: !EXCEPTIONS.beauty(scene), solvable: !EXCEPTIONS.solvers(scene), solver: lawOf(scene), lightSpeed: EXCEPTIONS.einstein(scene) ? null : lightSpeed(scene?.au ?? 1),
    measurable: !EXCEPTIONS.measuring(scene), compared: EXCEPTIONS.comparing(scene) ? null : scene.compare, au: scene?.au ?? null,
    flat: EXCEPTIONS.flattening(scene) ? null : flatOn(scene.au),
    sun: EXCEPTIONS.sun(scene) ? null : sunOn(scene.au), turns: Boolean(scene?.sunlit), sea: !EXCEPTIONS.sea(scene),
    pair: scene?.pair ?? null, watch: scene?.watch ?? null, trail: scene?.trail ?? null, names: scene?.names ?? null,
    rules: scene?.waves || scene?.tides || scene?.au ? scene.id : null
  };
}

// Whether the same start can run beside itself with one body moved.
export const twinFits = ({ still, nebula, waves, galaxies, nearTides }) => !(still || nebula || waves || galaxies || nearTides?.donor);

// The speed a scene opens at. Events open faster, or the wait would be too long: at speed 1 two black holes need two hours to merge.
// The moons of a planet open faster too: at 10 Io goes around in about ten seconds and our Moon in about 25; at 1 they would seem to stand still.
// The whole story of a nebula takes a bit less than two minutes at 8; at 1 it would take two hours, and the cloud would seem to stand still.
const [EVENT_SPEED, MOONS_SPEED, NEBULA_SPEED] = [10, 10, 8];
export const speedOf = (scene) => (scene?.group === "events" ? EVENT_SPEED : scene?.sunlit ? MOONS_SPEED : scene?.nebula ? NEBULA_SPEED : APP_CONFIG.simulation.defaultSpeed);

// Any list of bodies as it enters the simulation: known objects, warmed by their stars.
export const prepare = (bodies, { lightAu }) => warmPlanets(dressAll(bodies), lightAu);

// Whether an object belongs on the map of a scene.
export const fits = (object, { galaxies, clusters }) => (object.kind === "halo" ? Boolean(clusters) : (object.kind === "galaxy") === Boolean(galaxies));

// Weightless points that belong to a body stay on the map after an edit. If their body was moved or got another speed, they go with it.
// If it was deleted by hand, they go out slowly. before: the simulation before the edit.
function carried(points, before, bodies) {
  const now = new Map(bodies.map((body) => [body.id, body]));
  const shifts = new Map(before.bodies.map((old) => {
    const body = now.get(old.id);
    return [old.id, body && ["position", "velocity"].flatMap((key) => ["x", "y"].map((axis) => body[key][axis] - old[key][axis]))];
  }));
  return points.map((point) => {
    const [x, y, vx, vy] = shifts.get(point.host) ?? [0, 0, 0, 0];
    const orphan = shifts.has(point.host) && !shifts.get(point.host);
    return { ...point, ...(orphan && { fade: point.fade ?? 1 }), x: point.x + x, y: point.y + y, vx: point.vx + vx, vy: point.vy + vy };
  });
}

export const discsFor = ({ merging, bodies }, before = null) => (merging ? createDiscs(bodies, before?.discs ? carried(before.discs.stars, before, bodies) : []) : null);

// Waves on their way go on spreading, and thrown-out gas goes on glowing. The clock starts from zero, so their times move along.
export function wavesFor({ waves }, before = null) {
  if (!waves) return null;
  const { history = [], merged = null } = before?.waves ?? {};
  const earlier = (item) => ({ ...item, time: item.time - before.time });
  return { ...createWaves(waves.config), history: history.map(earlier), merged: merged && earlier(merged) };
}

export const clusterFor = ({ clusters, bodies }, before) => (clusters ? createCluster(bodies, before) : null);

export const crowdFor = (simulation, before) => (simulation.crowded ? createCrowd(simulation.bodies, simulation.crowded, before, simulation) : null);

// many: how many times the usual number of points, 0 for none.
export const rocksFor = ({ rocky, bodies, many = 1 }, before) => (rocky && many ? createRocks(bodies, manyOf(rocky, many), rocky.au, before) : null);
const manyOf = (rocky, many) => ({ ...rocky, ...(rocky.belt && { belt: many * rocky.belt }), ...(rocky.stream && { stream: { ...rocky.stream, count: many * rocky.stream.count } }) });

// The twin compares two runs body by body, so nothing may disappear from it.
export const tidesFor = ({ nearTides, bodies }, twin, before = null) => (nearTides && !twin
  ? createTides(nearTides, before?.tides ? { debris: carried(before.tides.debris, before, bodies), stones: carried(before.tides.stones, before, bodies), heat: before.tides.heat, count: before.tides.count, shed: before.tides.shed, ripples: before.tides.ripples } : {}) : null);
