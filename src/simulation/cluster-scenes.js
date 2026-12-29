import { HALO_UNIT, PALETTE } from "../objects/catalog.js";
import { memberOf } from "./clusters.js";
import { UNIT_AU as GALAXY_UNIT_AU, UNIT_LIGHT_YEARS } from "./discs.js";
import { body, inRestFrame } from "./real-systems.js";

// Clusters of galaxies: one unit is a million light-years.
const NOTE = "One unit is a million light-years. Invisible mass pulls as a smooth cloud. The small points are weightless galaxies, and hot gas is drawn as one cloud for each invisible mass. Flat, without the growth of space. The places of single galaxies are invented.";
const UNIT_AU = GALAXY_UNIT_AU * 1e6 / UNIT_LIGHT_YEARS;
const MIX = ["elliptical", "elliptical", "spiral", "elliptical", "spiral-back"];

const place = ([item], x, y, vx = 0, vy = 0) => ({ ...item, position: { x, y }, velocity: { x: vx, y: vy } });
const halo = (id, mass, core, ...at) => place(body(id, "Invisible mass", "halo", { mass, radius: core * HALO_UNIT }), ...at);
function galaxy(id, name, known, mass, { x, y, vx, vy }) {
  const { object } = PALETTE.find((item) => item.id === known);
  return place(body(id, name, "galaxy", { ...object, mass, radius: object.radius * (mass / object.mass) ** 0.4 }), x, y, vx, vy);
}
const members = (host, count, first = 1) => Array.from({ length: count }, (_, i) =>
  galaxy(`${host.id}-${i + 1}`, `Galaxy ${first + i}`, MIX[i % MIX.length], 4e10 * 12 ** ((i * 0.618) % 1), memberOf(host, 0.08 + 0.78 * (i + 0.5) / count, i)));

// Mass within the published 30%, and a core that gives the published speeds of the galaxies.
const coma = halo("coma-mass", 1.4e15, 2.8, 0, 0);
const COMA = inRestFrame([
  coma, galaxy("ngc-4889", "NGC 4889", "elliptical", 2e12, memberOf(coma, 0.015, 1)), galaxy("ngc-4874", "NGC 4874", "elliptical", 1.5e12, memberOf(coma, 0.02, 3)),
  ...members(coma, 20)
]);

// The published models let the bullet, a tenth of the mass, fall from rest far away (Springel and Farrar 2007).
function bullet() {
  const [apart, aside] = [6.5, 0.25];
  const [heavy, light] = [{ mass: 1.5e15, core: 2.8 }, { mass: 1.5e14, core: 0.8 }];
  const total = heavy.mass + light.mass;
  const speed = Math.sqrt(2 * total / Math.hypot(apart, aside, heavy.core, light.core));
  const main = halo("main-mass", heavy.mass, heavy.core, -apart * light.mass / total, 0, speed * light.mass / total, 0);
  const small = halo("bullet-mass", light.mass, light.core, apart * heavy.mass / total, aside, -speed * heavy.mass / total, 0);
  return inRestFrame([
    main, small, galaxy("main-giant", "Main cluster", "elliptical", 2e12, memberOf(main, 0.01, 1)), galaxy("bullet-giant", "The bullet", "elliptical", 1e12, memberOf(small, 0.01, 1)),
    ...members(main, 13), ...members(small, 5, 14)
  ]);
}

const MATTER = ["What clusters are made of, Chandra", "https://chandra.si.edu/blog/node/82"];

export const CLUSTER_SCENES = [
  {
    id: "coma", view: { x: 7, y: 5.6 },
    hint: "Blue: mass nobody can see. Tap its center and press Delete.",
    about: "The Coma cluster holds about a thousand galaxies or more, about 320 million light-years away. They race around at some 1,000 km/s. In 1933 Fritz Zwicky saw that the visible galaxies are far too light to hold each other at such speeds, and spoke of dark matter. Here the mass of all that is blue is 1,400 trillion Suns. The hot gas, pink, is included in it: take the blue away, and the pink stays only as a picture that pulls nothing.",
    source: ["Mass of the Coma cluster, Łokas and Mamon, 2003", "https://arxiv.org/abs/astro-ph/0302461"], bodies: COMA
  },
  {
    id: "coma-visible", view: { x: 9, y: 7.2 },
    hint: "The same galaxies at the same speeds, but only what we see pulls. They fly apart.",
    about: "This is the puzzle of 1933. Without the invisible mass the galaxies of Coma are much too fast for their own gravity, and within a few billion years nothing is left of the cluster. Put it back: choose Invisible mass, press Add body and tap the middle.",
    source: ["Zwicky's paper of 1933, translated", "https://arxiv.org/abs/1711.01693"], bodies: inRestFrame(COMA.filter((item) => item.object.kind !== "halo"))
  },
  {
    id: "bullet", view: { x: 5.6, y: 4 },
    hint: "Two clusters collide. Watch the pink gas fall behind.",
    about: "In the Bullet Cluster a small cluster shot through a big one. Galaxies hardly ever hit each other and fly on. The clouds of hot gas run into each other and stay behind. Light bent by gravity shows that most of the mass went with the galaxies and not with the gas, although the gas weighs more than all stars together. This is one of the strongest signs of dark matter. How strongly the gas is braked is our choice.",
    source: ["Clowe et al., 2006", "https://arxiv.org/abs/astro-ph/0611496"], bodies: bullet()
  },
  {
    id: "cluster-lab", adding: true, view: { x: 7, y: 5.6 },
    hint: "Your own cluster: tap to place invisible mass, then add galaxies. Drag to throw.",
    about: "An invisible mass brings gas and small galaxies with it. Throw a second one at the first for a collision of your own.",
    source: MATTER, bodies: []
  }
].map((scene) => Object.freeze({ note: NOTE, au: UNIT_AU, clusters: true, ...scene, group: "clusters" }));
